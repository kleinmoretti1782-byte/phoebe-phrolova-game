import Peer, { type DataConnection } from 'peerjs';
import type {
  BiomeStage,
  CharacterId,
  CoopRunSummary,
  CoopSlot,
  DamageBreakdown,
  DifficultyId,
  DpsSample,
  EchoCost,
  EchoId,
  EchoRarity,
  ElementType,
  EmoteIndex,
  GameMode,
  IllusiveHudState,
  PhoebeStance,
  PhrolovaNoteType,
  SkinId,
  SonataId,
  UpgradeChoice,
  UpgradeMetaphorId,
  WeaponId,
} from '../game/types';
import type { HeroActionPose } from '../engine/ActionSpriteManager';
import type { GroundDecalKind } from '../engine/VFXEngine';
import type { GroundZoneKind, ProjectileKind } from '../game/Entities';
import type { SelectableMapId } from '../game/MapRegistry';
import { WssRelayTransport } from './WssRelayTransport';

export type CoopRole = 'none' | 'host' | 'client';
export type CoopGuestSlot = 'p2' | 'p3';
export type CoopConnectionStatus = 'idle' | 'creating' | 'waiting' | 'joining' | 'connected' | 'disconnected' | 'error';
export type CoopTransportMode = 'none' | 'p2p' | 'relay';
export type CoopConnectPreference = 'auto' | 'relay';

export interface CustomTurnConfig {
  urls: string;
  username: string;
  credential: string;
}

export interface CoopPlayerProfile {
  slot: CoopSlot;
  name: string;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  weaponRefine: number;
  mainEchoId: EchoId;
  metamorphIds?: UpgradeMetaphorId[];
  titleId?: string | null;
  activeSonata5?: SonataId | null;
  resonanceChain?: number;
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
  airH?: number;
  hitStun?: number;
  zaniBlaze?: number;
  zaniBerserk?: number;
  skReviveReady?: boolean;
  activeSonata5?: SonataId | null;
  titleId?: string | null;
  resonanceChain?: number;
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
  loreleiNight?: boolean;
  loreleiShield?: number;
  arenaZone?: 0 | 1;
}

