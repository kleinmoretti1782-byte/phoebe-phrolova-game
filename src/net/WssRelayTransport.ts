/**
 * Pure-TypeScript MQTT 3.1.1 over Secure WebSocket (WSS) zero-backend relay transport.
 * Used as an automatic fallback when WebRTC P2P ICE traversal is blocked by Symmetric NAT,
 * 4G/5G cellular CGNAT, or strict campus/corporate firewalls.
 * Zero external npm dependencies; works natively over HTTPS on GitHub Pages / Vercel.
 */

export interface WssRelayCallbacks {
  onReady?: (brokerLabel: string) => void;
  onMessage?: (payload: unknown) => void;
  onError?: (reason: string) => void;
  onClose?: () => void;
}

interface RelayBrokerDef {
  url: string;
  label: string;
}

const RELAY_BROKERS: RelayBrokerDef[] = [
  { url: 'wss://broker.emqx.io:8084/mqtt', label: 'EMQX-WSS' },
  { url: 'wss://broker.hivemq.com:8884/mqtt', label: 'HiveMQ-WSS' },
];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeRemainingLength(len: number): number[] {
  const bytes: number[] = [];
  let x = len;
  do {
    let digit = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) digit |= 0x80;
    bytes.push(digit);
  } while (x > 0);
  return bytes;
}

function encodeUtf8String(str: string): Uint8Array {
  const raw = encoder.encode(str);
  const out = new Uint8Array(2 + raw.length);
  out[0] = (raw.length >> 8) & 0xff;
  out[1] = raw.length & 0xff;
  out.set(raw, 2);
  return out;
}

