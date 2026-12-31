import Peer, { type DataConnection } from 'peerjs';
import type {
  BiomeStage,
  CharacterId,
  CoopRunSummary,
  DamageBreakdown,
  DifficultyId,
  DpsSample,
  EchoCost,
  EchoId,
  EchoRarity,
  ElementType,
  EmoteIndex,
  GameMode,
  PhoebeStance,
  PhrolovaNoteType,
  SkinId,
  UpgradeChoice,
  UpgradeMetaphorId,
  WeaponId,
} from '../game/types';
import type { HeroActionPose } from '../engine/ActionSpriteManager';
import type { GroundDecalKind } from '../engine/VFXEngine';
import type { GroundZoneKind, ProjectileKind } from '../game/Entities';
import { WssRelayTransport } from './WssRelayTransport';

export type CoopRole = 'none' | 'host' | 'client';
export type CoopConnectionStatus = 'idle' | 'creating' | 'waiting' | 'joining' | 'connected' | 'disconnected' | 'error';
export type CoopTransportMode = 'none' | 'p2p' | 'relay';
export type CoopConnectPreference = 'auto' | 'relay';

export interface CustomTurnConfig {
  urls: string;
  username: string;
  credential: string;
}

export interface CoopPlayerProfile {
  slot: 'p1' | 'p2';
  name: string;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  weaponRefine: number;
  mainEchoId: EchoId;
  metamorphIds?: UpgradeMetaphorId[];
}

export interface CoopHeroSnap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  pose: HeroActionPose;
  facingLeft: boolean;
  weaponSwing: number;
  aimAngle: number;
  stance: PhoebeStance;
  prayer: number;
  fervor: number;
  mirrorCombo: number;
  notes: PhrolovaNoteType[];
  aftersound: number;
  reincarnation: boolean;
  tuned: boolean;
  requiemReady: boolean;
  gliding: boolean;
  stamina: number;
  shieldActive: boolean;
  invuln: number;
  skillCd: number;
  libCd: number;
  tacticalCd: number;
  echoCd: number;
  echoMaxCd: number;
  mainEchoId: EchoId;
  dodgeCd: number;
  grappleCd: number;
  dualCharge: number;
  downedSec: number;
  rescueProg: number;
  parries: number;
  dodges: number;
  rescues: number;
  dmg: number;
  dps3s: number;
  peakDps: number;
}

export interface CoopEnemySnap {
  id: number;
  echoId: EchoId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  vib: number;
  maxVib: number;
  stagger: number;
  isBoss: boolean;
  isElite: boolean;
  isShiny: boolean;
  isRed120: boolean;
  shinyLife: number;
  prismEl?: ElementType;
  mimic: boolean;
  flipped: boolean;
  frazzle: number;
  freeze: number;
  parryT: number;
  parryMax: number;
  laser: boolean;
  laserAng: number;
  phase: number;
  aiState: 'idle' | 'chase' | 'windup' | 'attack' | 'retreat' | 'leap';
}

export interface CoopProjSnap {
  id: number;
  actor: 'p1' | 'p2' | 'enemy';
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  color: string;
  parryable?: boolean;
}

export interface CoopWorldSnapshot {
  seq: number;
  timeSec: number;
  biomeStage: BiomeStage;
  intermissionActive: boolean;
  intermissionSec: number;
  towerFloor: number;
  towerTotalStars: number;
  towerAffixName: string;
  towerChoosingDoor: boolean;
  hologramBossIndex: number;
  hologramInterludeSec: number;
  arenaRingActive: boolean;
  arenaRingRadius: number;
  arenaHalfW: number;
  arenaHalfH: number;
  kills: number;
  level: number;
  xp: number;
  xpNext: number;
  tickets: number;
  concerto: number;
  dualUltCharge: number;
  parryCount: number;
  staggerCount: number;
  perfectDodges: number;
  p1: CoopHeroSnap;
  p2: CoopHeroSnap;
  enemies: CoopEnemySnap[];
  projs: CoopProjSnap[];
  rings: Array<{ id: number; x: number; y: number; r: number }>;
  lilies: Array<{ x: number; y: number }>;
  zones: Array<{ id: number; kind: GroundZoneKind; x: number; y: number; r: number; life: number; maxLife: number; owner: 'friendly' | 'enemy' }>;
  drops: Array<{ id: number; echoId: EchoId; cost: EchoCost; rarity: EchoRarity; shiny: boolean; x: number; y: number; p1?: 1; p2?: 1 }>;
  pickups: Array<{ id: number; kind: 'xp' | 'skewer' | 'ticket'; x: number; y: number; p1?: 1; p2?: 1 }>;
  hecate: { x: number; y: number; life: number; slashAnim: number; slashAng: number } | null;
  lasers: Array<{ x1: number; y1: number; x2: number; y2: number; color: string; w: number; life: number; maxLife: number; owner: 'friendly' | 'enemy' }>;
  intermissionP1Ready?: boolean;
  intermissionP2Ready?: boolean;
  towerVote?: { p1: 'tune' | 'metamorph' | 'skewer' | null; p2: 'tune' | 'metamorph' | 'skewer' | null; sec: number } | null;
  trainingFlags?: { infiniteHp: boolean; infiniteEnergy: boolean; fullConcerto: boolean; zeroEchoCd: boolean };
  dummyDps?: { p1: number; p1Tot: number; p2: number; p2Tot: number };
  overloadPrompt?: { initiator: 'p1' | 'p2'; sec: number } | null;
  levelUpSync?: { active: boolean; level: number; p1Done: boolean; p2Done: boolean; sec: number } | null;
}