export interface CoopProjSnap {
  id: number;
  actor: CoopSlot | 'enemy';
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

export interface CoopPvpveSnap {
  p1Wave: number;
  p2Wave: number;
  totalWaves: number;
  p1Score: number;
  p2Score: number;
  p1Pts: number;
  p2Pts: number;
  p1Smoke: number;
  p2Smoke: number;
  p1Chaos: 'none' | 'haste' | 'gravity' | 'flame';
  p1ChaosSec: number;
  p2Chaos: 'none' | 'haste' | 'gravity' | 'flame';
  p2ChaosSec: number;
  p1Disrupts: number;
  p2Disrupts: number;
  p1Alert: string | null;
  p2Alert: string | null;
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
  finaleStage?: number;
  finaleSupplyActive?: boolean;
  finaleSupplySec?: number;
  finaleP1Picked?: boolean;
  finaleP2Picked?: boolean;
  finaleP3Picked?: boolean;
  selectedMapId?: SelectableMapId;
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
  p2?: CoopHeroSnap;
  p3?: CoopHeroSnap;
  enemies: CoopEnemySnap[];
  projs: CoopProjSnap[];
  rings: Array<{ id: number; x: number; y: number; r: number }>;
  lilies: Array<{ x: number; y: number }>;
  zones: Array<{ id: number; kind: GroundZoneKind; x: number; y: number; r: number; life: number; maxLife: number; owner: 'friendly' | 'enemy' }>;
  drops: Array<{ id: number; echoId: EchoId; cost: EchoCost; rarity: EchoRarity; shiny: boolean; x: number; y: number; p1?: 1; p2?: 1; p3?: 1 }>;
  pickups: Array<{ id: number; kind: 'xp' | 'skewer' | 'ticket'; x: number; y: number; p1?: 1; p2?: 1; p3?: 1 }>;
  hecate: { x: number; y: number; life: number; slashAnim: number; slashAng: number } | null;
  stellarDomain?: { x: number; y: number; r: number; stage: 1 | 2 | 3; life: number } | null;
  lasers: Array<{ x1: number; y1: number; x2: number; y2: number; color: string; w: number; life: number; maxLife: number; owner: 'friendly' | 'enemy' }>;
  intermissionP1Ready?: boolean;
  intermissionP2Ready?: boolean;
  intermissionP3Ready?: boolean;
  towerVote?: {
    p1: 'tune' | 'metamorph' | 'skewer' | null;
    p2: 'tune' | 'metamorph' | 'skewer' | null;
    p3?: 'tune' | 'metamorph' | 'skewer' | null;
    sec: number;
  } | null;
  trainingFlags?: { infiniteHp: boolean; infiniteEnergy: boolean; fullConcerto: boolean; zeroEchoCd: boolean; maxResonanceS6?: boolean };
  dummyDps?: { p1: number; p1Tot: number; p2: number; p2Tot: number; p3?: number; p3Tot?: number };
  overloadPrompt?: { initiator: CoopSlot; sec: number; pressedCount?: number; neededCount?: number } | null;
  levelUpSync?: { active: boolean; level: number; p1Done: boolean; p2Done: boolean; p3Done?: boolean; sec: number } | null;
  brokenObstacleIds?: number[];
  pvpve?: CoopPvpveSnap | null;
  customStage?: { title: string; wave: number; totalWaves: number; bossPhase: boolean; code: string } | null;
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
  | 'judgment'
  | 'firework_boom'
  | 'ice_shatter'
  | 'portal_warp'
  | 'plunge_slam'
  | 'domain_dim'
  | 'quickswap_ghost';

export interface CoopVfxEvent {
  actor: CoopSlot | 'sys';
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
  | { t: 'ASSIGN_SLOT'; slot: CoopGuestSlot }
  | { t: 'GUEST_LEFT'; slot: CoopGuestSlot; reason: string }
  | { t: 'HELLO'; profile: CoopPlayerProfile }
  | {
      t: 'LOBBY_STATE';
      roomCode: string;
      host: CoopPlayerProfile;
      guests: Partial<Record<CoopGuestSlot, { profile: CoopPlayerProfile; ready: boolean }>>;
      client?: CoopPlayerProfile | null;
      clientReady?: boolean;
      mode: GameMode;
      difficulty: DifficultyId;
      seed: string;
      crisisIds: string[];
      mapId?: SelectableMapId;
      workshopCode?: string;
    }
  | { t: 'CLIENT_UPDATE'; profile: CoopPlayerProfile; ready: boolean }
  | {
      t: 'START_MATCH';
      seed: string;
      mode: GameMode;
      difficulty: DifficultyId;
      crisisIds: string[];
      mapId?: SelectableMapId;
      workshopCode?: string;
      p1: CoopPlayerProfile;
      p2?: CoopPlayerProfile;
      p3?: CoopPlayerProfile;
    }
  | { t: 'INPUT'; data: ClientInputPacket }
  | { t: 'SNAP'; data: CoopWorldSnapshot }
  | { t: 'VFX'; data: CoopVfxEvent }
  | { t: 'EMOTE_EVENT'; slot: CoopSlot; char: CharacterId; emote: EmoteIndex }
  | { t: 'REST_READY'; slot: CoopSlot; ready: boolean }
  | { t: 'TOWER_VOTE'; slot: CoopSlot; door: 'tune' | 'metamorph' | 'skewer' }
  | { t: 'FINALE_SUPPLY_PICK'; slot: CoopSlot; choice: 'heal50' | 'atk20' | 'reset_ult' }
  | { t: 'ILLUSIVE_STATE'; state: IllusiveHudState }
  | { t: 'ILLUSIVE_VOTE'; kind: 'node' | 'event'; targetId: string }
  | { t: 'ILLUSIVE_ACTION'; action: 'buy' | 'camp_heal' | 'camp_upgrade' | 'reward_pick' | 'ready' | 'event_continue'; targetId?: string }
  | { t: 'LEVELUP_START'; level: number; choices: UpgradeChoice[]; sec: number }
  | { t: 'LEVELUP_PICK'; id: UpgradeMetaphorId }
  | {
      t: 'MATCH_END';
      victory: boolean;
      kills: number;
      timeSec: number;
      p1Dmg: number;
      p2Dmg: number;
      p3Dmg?: number;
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
  | { _sys: 'RELAY_ACK'; sid: string; slot: CoopGuestSlot }
  | { _sys: 'RELAY_BUSY'; sid: string }
  | { _sys: 'DATA'; sid: string; toSid?: string; pkt: CoopPacket };

interface HostGuestLink {
  slot: CoopGuestSlot;
  transport: 'p2p' | 'relay';
  conn: DataConnection | null;
  relaySid: string;
  lastHeardAt: number;
  rttMs: number;
}

const PEER_PREFIX = 'ww-coop-';
const RELAY_TOPIC_PREFIX = 'wwcoop/v33/';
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
  onPacket?: (pkt: CoopPacket, fromSlot?: CoopSlot) => void;
  onGuestLeft?: (slot: CoopGuestSlot, reason: string) => void;
  onPeerDisconnected?: (reason: string) => void;
}

/**
 * Star-Topology 3P Co-op Transport (v3.3 M7):
 * - Host (P1) accepts up to 2 simultaneous Guests (P2 & P3), each independently via
 *   WebRTC P2P DataChannel OR WSS Cloud Relay (EMQX / HiveMQ)!
 * - Single-guest disconnect removes ONLY that guest without dropping the room or remaining player.
 */
export class CoopNetwork {
  public role: CoopRole = 'none';
  public localSlot: CoopSlot = 'p1';
  public status: CoopConnectionStatus = 'idle';
  public transportMode: CoopTransportMode = 'none';
  public roomCode = '';
  public rttMs = 0;
  public errorMessage = '';
  public stageText = '';