function buildMqttPacket(firstByte: number, bodyParts: Uint8Array[]): Uint8Array {
  let bodyLen = 0;
  for (const p of bodyParts) bodyLen += p.length;
  const rem = encodeRemainingLength(bodyLen);
  const out = new Uint8Array(1 + rem.length + bodyLen);
  out[0] = firstByte;
  for (let i = 0; i < rem.length; i++) out[1 + i] = rem[i];
  let offset = 1 + rem.length;
  for (const p of bodyParts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function buildConnectPacket(clientId: string, keepAliveSec = 25): Uint8Array {
  const protoName = encodeUtf8String('MQTT');
  const flagsAndKa = new Uint8Array([
    0x04, // Protocol Level 4 (MQTT 3.1.1)
    0x02, // Clean Session = 1
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const cid = encodeUtf8String(clientId);
  return buildMqttPacket(0x10, [protoName, flagsAndKa, cid]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array {
  const pid = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const t = encodeUtf8String(topic);
  const qos = new Uint8Array([0x00]); // QoS 0
  return buildMqttPacket(0x82, [pid, t, qos]);
}

function buildPublishPacket(topic: string, payloadUtf8: Uint8Array): Uint8Array {
  const t = encodeUtf8String(topic);
  return buildMqttPacket(0x30, [t, payloadUtf8]);
}

const PACKET_PINGREQ = new Uint8Array([0xc0, 0x00]);
const PACKET_DISCONNECT = new Uint8Array([0xe0, 0x00]);

export class WssRelayTransport {
  public ready = false;
  public brokerLabel = '';

  private ws: WebSocket | null = null;
  private rxBuf: Uint8Array = new Uint8Array(0);
  private keepAliveTimer: number | null = null;
  private connectTimeout: number | null = null;
  private closedManually = false;
  private brokerIndex = 0;

  private readonly clientId: string;
  private readonly subTopic: string;
  private readonly pubTopic: string;
  private readonly cb: WssRelayCallbacks;

  constructor(clientId: string, subTopic: string, pubTopic: string, cb: WssRelayCallbacks) {
    this.clientId = clientId.slice(0, 23);
    this.subTopic = subTopic;
    this.pubTopic = pubTopic;
    this.cb = cb;
  }

  public connect(startBrokerIndex = 0): void {
    this.closedManually = false;
    this.brokerIndex = startBrokerIndex;
    this.openBroker(this.brokerIndex);
  }

  private openBroker(idx: number): void {
    this.cleanupSocketOnly();
    const def = RELAY_BROKERS[idx];
    if (!def) {
      this.cb.onError?.('云端中继节点均不可达，请检查网络');
      return;
    }

    this.brokerLabel = def.label;
    this.rxBuf = new Uint8Array(0);
    let ws: WebSocket;
    try {
      ws = new WebSocket(def.url, ['mqtt']);
      ws.binaryType = 'arraybuffer';
    } catch {
      this.tryNextBroker();
      return;
    }
    this.ws = ws;

    this.connectTimeout = window.setTimeout(() => {
      if (!this.ready && this.ws === ws && !this.closedManually) {
        this.tryNextBroker();
      }
    }, 4500);

    ws.onopen = () => {
      if (this.ws !== ws || this.closedManually) return;
      try {
        ws.send(buildConnectPacket(this.clientId, 25));
      } catch {
        this.tryNextBroker();
      }
    };

    ws.onmessage = (ev: MessageEvent) => {
      if (this.ws !== ws || this.closedManually) return;
      if (ev.data instanceof ArrayBuffer) {
        this.appendBytes(new Uint8Array(ev.data));
        this.drainPackets();
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws || this.closedManually) return;
      if (!this.ready) {
        this.tryNextBroker();
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws || this.closedManually) return;
      if (!this.ready) {
        this.tryNextBroker();
      } else {
        this.ready = false;
        this.stopTimers();
        this.cb.onClose?.();
      }
    };
  }

  private tryNextBroker(): void {
    if (this.closedManually) return;
    this.brokerIndex++;
    if (this.brokerIndex < RELAY_BROKERS.length) {
      this.openBroker(this.brokerIndex);
    } else {
      this.cleanupSocketOnly();
      this.cb.onError?.('云端中继节点连接超时，请稍后重试');
    }
  }

  private appendBytes(chunk: Uint8Array): void {
    if (this.rxBuf.length === 0) {
      this.rxBuf = chunk;
      return;
    }
    const merged = new Uint8Array(this.rxBuf.length + chunk.length);
    merged.set(this.rxBuf, 0);
    merged.set(chunk, this.rxBuf.length);
    this.rxBuf = merged;
  }

  private drainPackets(): void {
    while (this.rxBuf.length >= 2) {
      const firstByte = this.rxBuf[0];
      let mult = 1;
      let remLen = 0;
      let pos = 1;
      let doneLen = false;
      while (pos < this.rxBuf.length && pos <= 4) {
        const b = this.rxBuf[pos++];
        remLen += (b & 0x7f) * mult;
        if ((b & 0x80) === 0) {
          doneLen = true;
          break;
        }
        mult *= 128;
      }
      if (!doneLen) return; // wait for more bytes
      const totalLen = pos + remLen;
      if (this.rxBuf.length < totalLen) return; // wait for remaining packet body

      const packetBody = this.rxBuf.subarray(pos, totalLen);
      this.rxBuf = this.rxBuf.slice(totalLen);

      const pktType = firstByte & 0xf0;
      if (pktType === 0x20) {
        // CONNACK
        const rc = packetBody.length >= 2 ? packetBody[1] : 1;
        if (rc === 0 && this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(buildSubscribePacket(1, this.subTopic));
        } else {
          this.tryNextBroker();
          return;
        }
      } else if (pktType === 0x90) {
        // SUBACK -> fully ready!
        if (!this.ready) {
          this.ready = true;
          if (this.connectTimeout !== null) {
            window.clearTimeout(this.connectTimeout);
            this.connectTimeout = null;
          }
          this.startKeepAlive();
          this.cb.onReady?.(this.brokerLabel);
        }
      } else if (pktType === 0x30) {
        // PUBLISH
        if (packetBody.length >= 2) {
          const topicLen = (packetBody[0] << 8) | packetBody[1];
          const qos = (firstByte >> 1) & 0x03;
          const payloadStart = 2 + topicLen + (qos > 0 ? 2 : 0);
          if (payloadStart <= packetBody.length) {
            try {
              const text = decoder.decode(packetBody.subarray(payloadStart));
              const parsed = JSON.parse(text);
              this.cb.onMessage?.(parsed);
            } catch {
              // ignore malformed payload
            }
          }
        }
      }
      // PINGRESP (0xD0) requires no action
    }
  }

  private startKeepAlive(): void {
    if (this.keepAliveTimer !== null) window.clearInterval(this.keepAliveTimer);
    this.keepAliveTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ready) {
        try {
          this.ws.send(PACKET_PINGREQ);
        } catch {
          // ignore
        }
      }
    }, 18000);
  }

  private stopTimers(): void {
    if (this.keepAliveTimer !== null) {
      window.clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
    if (this.connectTimeout !== null) {
      window.clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
  }

  private cleanupSocketOnly(): void {
    this.stopTimers();
    this.ready = false;
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      s.onopen = null;
      s.onmessage = null;
      s.onerror = null;
      s.onclose = null;
      try {
        if (s.readyState === WebSocket.OPEN) s.send(PACKET_DISCONNECT);
        s.close();
      } catch {
        // ignore
      }
    }
  }

  public publish(obj: unknown): boolean {
    if (!this.ready || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      const json = JSON.stringify(obj);
      const bytes = encoder.encode(json);
      this.ws.send(buildPublishPacket(this.pubTopic, bytes));
      return true;
    } catch {
      return false;
    }
  }

  public close(): void {
    this.closedManually = true;
    this.cleanupSocketOnly();
  }
}