export type CoopVfxKind =
  | 'slash_ribbon'
  | 'spider_lily'
  | 'sword_rain'
  | 'requiem_cross'
  | 'stained_barrage'
  | 'spiral_finale'
  | 'echo_proj'
  | 'parry_impact'
  | 'stagger_break'
  | 'cutin_single'
  | 'cutin_dual'
  | 'shockwave'
  | 'decal'
  | 'dmg_num'
  | 'feathers'
  | 'emote'
  | 'judgment';

export interface CoopVfxEvent {
  actor: 'p1' | 'p2' | 'sys';
  kind: CoopVfxKind;
  x: number;
  y: number;
  angle?: number;
  arcSpan?: number;
  radius?: number;
  width?: number;
  color?: string;
  color2?: string;
  text?: string;
  subtext?: string;
  char?: CharacterId;
  skinId?: SkinId;
  skinId2?: SkinId;
  echoId?: EchoId;
  emote?: EmoteIndex;
  decalKind?: GroundDecalKind;
  crit?: boolean;
  overload?: boolean;
}

export interface ClientInputPacket {
  seq: number;
  moveX: number;
  moveY: number;
  aimAngle: number;
  aimWorldX: number;
  aimWorldY: number;
  bits: number;
  emote: EmoteIndex | null;
}

export type CoopPacket =
  | { t: 'PING'; ts: number }
  | { t: 'PONG'; ts: number }
  | { t: 'RTT_SYNC'; rttMs: number }
  | { t: 'HELLO'; profile: CoopPlayerProfile }
  | {
      t: 'LOBBY_STATE';
      roomCode: string;
      host: CoopPlayerProfile;
      client: CoopPlayerProfile | null;
      clientReady: boolean;
      mode: GameMode;
      difficulty: DifficultyId;
      seed: string;
      crisisIds: string[];
    }
  | { t: 'CLIENT_UPDATE'; profile: CoopPlayerProfile; ready: boolean }
  | {
      t: 'START_MATCH';
      seed: string;
      mode: GameMode;
      difficulty: DifficultyId;
      crisisIds: string[];
      p1: CoopPlayerProfile;
      p2: CoopPlayerProfile;
    }
  | { t: 'INPUT'; data: ClientInputPacket }
  | { t: 'SNAP'; data: CoopWorldSnapshot }
  | { t: 'VFX'; data: CoopVfxEvent }
  | { t: 'EMOTE_EVENT'; slot: 'p1' | 'p2'; char: CharacterId; emote: EmoteIndex }
  | { t: 'REST_READY'; slot: 'p1' | 'p2'; ready: boolean }
  | { t: 'TOWER_VOTE'; slot: 'p1' | 'p2'; door: 'tune' | 'metamorph' | 'skewer' }
  | { t: 'LEVELUP_START'; level: number; choices: UpgradeChoice[]; sec: number }
  | { t: 'LEVELUP_PICK'; id: UpgradeMetaphorId }
  | {
      t: 'MATCH_END';
      victory: boolean;
      kills: number;
      timeSec: number;
      p1Dmg: number;
      p2Dmg: number;
      parryCount: number;
      staggerCount: number;
      perfectDodges: number;
      hologramStars?: number;
      towerFloor?: number;
      towerStars?: number;
      dpsSamples: DpsSample[];
      peakDps: number;
      damageBreakdown: DamageBreakdown;
      coopSummary: CoopRunSummary;
    }
  | { t: 'BYE'; reason: string };