  private peer: Peer | null = null;
  // Client-only single link to host
  private clientConn: DataConnection | null = null;
  // Host-only star map: up to 2 guests ('p2' | 'p3')
  private hostGuests = new Map<CoopGuestSlot, HostGuestLink>();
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

  private readonly onPageUnload = () => {
    if (this.isConnected()) {
      try {
        this.send({
          t: 'BYE',
          reason: this.role === 'host' ? '房主关闭页面，房间已解散' : `${this.localSlot.toUpperCase()} 关闭页面离开房间`,
        });
      } catch {
        // ignore unload errors
      }
    }
  };

  public setCallbacks(cb: CoopNetworkCallbacks): void {
    this.callbacks = cb;
  }

  public getConnectedGuestSlots(): CoopGuestSlot[] {
    return Array.from(this.hostGuests.keys());
  }

  public hasRelayGuest(): boolean {
    if (this.role === 'client') return this.transportMode === 'relay';
    for (const g of this.hostGuests.values()) {
      if (g.transport === 'relay') return true;
    }
    return false;
  }

  private pickFreeGuestSlot(): CoopGuestSlot | null {
    if (!this.hostGuests.has('p2')) return 'p2';
    if (!this.hostGuests.has('p3')) return 'p3';
    return null;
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
      if (typeof window !== 'undefined') {
        window.addEventListener('pagehide', this.onPageUnload);
        window.addEventListener('beforeunload', this.onPageUnload);
      }
      this.visibilityBound = true;
    }
  }

  private unbindVisibilityListener(): void {
    if (this.visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', this.onPageUnload);
        window.removeEventListener('beforeunload', this.onPageUnload);
      }
      this.visibilityBound = false;
    }
  }

