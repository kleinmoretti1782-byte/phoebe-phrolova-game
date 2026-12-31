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

export type CoopRole = 'none' | 'host' | 'client';
export type CoopConnectionStatus = 'idle' | 'creating' | 'waiting' | 'joining' | 'connected' | 'disconnected' | 'error';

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

const PEER_PREFIX = 'ww-coop-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEARTBEAT_INTERVAL_MS = 1000;
const HEARTBEAT_TIMEOUT_MS = 10000;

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
  if (rttMs <= 65) return '#22c55e';
  if (rttMs <= 145) return '#eab308';
  return '#ef4444';
}

export interface CoopNetworkCallbacks {
  onStatusChange?: (status: CoopConnectionStatus, role: CoopRole, roomCode: string, errorMsg?: string) => void;
  onRttUpdate?: (rttMs: number) => void;
  onPacket?: (pkt: CoopPacket) => void;
  onPeerDisconnected?: (reason: string) => void;
}

/**
 * Zero-backend WebRTC P2P transport powered by PeerJS.
 * Compatible with static hosting (GitHub Pages / Vercel) with 1Hz PING/PONG RTT
 * telemetry and 10s heartbeat timeout protection.
 */
export class CoopNetwork {
  public role: CoopRole = 'none';
  public status: CoopConnectionStatus = 'idle';
  public roomCode = '';
  public rttMs = 0;
  public errorMessage = '';

  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private heartbeatTimer: number | null = null;
  private lastHeardAt = 0;
  private callbacks: CoopNetworkCallbacks = {};
  private manualClosing = false;

  public setCallbacks(cb: CoopNetworkCallbacks): void {
    this.callbacks = cb;
  }

  private emitStatus(status: CoopConnectionStatus, err = ''): void {
    this.status = status;
    this.errorMessage = err;
    this.callbacks.onStatusChange?.(status, this.role, this.roomCode, err || undefined);
  }

  /** Host creates a 6-character room and waits for P2 DataChannel connection. */
  public createRoom(preferredCode?: string, retryCount = 0): void {
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'host';
    this.roomCode = preferredCode ? normalizeRoomCode(preferredCode) : generateRoomCode(6);
    if (this.roomCode.length < 4) this.roomCode = generateRoomCode(6);
    this.emitStatus('creating');

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const peer = new Peer(peerId, {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      this.emitStatus('waiting');
    });

    peer.on('connection', (incoming) => {
      if (this.peer !== peer) return;
      // Only allow 1 guest (2P co-op)
      if (this.conn && this.conn.open) {
        incoming.close();
        return;
      }
      this.bindConnection(incoming);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      if (err.type === 'unavailable-id' && retryCount < 4) {
        this.createRoom(generateRoomCode(6), retryCount + 1);
        return;
      }
      const msg = err.type === 'network' ? '无法连接信令节点，请检查网络' : `房间异常: ${err.message || err.type || '未知错误'}`;
      if (this.status === 'connected') {
        this.handleUnexpectedDrop(msg);
      } else {
        this.emitStatus('error', msg);
      }
    });
  }

  /** Guest joins an existing 6-character room code. */
  public joinRoom(rawCode: string): void {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4) {
      this.emitStatus('error', '请输入有效的 6 位房间码');
      return;
    }
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'client';
    this.roomCode = code;
    this.emitStatus('joining');

    const peer = new Peer({
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(`${PEER_PREFIX}${code}`, {
        reliable: true,
        serialization: 'json',
      });
      this.bindConnection(conn);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      const msg =
        err.type === 'peer-unavailable'
          ? `未找到房间 ${code}（请确认房主已建房且房间码正确）`
          : `联机连接错误: ${err.message || err.type || '未知错误'}`;
      if (this.status === 'connected') {
        this.handleUnexpectedDrop(msg);
      } else {
        this.emitStatus('error', msg);
      }
    });
  }

  private bindConnection(conn: DataConnection): void {
    this.conn = conn;
    this.lastHeardAt = performance.now();

    conn.on('open', () => {
      if (this.conn !== conn) return;
      this.lastHeardAt = performance.now();
      this.rttMs = 12;
      this.emitStatus('connected');
      this.startHeartbeat();
    });

    conn.on('data', (raw: unknown) => {
      if (this.conn !== conn || !raw || typeof raw !== 'object') return;
      this.lastHeardAt = performance.now();
      const pkt = raw as CoopPacket;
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
    });

    conn.on('close', () => {
      if (this.conn !== conn || this.manualClosing) return;
      this.handleUnexpectedDrop('队友已断开连接');
    });

    conn.on('error', (err: Error) => {
      if (this.conn !== conn || this.manualClosing) return;
      if (err?.message && err.message.includes('too big')) {
        // Ignore single oversized snapshot warning; send() pre-trims SNAP below 13KB SCTP frame limit
        return;
      }
      this.handleUnexpectedDrop(`数据通道中断: ${err.message || '连接异常'}`);
    });
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    // Send immediate ping for instant RTT display in lobby!
    if (this.role === 'host') {
      this.send({ t: 'PING', ts: performance.now() });
    }
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.conn || !this.conn.open) return;
      const silence = performance.now() - this.lastHeardAt;
      if (silence > HEARTBEAT_TIMEOUT_MS) {
        this.handleUnexpectedDrop('连接超时（超过 10 秒未收到队友响应）');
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
    this.stopHeartbeat();
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.emitStatus('disconnected', reason);
    this.callbacks.onPeerDisconnected?.(reason);
  }

  public send(pkt: CoopPacket): boolean {
    if (!this.conn || !this.conn.open) return false;
    try {
      // PeerJS JsonSerializer enforces a 16KB (16384 byte) single-SCTP-frame ceiling.
      // Hard-cap SNAP payloads well below 13KB so large monster waves never overflow JSON channel!
      if (pkt.t === 'SNAP') {
        const s = pkt.data;
        let encodedLen = JSON.stringify(pkt).length;
        if (encodedLen > 12600 && s.pickups.length > 8) {
          s.pickups = s.pickups.slice(0, 8);
          encodedLen = JSON.stringify(pkt).length;
        }
        if (encodedLen > 12600 && s.projs.length > 12) {
          s.projs = s.projs.slice(0, 12);
          encodedLen = JSON.stringify(pkt).length;
        }
        while (encodedLen > 12600 && s.enemies.length > 8) {
          s.enemies = s.enemies.slice(0, Math.max(8, s.enemies.length - 6));
          encodedLen = JSON.stringify(pkt).length;
        }
      }
      this.conn.send(pkt);
      return true;
    } catch {
      return false;
    }
  }

  public isConnected(): boolean {
    return this.status === 'connected' && Boolean(this.conn && this.conn.open);
  }

  /** Complete teardown of PeerJS instance, DataChannel & all timers. */
  public disconnect(silent = false): void {
    this.manualClosing = true;
    this.stopHeartbeat();
    if (this.conn && this.conn.open) {
      try {
        this.conn.send({ t: 'BYE', reason: '对方主动退出房间' } satisfies CoopPacket);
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
    this.conn = null;
    this.peer = null;
    this.role = 'none';
    this.roomCode = '';
    this.rttMs = 0;
    this.errorMessage = '';
    if (!silent) {
      this.emitStatus('idle');
    } else {
      this.status = 'idle';
    }
  }
}