type RelayEnvelope =
  | { _sys: 'RELAY_JOIN'; sid: string }
  | { _sys: 'RELAY_ACK'; sid: string }
  | { _sys: 'RELAY_BUSY'; sid: string }
  | { _sys: 'DATA'; sid: string; pkt: CoopPacket };

const PEER_PREFIX = 'ww-coop-';
const RELAY_TOPIC_PREFIX = 'wwcoop/v32/';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEARTBEAT_INTERVAL_MS = 1000;
const HEARTBEAT_TIMEOUT_MS = 12000;
const P2P_FALLBACK_TIMEOUT_MS = 6500;
const RELAY_JOIN_TIMEOUT_MS = 9500;
const CUSTOM_TURN_STORAGE_KEY = 'ww_coop_custom_turn_v1';

export function loadCustomTurnConfig(): CustomTurnConfig {
  try {
    const raw = localStorage.getItem(CUSTOM_TURN_STORAGE_KEY);
    if (!raw) return { urls: '', username: '', credential: '' };
    const parsed = JSON.parse(raw) as Partial<CustomTurnConfig>;
    return {
      urls: typeof parsed.urls === 'string' ? parsed.urls : '',
      username: typeof parsed.username === 'string' ? parsed.username : '',
      credential: typeof parsed.credential === 'string' ? parsed.credential : '',
    };
  } catch {
    return { urls: '', username: '', credential: '' };
  }
}