  public createRoom(preferredCode?: string, retryCount = 0): void {
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'host';
    this.localSlot = 'p1';
    this.transportMode = 'none';
    this.peerReady = false;
    this.relayReady = false;
    this.peerFailed = false;
    this.relayFailed = false;
    this.relaySessionId = '';
    this.hostGuests.clear();
    this.roomCode = preferredCode ? normalizeRoomCode(preferredCode) : generateRoomCode(6);
    if (this.roomCode.length < 4) this.roomCode = generateRoomCode(6);
    this.emitStatus('creating', '', '正在建立 3P 双通道房间（P2P 直连 + 云端中继）…');
    this.bindVisibilityListener();

    this.startHostRelay(this.roomCode);

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const peer = new Peer(peerId, {
      debug: 0,
      config: { iceServers: buildIceServers() },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer || this.manualClosing) return;
      this.peerReady = true;
      if (this.status === 'creating' || this.status === 'waiting') {
        this.emitStatus('waiting', '', this.relayReady ? '双通道就绪（最多支持 3P 同屏 · P2P + 云端中继）' : 'P2P 信令就绪，正在同步云端中继…');
      }
    });

    peer.on('disconnected', () => {
      if (this.peer !== peer || this.manualClosing || peer.destroyed) return;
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
      const slot = this.pickFreeGuestSlot();
      if (!slot) {
        incoming.on('open', () => {
          try {
            incoming.send({ t: 'BYE', reason: '房间已满员（3/3）' } satisfies CoopPacket);
            window.setTimeout(() => incoming.close(), 120);
          } catch {
            // ignore
          }
        });
        return;
      }
      this.bindHostPeerConnection(incoming, slot);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      if (err.type === 'unavailable-id' && retryCount < 4) {
        this.createRoom(generateRoomCode(6), retryCount + 1);
        return;
      }
      this.peerFailed = true;
      if (this.relayReady) {
        if (this.status === 'creating' || this.status === 'waiting') {
          this.emitStatus('waiting', '', '云端中继通道已就绪（支持 2P / 3P 秒连）');
        }
      } else if (this.relayFailed && this.hostGuests.size === 0) {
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
            ? `双通道就绪（3P 星型联机 · P2P + ${label} 云端中继）`
            : `${label} 云端中继就绪（等待 P2 / P3 连入）`;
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
        if (this.hostGuests.size > 0) {
          for (const g of Array.from(this.hostGuests.values())) {
            if (g.transport === 'relay') this.dropHostGuest(g.slot, reason);
          }
        } else if (this.peerFailed && !this.peerReady) {
          this.emitStatus('error', reason);
        }
      },
      onClose: () => {
        if (this.relay !== relay || this.manualClosing) return;
        for (const g of Array.from(this.hostGuests.values())) {
          if (g.transport === 'relay') this.dropHostGuest(g.slot, '云端中继连接已断开');
        }
      },
    });
    this.relay = relay;
    relay.connect(0);
  }

  public joinRoom(rawCode: string, preference: CoopConnectPreference = 'auto'): void {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4) {
      this.emitStatus('error', '请输入有效的 6 位房间码');
      return;
    }
    this.disconnect(true);
    this.manualClosing = false;
    this.role = 'client';
    this.localSlot = 'p2';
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
      this.bindClientPeerConnection(conn);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.peer !== peer || this.manualClosing) return;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        const msg = `联机连接错误: ${err.message || err.type || '未知错误'}`;
        this.handleClientDrop(msg);
      } else if (this.status === 'joining') {
        const reason =
          err.type === 'peer-unavailable'
            ? `P2P 信令未寻址到 #${code}，正在尝试云端中继通道寻房…`
            : 'P2P 信令节点不可达，已自动切换云端中继通道…';
        this.fallbackClientToRelay(code, reason);
      }
    });
  }

  public cancelJoin(): void {
    if (this.role === 'client' && this.status === 'joining') {
      this.disconnect(false);
    }
  }

  public resetHostToWaiting(notice?: string): void {
    if (this.role !== 'host') return;
    this.stopHeartbeat();
    for (const g of this.hostGuests.values()) {
      try {
        g.conn?.close();
      } catch {
        // ignore
      }
    }
    this.hostGuests.clear();
    this.transportMode = 'none';
    this.rttMs = 0;
    this.emitStatus('waiting', notice ?? '', '等待 P2 / P3 连入（3P 双通道监听中）');
  }

  private fallbackClientToRelay(code: string, stageMsg: string): void {
    if (this.manualClosing || this.status === 'connected') return;
    this.clearHandShakeTimers();
    const oldConn = this.clientConn;
    const oldPeer = this.peer;
    this.clientConn = null;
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
          this.handleClientDrop(reason);
        } else {
          this.emitStatus('error', reason);
        }
      },
      onClose: () => {
        if (this.relay !== relay || this.manualClosing) return;
        if (this.status === 'connected' && this.transportMode === 'relay') {
          this.handleClientDrop('云端中继通道已断开');
        }
      },
    });
    this.relay = relay;
    relay.connect(0);

    this.relayJoinTimer = window.setTimeout(() => {
      if (this.relay === relay && !this.manualClosing && this.status === 'joining') {
        this.clearHandShakeTimers();
        relay.close();
        this.relay = null;
        this.emitStatus(
          'error',
          `未能连入房间 #${code}：请确认房主仍停留在「联机大厅」且房间码无误`
        );
      }
    }, RELAY_JOIN_TIMEOUT_MS);
  }

  private findHostRelayGuestBySid(sid: string): HostGuestLink | null {
    for (const g of this.hostGuests.values()) {
      if (g.transport === 'relay' && g.relaySid === sid) return g;
    }
    return null;
  }

  private refreshHostStatusAfterGuestChange(): void {
    const count = this.hostGuests.size;
    if (count === 0) {
      this.transportMode = 'none';
      this.rttMs = 0;
      return;
    }
    this.transportMode = this.hasRelayGuest() ? 'relay' : 'p2p';
    const slotsLabel = Array.from(this.hostGuests.keys()).map((s) => s.toUpperCase()).join(' + ');
    this.emitStatus('connected', '', `已连接 ${slotsLabel}（当前 ${count + 1}/3 人 · ${this.transportMode === 'relay' ? '云端中继' : 'P2P 直连'}）`);
  }

  private handleRelayEnvelope(env: RelayEnvelope): void {
    if (env._sys === 'RELAY_JOIN' && this.role === 'host') {
      const existing = this.findHostRelayGuestBySid(env.sid);
      if (existing) {
        this.relay?.publish({ _sys: 'RELAY_ACK', sid: env.sid, slot: existing.slot } satisfies RelayEnvelope);
        return;
      }
      const slot = this.pickFreeGuestSlot();
      if (!slot) {
        this.relay?.publish({ _sys: 'RELAY_BUSY', sid: env.sid } satisfies RelayEnvelope);
        return;
      }
      this.hostGuests.set(slot, {
        slot,
        transport: 'relay',
        conn: null,
        relaySid: env.sid,
        lastHeardAt: performance.now(),
        rttMs: 38,
      });
      this.relay?.publish({ _sys: 'RELAY_ACK', sid: env.sid, slot } satisfies RelayEnvelope);
      this.rttMs = 38;
      this.refreshHostStatusAfterGuestChange();
      this.startHeartbeat();
      return;
    }

    if (env._sys === 'RELAY_ACK' && this.role === 'client') {
      if (env.sid !== this.relaySessionId || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.localSlot = env.slot ?? 'p2';
      this.transportMode = 'relay';
      this.lastHeardAt = performance.now();
      this.rttMs = 38;
      this.emitStatus('connected', '', `已作为 ${this.localSlot.toUpperCase()} 通过 ${this.relay?.brokerLabel || '云端中继'} 连入 #${this.roomCode}`);
      this.startHeartbeat();
      return;
    }

    if (env._sys === 'RELAY_BUSY' && this.role === 'client') {
      if (env.sid !== this.relaySessionId || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.relay?.close();
      this.relay = null;
      this.emitStatus('error', `房间 #${this.roomCode} 已满员（3/3）`);
      return;
    }

    if (env._sys === 'DATA') {
      if (this.role === 'host') {
        const g = this.findHostRelayGuestBySid(env.sid);
        if (g) {
          g.lastHeardAt = performance.now();
          this.handleIncomingPacket(env.pkt, g.slot);
        }
      } else if (this.role === 'client' && this.transportMode === 'relay') {
        if (!env.toSid || env.toSid === '*' || env.toSid === this.relaySessionId) {
          this.handleIncomingPacket(env.pkt, 'p1');
        }
      }
    }
  }

  private bindHostPeerConnection(conn: DataConnection, slot: CoopGuestSlot): void {
    const entry: HostGuestLink = {
      slot,
      transport: 'p2p',
      conn,
      relaySid: '',
      lastHeardAt: performance.now(),
      rttMs: 14,
    };

    const attachIceMonitor = () => {
      const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
      if (!pc) return;
      pc.oniceconnectionstatechange = () => {
        if (this.hostGuests.get(slot)?.conn !== conn || this.manualClosing) return;
        if (pc.iceConnectionState === 'failed') {
          this.dropHostGuest(slot, `${slot.toUpperCase()} P2P 链路中断`);
        }
      };
    };
    attachIceMonitor();
    window.setTimeout(attachIceMonitor, 120);

    conn.on('open', () => {
      if (this.manualClosing) return;
      if (this.hostGuests.has(slot) && this.hostGuests.get(slot)?.conn !== conn) {
        try {
          conn.close();
        } catch {
          // ignore
        }
        return;
      }
      entry.lastHeardAt = performance.now();
      this.hostGuests.set(slot, entry);
      this.rttMs = 14;
      this.send({ t: 'ASSIGN_SLOT', slot }, slot);
      this.refreshHostStatusAfterGuestChange();
      this.startHeartbeat();
    });

    conn.on('data', (raw: unknown) => {
      if (this.hostGuests.get(slot)?.conn !== conn || !raw || typeof raw !== 'object') return;
      entry.lastHeardAt = performance.now();
      this.handleIncomingPacket(raw as CoopPacket, slot);
    });

    conn.on('close', () => {
      if (this.hostGuests.get(slot)?.conn !== conn || this.manualClosing) return;
      this.dropHostGuest(slot, `${slot.toUpperCase()} 已断开连接`);
    });

    conn.on('error', (err: Error) => {
      if (this.hostGuests.get(slot)?.conn !== conn || this.manualClosing) return;
      if (err?.message && err.message.includes('too big')) return;
      this.dropHostGuest(slot, `${slot.toUpperCase()} 数据通道中断`);
    });
  }

  private bindClientPeerConnection(conn: DataConnection): void {
    this.clientConn = conn;
    this.lastHeardAt = performance.now();

    const attachIceMonitor = () => {
      const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
      if (!pc) return;
      pc.oniceconnectionstatechange = () => {
        if (this.clientConn !== conn || this.manualClosing) return;
        const ice = pc.iceConnectionState;
        if (this.status === 'joining') {
          if (ice === 'checking') {
            this.emitStatus('joining', '', '步骤 1/2：正在进行 WebRTC NAT 穿透打洞…');
          } else if (ice === 'failed') {
            this.fallbackClientToRelay(this.roomCode, 'NAT 打洞失败，已立即切换云端中继通道…');
          }
        } else if (this.status === 'connected' && this.transportMode === 'p2p' && ice === 'failed') {
          this.handleClientDrop('P2P 网络链路中断');
        }
      };
    };
    attachIceMonitor();
    window.setTimeout(attachIceMonitor, 120);

    conn.on('open', () => {
      if (this.clientConn !== conn || this.manualClosing || this.status === 'connected') return;
      this.clearHandShakeTimers();
      this.transportMode = 'p2p';
      this.lastHeardAt = performance.now();
      this.rttMs = 14;
      this.emitStatus('connected', '', '已通过 WebRTC P2P 低延迟直连');
      this.startHeartbeat();
    });

    conn.on('data', (raw: unknown) => {
      if (this.clientConn !== conn || this.transportMode !== 'p2p' || !raw || typeof raw !== 'object') return;
      this.handleIncomingPacket(raw as CoopPacket, 'p1');
    });

    conn.on('close', () => {
      if (this.clientConn !== conn || this.manualClosing) return;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        this.handleClientDrop('房主已断开连接');
      } else if (this.status === 'joining') {
        this.fallbackClientToRelay(this.roomCode, 'P2P 通道被关闭，正在改用云端中继连接…');
      }
    });

    conn.on('error', (err: Error) => {
      if (this.clientConn !== conn || this.manualClosing) return;
      if (err?.message && err.message.includes('too big')) return;
      if (this.status === 'connected' && this.transportMode === 'p2p') {
        this.handleClientDrop(`数据通道中断: ${err.message || '连接异常'}`);
      } else if (this.status === 'joining') {
        this.fallbackClientToRelay(this.roomCode, 'P2P 握手异常，正在改用云端中继连接…');
      }
    });
  }

  private handleIncomingPacket(pkt: CoopPacket, fromSlot: CoopSlot): void {
    this.lastHeardAt = performance.now();
    if (pkt.t === 'ASSIGN_SLOT' && this.role === 'client') {
      this.localSlot = pkt.slot;
      this.emitStatus('connected', '', `已作为 ${pkt.slot.toUpperCase()} 连入房间 #${this.roomCode}`);
      this.callbacks.onPacket?.(pkt, fromSlot);
      return;
    }
    if (pkt.t === 'PING') {
      this.send({ t: 'PONG', ts: pkt.ts }, this.role === 'host' ? (fromSlot as CoopGuestSlot) : undefined);
      return;
    }
    if (pkt.t === 'PONG') {
      const measured = Math.max(1, Math.round(performance.now() - pkt.ts));
      if (this.role === 'host' && (fromSlot === 'p2' || fromSlot === 'p3')) {
        const g = this.hostGuests.get(fromSlot);
        if (g) {
          g.rttMs = g.rttMs > 0 ? Math.round(g.rttMs * 0.6 + measured * 0.4) : measured;
          this.send({ t: 'RTT_SYNC', rttMs: g.rttMs }, fromSlot);
        }
        let maxRtt = 0;
        for (const item of this.hostGuests.values()) maxRtt = Math.max(maxRtt, item.rttMs);
        this.rttMs = maxRtt || measured;
        this.callbacks.onRttUpdate?.(this.rttMs);
      } else {
        this.rttMs = this.rttMs > 0 ? Math.round(this.rttMs * 0.6 + measured * 0.4) : measured;
        this.callbacks.onRttUpdate?.(this.rttMs);
      }
      return;
    }
    if (pkt.t === 'RTT_SYNC') {
      this.rttMs = pkt.rttMs;
      this.callbacks.onRttUpdate?.(this.rttMs);
      return;
    }
    if (pkt.t === 'BYE') {
      if (this.role === 'host' && (fromSlot === 'p2' || fromSlot === 'p3')) {
        this.dropHostGuest(fromSlot, pkt.reason || `${fromSlot.toUpperCase()} 已离开房间`);
      } else {
        this.handleClientDrop(pkt.reason || '房主已离开房间');
      }
      return;
    }
    this.callbacks.onPacket?.(pkt, fromSlot);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    if (this.role === 'host') {
      this.send({ t: 'PING', ts: performance.now() });
    }
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.isConnected()) return;
      const now = performance.now();
      if (this.role === 'host') {
        for (const g of Array.from(this.hostGuests.values())) {
          if (now - g.lastHeardAt > HEARTBEAT_TIMEOUT_MS) {
            this.dropHostGuest(g.slot, `${g.slot.toUpperCase()} 连接超时（12秒无响应）`);
          }
        }
        if (this.hostGuests.size > 0) {
          this.send({ t: 'PING', ts: now });
        }
      } else {
        if (now - this.lastHeardAt > HEARTBEAT_TIMEOUT_MS) {
          this.handleClientDrop('连接超时（超过 12 秒未收到房主响应）');
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /** Host drops ONE guest gracefully: if another guest remains, match continues smoothly! */
  private dropHostGuest(slot: CoopGuestSlot, reason: string): void {
    const g = this.hostGuests.get(slot);
    if (!g) return;
    this.hostGuests.delete(slot);
    try {
      g.conn?.close();
    } catch {
      // ignore
    }
    this.callbacks.onGuestLeft?.(slot, reason);
    if (this.hostGuests.size > 0) {
      // Notify remaining guest & keep room/match alive!
      this.send({ t: 'GUEST_LEFT', slot, reason });
      this.refreshHostStatusAfterGuestChange();
      return;
    }
    // No guests remaining
    this.stopHeartbeat();
    this.transportMode = 'none';
    this.rttMs = 0;
    this.emitStatus('disconnected', reason);
    this.callbacks.onPeerDisconnected?.(reason);
  }

  private handleClientDrop(reason: string): void {
    if (this.manualClosing || this.status === 'disconnected') return;
    this.clearHandShakeTimers();
    this.stopHeartbeat();
    try {
      this.clientConn?.close();
    } catch {
      // ignore
    }
    this.clientConn = null;
    if (this.transportMode === 'relay') {
      this.relay?.close();
      this.relay = null;
    }
    this.transportMode = 'none';
    this.emitStatus('disconnected', reason);
    this.callbacks.onPeerDisconnected?.(reason);
  }

  private trimSnapForCap(pkt: CoopPacket, cap: number): void {
    if (pkt.t !== 'SNAP') return;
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

  public send(pkt: CoopPacket, targetSlot?: CoopGuestSlot): boolean {
    if (!this.isConnected()) return false;
    try {
      if (this.role === 'host') {
        const cap = this.hasRelayGuest() ? 9800 : 12600;
        this.trimSnapForCap(pkt, cap);
        let sentAny = false;
        let needRelayBroadcast = false;
        for (const g of this.hostGuests.values()) {
          if (targetSlot && g.slot !== targetSlot) continue;
          if (g.transport === 'p2p' && g.conn && g.conn.open) {
            g.conn.send(pkt);
            sentAny = true;
          } else if (g.transport === 'relay' && this.relay && this.relay.ready) {
            if (targetSlot) {
              this.relay.publish({ _sys: 'DATA', sid: 'host', toSid: g.relaySid, pkt } satisfies RelayEnvelope);
              sentAny = true;
            } else {
              needRelayBroadcast = true;
            }
          }
        }
        if (needRelayBroadcast && this.relay && this.relay.ready) {
          this.relay.publish({ _sys: 'DATA', sid: 'host', toSid: '*', pkt } satisfies RelayEnvelope);
          sentAny = true;
        }
        return sentAny;
      }

      // Client sends to Host
      if (this.transportMode === 'p2p' && this.clientConn && this.clientConn.open) {
        this.clientConn.send(pkt);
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
    if (this.role === 'host') {
      return this.hostGuests.size > 0;
    }
    if (this.status !== 'connected') return false;
    if (this.transportMode === 'p2p') return Boolean(this.clientConn && this.clientConn.open);
    if (this.transportMode === 'relay') return Boolean(this.relay && this.relay.ready);
    return false;
  }

  public disconnect(silent = false): void {
    this.manualClosing = true;
    this.clearHandShakeTimers();
    this.stopHeartbeat();
    this.unbindVisibilityListener();

    if (this.isConnected()) {
      try {
        this.send({ t: 'BYE', reason: this.role === 'host' ? '房主已解散房间' : `${this.localSlot.toUpperCase()} 主动离开房间` });
      } catch {
        // ignore
      }
    }
    for (const g of this.hostGuests.values()) {
      try {
        g.conn?.close();
      } catch {
        // ignore
      }
    }
    this.hostGuests.clear();
    try {
      this.clientConn?.close();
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
    this.clientConn = null;
    this.peer = null;
    this.relay = null;
    this.relaySessionId = '';
    this.peerReady = false;
    this.relayReady = false;
    this.peerFailed = false;
    this.relayFailed = false;
    this.role = 'none';
    this.localSlot = 'p1';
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