export function saveCustomTurnConfig(cfg: CustomTurnConfig): void {
  try {
    localStorage.setItem(CUSTOM_TURN_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

/**
 * China-first verified STUN servers + optional user-configured TURN relay.
 * Ordered so mainland Chinese ISPs resolve public srflx candidates in <50ms
 * without blocking on unreachable Google STUN.
 */
function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.miwifi.com:3478' },
    { urls: 'stun:stun.chat.bilibili.com:3478' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
  ];
  const custom = loadCustomTurnConfig();
  const cleanUrl = custom.urls.trim();
  if (cleanUrl) {
    const entry: RTCIceServer = {
      urls: cleanUrl.split(',').map((u) => u.trim()).filter(Boolean),
    };
    if (custom.username.trim()) entry.username = custom.username.trim();
    if (custom.credential.trim()) entry.credential = custom.credential.trim();
    servers.unshift(entry);
  }
  return servers;
}

export function generateRoomCode(len = 6): string {
  let out = '';
  const arr = new Uint32Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
    for (let i = 0; i < len; i++) out += ROOM_CHARS[arr[i] % ROOM_CHARS.length];
  } else {
    for (let i = 0; i < len; i++) out += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function buildRoomInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('mode');
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export function clearRoomUrlParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors
  }
}

export function getPingColor(rttMs: number): string {
  if (rttMs <= 75) return '#22c55e';
  if (rttMs <= 165) return '#eab308';
  return '#ef4444';
}

export interface CoopNetworkCallbacks {
  onStatusChange?: (
    status: CoopConnectionStatus,
    role: CoopRole,
    roomCode: string,
    errorMsg?: string,
    stageText?: string,
    transportMode?: CoopTransportMode
  ) => void;
  onRttUpdate?: (rttMs: number) => void;
  onPacket?: (pkt: CoopPacket) => void;
  onPeerDisconnected?: (reason: string) => void;
}

/**
 * Dual-Engine Zero-Backend 2P Co-op Transport (v3.2.1):
 * 1) Primary: WebRTC P2P DataChannel via PeerJS with China-first verified STUN servers
 *    (MiWiFi / Bilibili / Cloudflare / Metered / Twilio) + Host signaling auto-keepalive.
 * 2) Automatic Fallback: Pure-TypeScript MQTT-over-WSS Cloud Relay (EMQX / HiveMQ)
 *    that kicks in automatically within 6.5s when Symmetric NAT, 4G/5G CGNAT, or firewalls
 *    block P2P ICE hole-punching — or can be selected directly for 1-second instant join.
 */
export class CoopNetwork {
  public role: CoopRole = 'none';
  public status: CoopConnectionStatus = 'idle';
  public transportMode: CoopTransportMode = 'none';
  public roomCode = '';
  public rttMs = 0;
  public errorMessage = '';
  public stageText = '';

  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private relay: WssRelayTransport | null = null;
  private relaySessionId = '';

  private peerReady = false;
  private relayReady = false;
  private peerFailed = false;
  private relayFailed = false;

  private heartbeatTimer: number | null = null;
  private p2pFallbackTimer: number | null = null;
  private relayJoinTimer: number | null = null;
  private relayJoinRetryTimer: number | null = null;
  private peerReconnectTimer: number | null = null;
  private lastHeardAt = 0;
  private callbacks: CoopNetworkCallbacks = {};
  private manualClosing = false;
  private visibilityBound = false;

  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.role === 'host' && this.peer && !this.peer.destroyed && this.peer.disconnected) {
      try {
        this.peer.reconnect();
      } catch {
        // ignore reconnect errors
      }
    }
  };

  public setCallbacks(cb: CoopNetworkCallbacks): void {
    this.callbacks = cb;
  }

  private emitStatus(status: CoopConnectionStatus, err = '', stage = ''): void {
    this.status = status;
    this.errorMessage = err;
    this.stageText = stage;
    this.callbacks.onStatusChange?.(status, this.role, this.roomCode, err || undefined, stage || undefined, this.transportMode);
  }

  private clearHandShakeTimers(): void {
    if (this.p2pFallbackTimer !== null) {
      window.clearTimeout(this.p2pFallbackTimer);
      this.p2pFallbackTimer = null;
    }
    if (this.relayJoinTimer !== null) {
      window.clearTimeout(this.relayJoinTimer);
      this.relayJoinTimer = null;
    }
    if (this.relayJoinRetryTimer !== null) {
      window.clearInterval(this.relayJoinRetryTimer);
      this.relayJoinRetryTimer = null;
    }
    if (this.peerReconnectTimer !== null) {
      window.clearTimeout(this.peerReconnectTimer);
      this.peerReconnectTimer = null;
    }
  }

  private bindVisibilityListener(): void {
    if (!this.visibilityBound && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      this.visibilityBound = true;
    }
  }

  private unbindVisibilityListener(): void {
    if (this.visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.visibilityBound = false;
    }
  }

  /**
   * Host creates a 6-character room listening simultaneously on BOTH PeerJS P2P
   * and WSS Cloud Relay so any guest (LAN, cross-ISP, 4G/5G Symmetric NAT) can join seamlessly.
   */
  public createRoom(preferredCode?: string, retryCount = 0): void {
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'host';
    this.transportMode = 'none';
    this.peerReady = false;
    this.relayReady = false;
    this.peerFailed = false;
    this.relayFailed = false;
    this.relaySessionId = '';
    this.roomCode = preferredCode ? normalizeRoomCode(preferredCode) : generateRoomCode(6);
    if (this.roomCode.length < 4) this.roomCode = generateRoomCode(6);
    this.emitStatus('creating', '', '正在建立双通道房间（P2P 直连 + 云端中继）…');
    this.bindVisibilityListener();

    // 1) Start WSS Cloud Relay listener in parallel (fast <400ms, never blocked by NAT!)
    this.startHostRelay(this.roomCode);

    // 2) Start PeerJS P2P listener with China-first STUN & auto-keepalive
    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const peer = new Peer(peerId, {
      debug: 0,
      config: { iceServers: buildIceServers() },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer || this.manualClosing) return;
      this.peerReady = true;
      if (this.status === 'creating') {
        this.emitStatus('waiting', '', this.relayReady ? '双通道就绪（P2P + 云端中继监听中）' : 'P2P 信令就绪，正在同步云端中继…');
      } else if (this.status === 'waiting') {
        this.emitStatus('waiting', '', this.relayReady ? '双通道就绪（P2P + 云端中继监听中）' : 'P2P 信令监听中');
      }
    });

    peer.on('disconnected', () => {
      if (this.peer !== peer || this.manualClosing || peer.destroyed) return;
      // Auto-keepalive: PeerJS 0.peerjs.com drops idle WebSockets after ~45s or tab switch!
      if (this.peerReconnectTimer !== null) window.clearTimeout(this.peerReconnectTimer);
      this.peerReconnectTimer = window.setTimeout(() => {
        if (this.peer === peer && !this.manualClosing && !peer.destroyed && peer.disconnected) {
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        }
      }, 1500);
    });

    peer.on('connection', (incoming) => {
      if (this.peer !== peer || this.manualClosing) return;
      // Only allow 1 guest (2P co-op)
      if (this.status === 'connected') {
        try {
          incoming.close();
        } catch {
          // ignore
        }
        return;
      }
      // Close any stale half-open previous connection before binding the new guest
      if (this.conn && this.conn !== incoming) {
        try {
          this.conn.close();
        } catch {
          // ignore
        }
      }
      this.bindPeerConnection(incoming);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      if (err.type === 'unavailable-id' && retryCount < 4) {
        this.createRoom(generateRoomCode(6), retryCount + 1);
        return;
      }
      this.peerFailed = true;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        const msg = err.type === 'network' ? 'P2P 信令网络波动' : `房间异常: ${err.message || err.type || '未知错误'}`;
        this.handleUnexpectedDrop(msg);
      } else if (this.relayReady) {
        // Relay is already alive! Keep the room open seamlessly via Cloud Relay!
        if (this.status === 'creating' || this.status === 'waiting') {
          this.emitStatus('waiting', '', '云端中继通道已就绪（好友可秒连）');
        }
      } else if (this.relayFailed) {
        const msg = err.type === 'network' ? '无法连接信令与中继节点，请检查网络' : `房间创建失败: ${err.message || err.type || '未知错误'}`;
        this.emitStatus('error', msg);
      }
    });
  }

  private startHostRelay(code: string): void {
    this.relay?.close();
    const cid = `wwh_${code}_${generateRoomCode(4)}`;
    const subTopic = `${RELAY_TOPIC_PREFIX}${code}/c2h`;
    const pubTopic = `${RELAY_TOPIC_PREFIX}${code}/h2c`;
    const relay = new WssRelayTransport(cid, subTopic, pubTopic, {
      onReady: (label) => {
        if (this.relay !== relay || this.manualClosing) return;
        this.relayReady = true;
        if (this.status === 'creating' || this.status === 'waiting') {
          const st = this.peerReady
            ? `双通道就绪（P2P + ${label} 云端中继监听中）`
            : `${label} 云端中继就绪（等待 P2 连入）`;
          this.emitStatus('waiting', '', st);
        }
      },
      onMessage: (raw) => {
        if (this.relay !== relay || this.manualClosing || !raw || typeof raw !== 'object') return;
        this.handleRelayEnvelope(raw as RelayEnvelope);
      },
      onError: (reason) => {
        if (this.relay !== relay || this.manualClosing) return;
        this.relayFailed = true;
        if (this.status === 'connected' && this.transportMode === 'relay') {
          this.handleUnexpectedDrop(reason);
        } else if (this.peerFailed && !this.peerReady) {
          this.emitStatus('error', reason);
        }
      },
      onClose: () => {
        if (this.relay !== relay || this.manualClosing) return;
        if (this.status === 'connected' && this.transportMode === 'relay') {
          this.handleUnexpectedDrop('云端中继连接已断开');
        }
      },
    });
    this.relay = relay;
    relay.connect(0);
  }

  /**
   * Guest joins an existing 6-character room code.
   * - `auto` (default): tries WebRTC P2P direct first (China-first STUN) for up to 6.5s,
   *   then automatically falls back to WSS Cloud Relay on ICE failure or timeout.
   * - `relay`: connects directly through WSS Cloud Relay in <1s (immune to Symmetric NAT / 4G/5G).
   */
  public joinRoom(rawCode: string, preference: CoopConnectPreference = 'auto'): void {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4) {
      this.emitStatus('error', '请输入有效的 6 位房间码');
      return;
    }
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'client';
    this.transportMode = 'none';
    this.roomCode = code;
    this.relaySessionId = generateRoomCode(8);

    if (preference === 'relay') {
      this.startClientRelayJoin(code, '正在通过云端中继极速连入房间…');
      return;
    }

    this.emitStatus('joining', '', '步骤 1/2：正在连接信令服并尝试 P2P 直连（6秒未通将自动切云端中继）…');

    const peer = new Peer({
      debug: 0,
      config: { iceServers: buildIceServers() },
    });
    this.peer = peer;

    // Hard 6.5s cap for WebRTC P2P hole-punching -> automatic Cloud Relay fallback!
    this.p2pFallbackTimer = window.setTimeout(() => {
      if (this.peer === peer && !this.manualClosing && this.status === 'joining') {
        this.fallbackClientToRelay(code, 'P2P 直连受 NAT/防火墙限制，已自动切换云端中继通道…');
      }
    }, P2P_FALLBACK_TIMEOUT_MS);

    peer.on('open', () => {
      if (this.peer !== peer || this.manualClosing || this.status !== 'joining') return;
      this.emitStatus('joining', '', `步骤 1/2：信令已通，正在与房间 #${code} 进行 P2P 穿透握手…`);
      const conn = peer.connect(`${PEER_PREFIX}${code}`, {
        reliable: true,
        serialization: 'json',
      });
      this.bindPeerConnection(conn);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        const msg = `联机连接错误: ${err.message || err.type || '未知错误'}`;
        this.handleUnexpectedDrop(msg);
      } else if (this.status === 'joining') {
        // Even on peer-unavailable or network error, try Cloud Relay once in case Host's PeerJS dropped!
        const reason =
          err.type === 'peer-unavailable'
            ? `P2P 信令未寻址到 #${code}，正在尝试云端中继通道寻房…`
            : 'P2P 信令节点不可达，已自动切换云端中继通道…';
        this.fallbackClientToRelay(code, reason);
      }
    });
  }

  /** Cancel an in-progress join cleanly so the user is never stuck spinning. */
  public cancelJoin(): void {
    if (this.role === 'client' && this.status === 'joining') {
      this.disconnect(false);
    }
  }

  /** Keep Host room alive with the same code when P2 drops while still in the lobby. */
  public resetHostToWaiting(notice?: string): void {
    if (this.role !== 'host') return;
    this.stopHeartbeat();
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.transportMode = 'none';
    this.relaySessionId = '';
    this.rttMs = 0;
    this.emitStatus('waiting', notice ?? '', '等待 P2 连入（P2P + 云端中继监听中）');
  }

  private fallbackClientToRelay(code: string, stageMsg: string): void {
    if (this.manualClosing || this.status === 'connected') return;
    this.clearHandShakeTimers();
    // Tear down stuck PeerJS attempt cleanly without touching role/roomCode
    const oldConn = this.conn;
    const oldPeer = this.peer;
    this.conn = null;
    this.peer = null;
    try {
      oldConn?.close();
    } catch {
      // ignore
    }
    try {
      oldPeer?.destroy();
    } catch {
      // ignore
    }
    this.startClientRelayJoin(code, stageMsg);
  }

  private startClientRelayJoin(code: string, stageMsg: string): void {
    this.clearHandShakeTimers();
    this.relay?.close();
    this.emitStatus('joining', '', stageMsg);

    const sid = this.relaySessionId || generateRoomCode(8);
    this.relaySessionId = sid;
    const cid = `wwc_${code}_${generateRoomCode(4)}`;
    const subTopic = `${RELAY_TOPIC_PREFIX}${code}/h2c`;
    const pubTopic = `${RELAY_TOPIC_PREFIX}${code}/c2h`;

    const relay = new WssRelayTransport(cid, subTopic, pubTopic, {
      onReady: (label) => {
        if (this.relay !== relay || this.manualClosing || this.status !== 'joining') return;
        this.emitStatus('joining', '', `步骤 2/2：已接入 ${label} 云端中继，正在呼叫房主 #${code}…`);
        relay.publish({ _sys: 'RELAY_JOIN', sid } satisfies RelayEnvelope);
        // Re-send join ping every 1.4s in case of brief packet jitter
        this.relayJoinRetryTimer = window.setInterval(() => {
          if (this.relay === relay && !this.manualClosing && this.status === 'joining') {
            relay.publish({ _sys: 'RELAY_JOIN', sid } satisfies RelayEnvelope);
          }
        }, 1400);
      },
      onMessage: (raw) => {
        if (this.relay !== relay || this.manualClosing || !raw || typeof raw !== 'object') return;
        this.handleRelayEnvelope(raw as RelayEnvelope);
      },
      onError: (reason) => {
        if (this.relay !== relay || this.manualClosing) return;
        this.clearHandShakeTimers();
        if (this.status === 'connected' && this.transportMode === 'relay') {
          this.handleUnexpectedDrop(reason);
        } else {
          this.emitStatus('error', reason);
        }
      },
      onClose: () => {
        if (this.relay !== relay || this.manualClosing) return;
        if (this.status === 'connected' && this.transportMode === 'relay') {
          this.handleUnexpectedDrop('云端中继通道已断开');
        }
      },
    });
    this.relay = relay;
    relay.connect(0);

    // Hard timeout if host room does not reply on relay
    this.relayJoinTimer = window.setTimeout(() => {
      if (this.relay === relay && !this.manualClosing && this.status === 'joining') {
        this.clearHandShakeTimers();
        relay.close();
        this.relay = null;
        this.emitStatus(
          'error',
          `未能连入房间 #${code}：请确认房主仍停留在「2P 联机大厅」且房间码无误（双方均需访问最新版线上页面）`
        );
      }
    }, RELAY_JOIN_TIMEOUT_MS);
  }

  private handleRelayEnvelope(env: RelayEnvelope): void {
    if (env._sys === 'RELAY_JOIN' && this.role === 'host') {
      if (this.status === 'connected') {
        // Ignore duplicate join pings from same active session; tell other guests room is full
        if (this.transportMode === 'relay' && env.sid === this.relaySessionId) {
          this.relay?.publish({ _sys: 'RELAY_ACK', sid: env.sid } satisfies RelayEnvelope);
        } else {
          this.relay?.publish({ _sys: 'RELAY_BUSY', sid: env.sid } satisfies RelayEnvelope);
        }
        return;
      }
      // Accept guest over Cloud Relay!
      if (this.conn) {
        try {
          this.conn.close();
        } catch {
          // ignore
        }
        this.conn = null;
      }
      this.relaySessionId = env.sid;
      this.transportMode = 'relay';
      this.lastHeardAt = performance.now();
      this.rttMs = 38;
      this.relay?.publish({ _sys: 'RELAY_ACK', sid: env.sid } satisfies RelayEnvelope);
      this.emitStatus('connected', '', `已通过 ${this.relay?.brokerLabel || '云端中继'} 建立稳定连接`);
      this.startHeartbeat();
      return;
    }

    if (env._sys === 'RELAY_ACK' && this.role === 'client') {
      if (env.sid !== this.relaySessionId || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.transportMode = 'relay';
      this.lastHeardAt = performance.now();
      this.rttMs = 38;
      this.emitStatus('connected', '', `已通过 ${this.relay?.brokerLabel || '云端中继'} 连入房间 #${this.roomCode}`);
      this.startHeartbeat();
      return;
    }

    if (env._sys === 'RELAY_BUSY' && this.role === 'client') {
      if (env.sid !== this.relaySessionId || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.relay?.close();
      this.relay = null;
      this.emitStatus('error', `房间 #${this.roomCode} 已满员（2/2）`);
      return;
    }

    if (env._sys === 'DATA' && this.transportMode === 'relay' && env.sid === this.relaySessionId) {
      this.handleIncomingPacket(env.pkt);
    }
  }

  private bindPeerConnection(conn: DataConnection): void {
    this.conn = conn;
    this.lastHeardAt = performance.now();

    // Monitor underlying WebRTC RTCPeerConnection ICE state for instant NAT failure detection!
    const attachIceMonitor = () => {
      const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
      if (!pc) return;
      pc.oniceconnectionstatechange = () => {
        if (this.conn !== conn || this.manualClosing) return;
        const ice = pc.iceConnectionState;
        if (this.role === 'client' && this.status === 'joining') {
          if (ice === 'checking') {
            this.emitStatus('joining', '', '步骤 1/2：正在进行 WebRTC NAT 穿透打洞…');
          } else if (ice === 'failed') {
            this.fallbackClientToRelay(this.roomCode, 'NAT 打洞失败，已立即切换云端中继通道…');
          }
        } else if (this.status === 'connected' && this.transportMode === 'p2p' && ice === 'failed') {
          this.handleUnexpectedDrop('P2P 网络链路中断');
        }
      };
    };
    attachIceMonitor();
    window.setTimeout(attachIceMonitor, 120);

    conn.on('open', () => {
      if (this.conn !== conn || this.manualClosing || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.transportMode = 'p2p';
      this.lastHeardAt = performance.now();
      this.rttMs = 14;
      this.emitStatus('connected', '', '已通过 WebRTC P2P 低延迟直连');
      this.startHeartbeat();
    });

    conn.on('data', (raw: unknown) => {
      if (this.conn !== conn || this.transportMode !== 'p2p' || !raw || typeof raw !== 'object') return;
      this.handleIncomingPacket(raw as CoopPacket);
    });

    conn.on('close', () => {
      if (this.conn !== conn || this.manualClosing) return;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        this.handleUnexpectedDrop('队友已断开连接');
      } else if (this.role === 'client' && this.status === 'joining') {
        this.fallbackClientToRelay(this.roomCode, 'P2P 通道被关闭，正在改用云端中继连接…');
      }
    });

    conn.on('error', (err: Error) => {
      if (this.conn !== conn || this.manualClosing) return;
      if (err?.message && err.message.includes('too big')) {
        // Ignore single oversized snapshot warning; send() pre-trims SNAP well below 13KB SCTP limit
        return;
      }
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        this.handleUnexpectedDrop(`数据通道中断: ${err.message || '连接异常'}`);
      } else if (this.role === 'client' && this.status === 'joining') {
        this.fallbackClientToRelay(this.roomCode, 'P2P 握手异常，正在改用云端中继连接…');
      }
    });
  }

  private handleIncomingPacket(pkt: CoopPacket): void {
    this.lastHeardAt = performance.now();
    if (pkt.t === 'PING') {
      this.send({ t: 'PONG', ts: pkt.ts });
      return;
    }
    if (pkt.t === 'PONG') {
      const measured = Math.max(1, Math.round(performance.now() - pkt.ts));
      this.rttMs = this.rttMs > 0 ? Math.round(this.rttMs * 0.6 + measured * 0.4) : measured;
      this.callbacks.onRttUpdate?.(this.rttMs);
      if (this.role === 'host') {
        this.send({ t: 'RTT_SYNC', rttMs: this.rttMs });
      }
      return;
    }
    if (pkt.t === 'RTT_SYNC') {
      this.rttMs = pkt.rttMs;
      this.callbacks.onRttUpdate?.(this.rttMs);
      return;
    }
    if (pkt.t === 'BYE') {
      this.handleUnexpectedDrop(pkt.reason || '对方已离开房间');
      return;
    }
    this.callbacks.onPacket?.(pkt);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    if (this.role === 'host') {
      this.send({ t: 'PING', ts: performance.now() });
    }
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.isConnected()) return;
      const silence = performance.now() - this.lastHeardAt;
      if (silence > HEARTBEAT_TIMEOUT_MS) {
        this.handleUnexpectedDrop('连接超时（超过 12 秒未收到队友响应）');
        return;
      }
      if (this.role === 'host') {
        this.send({ t: 'PING', ts: performance.now() });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private handleUnexpectedDrop(reason: string): void {
    if (this.manualClosing || this.status === 'disconnected') return;
    this.clearHandShakeTimers();
    this.stopHeartbeat();
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    if (this.transportMode === 'relay' && this.role === 'client') {
      this.relay?.close();
      this.relay = null;
    }
    this.transportMode = 'none';
    this.emitStatus('disconnected', reason);
    this.callbacks.onPeerDisconnected?.(reason);
  }

  public send(pkt: CoopPacket): boolean {
    if (!this.isConnected()) return false;
    try {
      // Keep SNAP payloads compact (<= 12.6KB P2P / <= 10KB Relay) for smooth zero-jitter streaming
      if (pkt.t === 'SNAP') {
        const cap = this.transportMode === 'relay' ? 9800 : 12600;
        const s = pkt.data;
        let encodedLen = JSON.stringify(pkt).length;
        if (encodedLen > cap && s.pickups.length > 8) {
          s.pickups = s.pickups.slice(0, 8);
          encodedLen = JSON.stringify(pkt).length;
        }
        if (encodedLen > cap && s.projs.length > 12) {
          s.projs = s.projs.slice(0, 12);
          encodedLen = JSON.stringify(pkt).length;
        }
        while (encodedLen > cap && s.enemies.length > 8) {
          s.enemies = s.enemies.slice(0, Math.max(8, s.enemies.length - 6));
          encodedLen = JSON.stringify(pkt).length;
        }
      }
      if (this.transportMode === 'p2p' && this.conn && this.conn.open) {
        this.conn.send(pkt);
        return true;
      }
      if (this.transportMode === 'relay' && this.relay && this.relay.ready) {
        return this.relay.publish({ _sys: 'DATA', sid: this.relaySessionId, pkt } satisfies RelayEnvelope);
      }
      return false;
    } catch {
      return false;
    }
  }

  public isConnected(): boolean {
    if (this.status !== 'connected') return false;
    if (this.transportMode === 'p2p') return Boolean(this.conn && this.conn.open);
    if (this.transportMode === 'relay') return Boolean(this.relay && this.relay.ready);
    return false;
  }

  /** Complete teardown of PeerJS instance, DataChannel, WSS Relay & all timers. */
  public disconnect(silent = false): void {
    this.manualClosing = true;
    this.clearHandShakeTimers();
    this.stopHeartbeat();
    this.unbindVisibilityListener();

    if (this.isConnected()) {
      try {
        this.send({ t: 'BYE', reason: '对方主动退出房间' });
      } catch {
        // ignore
      }
    }
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    try {
      this.relay?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer = null;
    this.relay = null;
    this.relaySessionId = '';
    this.peerReady = false;
    this.relayReady = false;
    this.peerFailed = false;
    this.relayFailed = false;
    this.role = 'none';
    this.transportMode = 'none';
    this.roomCode = '';
    this.rttMs = 0;
    this.errorMessage = '';
    this.stageText = '';
    if (!silent) {
      this.emitStatus('idle');
    } else {
      this.status = 'idle';
    }
  }
}
