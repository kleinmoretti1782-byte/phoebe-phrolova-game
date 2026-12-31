import {
  mapBossEchoToActionId,
  type ActionSpriteManager,
  type HeroActionPose,
} from '../engine/ActionSpriteManager';
import type { AudioBeatEngine } from '../engine/AudioBeatEngine';
import type { CameraDirector } from '../engine/CameraDirector';
import { INPUT_BIT } from '../engine/InputManager';
import type { ParticleSystem } from '../engine/ParticleSystem';
import { SpriteAnimator, type SpriteAnimState } from '../engine/SpriteAnimator';
import type { VFXEngine } from '../engine/VFXEngine';
import { ECHO_DEFS, rollEchoInstance } from '../game/EchoSystem';
import type {
  CharacterEntity,
  EchoEnemyEntity,
  FloatingEchoDrop,
  GrappleState,
  GroundZone,
  HecatePhantomEntity,
  LaserBeam,
  LilyNode,
  MirrorRingEntity,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
} from '../game/Entities';
import { WORLD_H, WORLD_W, type CharacterId, type EchoId, type EmoteIndex, type PhoebeStance, type PhrolovaNoteType, type SkinId, type UpgradeMetaphorId, type WeaponId } from '../game/types';
import { SeededRNG } from '../engine/SeededRNG';
import type {
  ClientInputPacket,
  CoopNetwork,
  CoopPlayerProfile,
  CoopVfxEvent,
  CoopWorldSnapshot,
} from './CoopNetwork';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export interface CoopCombatantState {
  slot: 'p1' | 'p2';
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  weaponRefine: number;
  mainEchoId: EchoId;
  entity: CharacterEntity;
  hp: number;
  maxHp: number;
  pose: HeroActionPose;
  poseTimer: number;
  facingLeft: boolean;
  weaponSwing: number;
  aimAngle: number;
  anim: SpriteAnimator;
  lastAnim: SpriteAnimState;
  // Phoebe circuit
  stance: PhoebeStance;
  prayer: number;
  fervor: number;
  mirrorCombo: number;
  shieldTimer: number;
  shieldCd: number;
  gliding: boolean;
  stamina: number;
  // Phrolova circuit
  notes: PhrolovaNoteType[];
  aftersound: number;
  reincarnation: boolean;
  tuned: boolean;
  waltzCd: number;
  requiemUsed: boolean;
  // Shared cooldowns
  attackCd: number;
  combo: number;
  skillCd: number;
  libCd: number;
  echoCd: number;
  echoMaxCd: number;
  grappleState: GrappleState | null;
  grappleCd: number;
  dodgeCounterTimer: number;
  damageDealt: number;
  // v3.2 Milestone 4: Downed 15s Rescue, Dual Charge, Per-Player Metaphors & DPS Stats
  dualCharge: number;
  downedTimer: number; // >0 => downed (15s countdown), 0 => alive
  rescueProgress: number; // 0..1 (2.5s hold F by teammate!)
  downedEmoteTick: number;
  metaphors: Map<UpgradeMetaphorId, number>;
  parries: number;
  perfectDodges: number;
  rescues: number;
  dpsLog: Array<{ t: number; dmg: number }>;
  dps3s: number;
  peakDps: number;
}

const EDGE_ACTION_MASK =
  INPUT_BIT.HEAVY |
  INPUT_BIT.SKILL_TAP |
  INPUT_BIT.SKILL_HOLD |
  INPUT_BIT.TACTICAL |
  INPUT_BIT.LIBERATION |
  INPUT_BIT.ECHO |
  INPUT_BIT.DODGE |
  INPUT_BIT.GRAPPLE |
  INPUT_BIT.PARRY |
  INPUT_BIT.ABSORB |
  INPUT_BIT.DUAL_ULT;

export function createCoopCombatant(profile: CoopPlayerProfile, x: number, y: number, maxHp = 160): CoopCombatantState {
  return {
    slot: profile.slot,
    char: profile.char,
    skinId: profile.skinId,
    weaponId: profile.weaponId,
    weaponRefine: profile.weaponRefine,
    mainEchoId: profile.mainEchoId,
    entity: {
      id: profile.char,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 22,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0,
      hitFlash: 0,
      afterimages: [],
    },
    hp: maxHp,
    maxHp,
    pose: 'idle',
    poseTimer: 0,
    facingLeft: profile.slot === 'p2',
    weaponSwing: 0,
    aimAngle: profile.slot === 'p2' ? Math.PI : 0,
    anim: new SpriteAnimator(profile.char === 'phoebe'),
    lastAnim: { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 },
    stance: 'absolution',
    prayer: 100,
    fervor: 120,
    mirrorCombo: 0,
    shieldTimer: 0,
    shieldCd: 0,
    gliding: false,
    stamina: 100,
    notes: [],
    aftersound: 0,
    reincarnation: false,
    tuned: false,
    waltzCd: 0,
    requiemUsed: false,
    attackCd: 0,
    combo: 0,
    skillCd: 0,
    libCd: 0,
    echoCd: 0,
    echoMaxCd: ECHO_DEFS[profile.mainEchoId]?.cooldown ?? 10,
    grappleState: null,
    grappleCd: 0,
    dodgeCounterTimer: 0,
    damageDealt: 0,
    dualCharge: 0,
    downedTimer: 0,
    rescueProgress: 0,
    downedEmoteTick: 0,
    metaphors: new Map((profile.metamorphIds ?? []).map((id) => [id, 1])),
    parries: 0,
    perfectDodges: 0,
    rescues: 0,
    dpsLog: [],
    dps3s: 0,
    peakDps: 0,
  };
}

/**
 * 25Hz Host-Authoritative World Sync + 30Hz Client Input + 60fps Smooth Interpolation.
 * Zero particle coordinates are ever sent over the wire — all VFX replay locally via
 * compact `CoopVfxEvent` packets with `teammateVfxOpacity` scaling.
 */
export class CoopSyncManager {
  private snapSeq = 0;
  private inputSeq = 0;
  private hostBroadcastTimer = 0;
  private clientInputTimer = 0;

  // Host-side latched P2 input from guest
  public latestP2Input: ClientInputPacket = {
    seq: 0,
    moveX: 0,
    moveY: 0,
    aimAngle: 0,
    aimWorldX: WORLD_W / 2,
    aimWorldY: WORLD_H / 2,
    bits: 0,
    emote: null,
  };
  private latchedP2EdgeBits = 0;
  private latchedP2Emote: EmoteIndex | null = null;

  // Client-side latest snapshot & smooth 60fps interpolated entities
  public latestSnap: CoopWorldSnapshot | null = null;
  public clientEnemies = new Map<number, EchoEnemyEntity>();
  public clientProjs = new Map<number, ProjectileEntity>();
  public clientRings: MirrorRingEntity[] = [];
  public clientLilies: LilyNode[] = [];
  public clientZones: GroundZone[] = [];
  public clientDrops: FloatingEchoDrop[] = [];
  public clientPickups: PickupEntity[] = [];
  public clientHecate: HecatePhantomEntity | null = null;
  public clientLasers: LaserBeam[] = [];
  private dummyRng = new SeededRNG('COOPCLIENT');

  public reset(): void {
    this.snapSeq = 0;
    this.inputSeq = 0;
    this.hostBroadcastTimer = 0;
    this.clientInputTimer = 0;
    this.latchedP2EdgeBits = 0;
    this.latchedP2Emote = null;
    this.latestP2Input = {
      seq: 0,
      moveX: 0,
      moveY: 0,
      aimAngle: 0,
      aimWorldX: WORLD_W / 2,
      aimWorldY: WORLD_H / 2,
      bits: 0,
      emote: null,
    };
    this.latestSnap = null;
    this.clientEnemies.clear();
    this.clientProjs.clear();
    this.clientRings = [];
    this.clientLilies = [];
    this.clientZones = [];
    this.clientDrops = [];
    this.clientPickups = [];
    this.clientHecate = null;
    this.clientLasers = [];
  }

  /** Host receives guest input packet and latches rising-edge action bits so none drop. */
  public receiveClientInput(pkt: ClientInputPacket): void {
    this.latchedP2EdgeBits |= pkt.bits & EDGE_ACTION_MASK;
    if (pkt.emote !== null) this.latchedP2Emote = pkt.emote;
    this.latestP2Input = pkt;
  }

  /** Host consumes P2 input once per 60Hz simulation step. */
  public consumeHostP2Input(): {
    moveX: number;
    moveY: number;
    aimAngle: number;
    aimWorldX: number;
    aimWorldY: number;
    continuousBits: number;
    edgeBits: number;
    emote: EmoteIndex | null;
  } {
    const edge = this.latchedP2EdgeBits;
    const emote = this.latchedP2Emote;
    this.latchedP2EdgeBits = 0;
    this.latchedP2Emote = null;
    return {
      moveX: this.latestP2Input.moveX,
      moveY: this.latestP2Input.moveY,
      aimAngle: this.latestP2Input.aimAngle,
      aimWorldX: this.latestP2Input.aimWorldX,
      aimWorldY: this.latestP2Input.aimWorldY,
      continuousBits: this.latestP2Input.bits & (INPUT_BIT.ATTACK | INPUT_BIT.GLIDE | INPUT_BIT.RESCUE_HOLD),
      edgeBits: edge,
      emote,
    };
  }

  /** Guest sends input at 30Hz, or immediately whenever a skill/dodge/parry bit fires! */
  public tickClientSendInput(
    dt: number,
    net: CoopNetwork,
    moveX: number,
    moveY: number,
    aimAngle: number,
    aimWorldX: number,
    aimWorldY: number,
    bits: number,
    emote: EmoteIndex | null
  ): void {
    this.clientInputTimer += dt;
    const hasEdge = (bits & EDGE_ACTION_MASK) !== 0 || emote !== null;
    const minInterval = net.transportMode === 'relay' ? 1 / 20 : 1 / 30;
    if (!hasEdge && this.clientInputTimer < minInterval) return;
    this.clientInputTimer = 0;
    this.inputSeq++;
    net.send({
      t: 'INPUT',
      data: {
        seq: this.inputSeq,
        moveX,
        moveY,
        aimAngle: Math.round(aimAngle * 1000) / 1000,
        aimWorldX: Math.round(aimWorldX),
        aimWorldY: Math.round(aimWorldY),
        bits,
        emote,
      },
    });
  }

  /** Host broadcasts compact world snapshot at 25Hz (P2P) or 16Hz (Cloud Relay). */
  public shouldBroadcastSnapshot(dt: number, isRelay = false): boolean {
    this.hostBroadcastTimer += dt;
    const interval = isRelay ? 0.062 : 0.04;
    if (this.hostBroadcastTimer >= interval) {
      this.hostBroadcastTimer = 0;
      this.snapSeq++;
      return true;
    }
    return false;
  }

  public getNextSnapSeq(): number {
    return this.snapSeq;
  }

  /** Client ingests 25Hz authoritative snapshot and updates target buffers. */
  public receiveWorldSnapshot(
    snap: CoopWorldSnapshot,
    p1State: CoopCombatantState,
    p2State: CoopCombatantState,
    actionSprites: ActionSpriteManager
  ): void {
    if (this.latestSnap && snap.seq < this.latestSnap.seq) return;
    this.latestSnap = snap;

    // Preload remote skins & active bosses lazily (zero-flashback!)
    void actionSprites.preloadSkin(snap.p1.skinId);
    void actionSprites.preloadSkin(snap.p2.skinId);

    // Sync P1 (remote Host) non-positional combat metadata immediately; position lerps in 60fps!
    p1State.char = snap.p1.char;
    p1State.skinId = snap.p1.skinId;
    p1State.weaponId = snap.p1.weaponId;
    p1State.hp = snap.p1.hp;
    p1State.maxHp = snap.p1.maxHp;
    p1State.pose = snap.p1.pose;
    p1State.facingLeft = snap.p1.facingLeft;
    p1State.weaponSwing = snap.p1.weaponSwing;
    p1State.aimAngle = snap.p1.aimAngle;
    p1State.stance = snap.p1.stance;
    p1State.prayer = snap.p1.prayer;
    p1State.fervor = snap.p1.fervor;
    p1State.notes = snap.p1.notes;
    p1State.aftersound = snap.p1.aftersound;
    p1State.reincarnation = snap.p1.reincarnation;
    p1State.tuned = snap.p1.tuned;
    p1State.gliding = snap.p1.gliding;
    p1State.stamina = snap.p1.stamina;
    p1State.shieldTimer = snap.p1.shieldActive ? 1 : 0;
    p1State.entity.invulnTimer = snap.p1.invuln;
    p1State.dualCharge = snap.p1.dualCharge;
    p1State.downedTimer = snap.p1.downedSec;
    p1State.rescueProgress = snap.p1.rescueProg;
    p1State.parries = snap.p1.parries;
    p1State.perfectDodges = snap.p1.dodges;
    p1State.rescues = snap.p1.rescues;
    p1State.damageDealt = snap.p1.dmg;
    p1State.dps3s = snap.p1.dps3s;
    p1State.peakDps = snap.p1.peakDps;
    if (Math.hypot(snap.p1.x - p1State.entity.x, snap.p1.y - p1State.entity.y) > 280) {
      p1State.entity.x = snap.p1.x;
      p1State.entity.y = snap.p1.y;
    }

    // Reconcile P2 (local Guest): sync cooldowns/circuit from Host, gentle positional correction!
    p2State.char = snap.p2.char;
    p2State.skinId = snap.p2.skinId;
    p2State.weaponId = snap.p2.weaponId;
    p2State.hp = snap.p2.hp;
    p2State.maxHp = snap.p2.maxHp;
    p2State.pose = snap.p2.pose;
    p2State.weaponSwing = Math.max(p2State.weaponSwing, snap.p2.weaponSwing);
    p2State.stance = snap.p2.stance;
    p2State.prayer = snap.p2.prayer;
    p2State.fervor = snap.p2.fervor;
    p2State.mirrorCombo = snap.p2.mirrorCombo;
    p2State.notes = snap.p2.notes;
    p2State.aftersound = snap.p2.aftersound;
    p2State.reincarnation = snap.p2.reincarnation;
    p2State.tuned = snap.p2.tuned;
    p2State.requiemUsed = !snap.p2.requiemReady;
    p2State.gliding = snap.p2.gliding;
    p2State.stamina = snap.p2.stamina;
    p2State.shieldTimer = snap.p2.shieldActive ? 1 : 0;
    p2State.entity.invulnTimer = snap.p2.invuln;
    p2State.skillCd = snap.p2.skillCd;
    p2State.libCd = snap.p2.libCd;
    if (p2State.char === 'phoebe') p2State.shieldCd = snap.p2.tacticalCd;
    else p2State.waltzCd = snap.p2.tacticalCd;
    p2State.echoCd = snap.p2.echoCd;
    p2State.echoMaxCd = snap.p2.echoMaxCd;
    p2State.mainEchoId = snap.p2.mainEchoId;
    p2State.entity.dodgeCooldown = snap.p2.dodgeCd;
    p2State.grappleCd = snap.p2.grappleCd;
    p2State.dualCharge = snap.p2.dualCharge;
    p2State.downedTimer = snap.p2.downedSec;
    p2State.rescueProgress = snap.p2.rescueProg;
    p2State.parries = snap.p2.parries;
    p2State.perfectDodges = snap.p2.dodges;
    p2State.rescues = snap.p2.rescues;
    p2State.damageDealt = snap.p2.dmg;
    p2State.dps3s = snap.p2.dps3s;
    p2State.peakDps = snap.p2.peakDps;

    const p2Err = Math.hypot(snap.p2.x - p2State.entity.x, snap.p2.y - p2State.entity.y);
    if (p2Err > 210) {
      // Instant snap on grapple / mirror blink!
      p2State.entity.x = snap.p2.x;
      p2State.entity.y = snap.p2.y;
    } else if (p2Err > 4) {
      p2State.entity.x += (snap.p2.x - p2State.entity.x) * 0.25;
      p2State.entity.y += (snap.p2.y - p2State.entity.y) * 0.25;
    }

    // Reconcile enemies map (keep existing entries so x/y interpolate smoothly at 60fps!)
    const seenIds = new Set<number>();
    for (const es of snap.enemies) {
      seenIds.add(es.id);
      if (es.isBoss) {
        const bAct = mapBossEchoToActionId(es.echoId);
        if (bAct) void actionSprites.preloadBoss(bAct);
      }
      const cur = this.clientEnemies.get(es.id);
      if (!cur) {
        this.clientEnemies.set(es.id, {
          id: es.id,
          echoId: es.echoId,
          x: es.x,
          y: es.y,
          vx: es.vx,
          vy: es.vy,
          radius: es.r,
          hp: es.hp,
          maxHp: es.maxHp,
          vibration: es.vib,
          maxVibration: es.maxVib,
          staggerTimer: es.stagger,
          speed: 0,
          damage: 0,
          xpValue: 0,
          isBoss: es.isBoss,
          isElite: es.isElite,
          isShiny: es.isShiny,
          isRed120: es.isRed120,
          shinyLifeSec: es.shinyLife,
          prismElement: es.prismEl,
          mimicDisguised: es.mimic,
          tortoiseFlipped: es.flipped,
          frazzleStacks: es.frazzle,
          frazzleTickCd: 0,
          hitFlash: 0,
          freezeTimer: es.freeze,
          slowTimer: 0,
          vulnTimer: 0,
          aiState: es.aiState,
          aiTimer: 0,
          attackCd: 1,
          comboStep: 0,
          parryWindowTimer: es.parryT,
          parryWindowMax: es.parryMax,
          parryableNow: es.parryT > 0,
          chargeDirX: 0,
          chargeDirY: 0,
          laserAngle: es.laserAng,
          laserActive: es.laser,
          phase: es.phase,
          wobblePhase: (es.id % 17) * 0.37,
        });
      } else {
        if (es.hp < cur.hp) cur.hitFlash = 0.1;
        cur.hp = es.hp;
        cur.maxHp = es.maxHp;
        cur.vx = es.vx;
        cur.vy = es.vy;
        cur.vibration = es.vib;
        cur.maxVibration = es.maxVib;
        cur.staggerTimer = es.stagger;
        cur.shinyLifeSec = es.shinyLife;
        cur.mimicDisguised = es.mimic;
        cur.tortoiseFlipped = es.flipped;
        cur.frazzleStacks = es.frazzle;
        cur.freezeTimer = es.freeze;
        cur.parryWindowTimer = es.parryT;
        cur.parryWindowMax = es.parryMax;
        cur.laserActive = es.laser;
        cur.laserAngle = es.laserAng;
        cur.phase = es.phase;
        cur.aiState = es.aiState;
      }
    }
    for (const id of Array.from(this.clientEnemies.keys())) {
      if (!seenIds.has(id)) this.clientEnemies.delete(id);
    }

    // Reconcile projectiles
    const seenProj = new Set<number>();
    for (const ps of snap.projs) {
      seenProj.add(ps.id);
      const curP = this.clientProjs.get(ps.id);
      const mappedOwner = ps.actor === 'enemy' ? 'enemy' : ps.actor === 'p1' ? snap.p1.char : snap.p2.char;
      if (!curP) {
        this.clientProjs.set(ps.id, {
          id: ps.id,
          owner: mappedOwner,
          kind: ps.kind,
          element: 'none',
          x: ps.x,
          y: ps.y,
          vx: ps.vx,
          vy: ps.vy,
          radius: ps.r,
          damage: 0,
          vibDamage: 0,
          critChance: 0,
          pierce: 0,
          bouncesLeft: 0,
          life: 1,
          maxLife: 1,
          rot: ps.rot,
          rotSpeed: 0,
          color: ps.color,
          hitIds: new Set(),
          parryable: ps.parryable,
          coopActor: ps.actor,
        } as ProjectileEntity & { coopActor?: 'p1' | 'p2' | 'enemy' });
      } else {
        curP.x += (ps.x - curP.x) * 0.55;
        curP.y += (ps.y - curP.y) * 0.55;
        curP.vx = ps.vx;
        curP.vy = ps.vy;
        curP.rot = ps.rot;
        curP.color = ps.color;
        curP.parryable = ps.parryable;
      }
    }
    for (const id of Array.from(this.clientProjs.keys())) {
      if (!seenProj.has(id)) this.clientProjs.delete(id);
    }

    this.clientRings = snap.rings.map((r) => ({
      id: r.id,
      x: r.x,
      y: r.y,
      radius: r.r,
      life: 10,
      maxLife: 22,
      freezeDone: true,
      pulseCd: 1,
    }));
    this.clientLilies = snap.lilies.map((l) => ({ x: l.x, y: l.y, life: 5, maxLife: 7, tickCd: 1 }));
    this.clientZones = snap.zones.map((z) => ({
      id: z.id,
      kind: z.kind,
      x: z.x,
      y: z.y,
      radius: z.r,
      life: z.life,
      maxLife: z.maxLife,
      damage: 0,
      tickCd: 1,
      owner: z.owner,
    }));
    this.clientDrops = snap.drops.map((d) => ({
      id: d.id,
      echo: {
        ...rollEchoInstance(d.echoId, this.dummyRng, { shiny: d.shiny, forceGold: d.rarity === 'gold' }),
        cost: d.cost,
        rarity: d.rarity,
      },
      x: d.x,
      y: d.y,
      bobPhase: (d.id % 11) * 0.5,
      life: 20,
      pickedByP1: d.p1 === 1,
      pickedByP2: d.p2 === 1,
    }));
    this.clientPickups = snap.pickups.map((pk) => ({
      id: pk.id,
      kind: pk.kind,
      x: pk.x,
      y: pk.y,
      vx: 0,
      vy: 0,
      value: 1,
      bobPhase: (pk.id % 9) * 0.6,
      magnetized: false,
      life: 10,
      pickedByP1: pk.p1 === 1,
      pickedByP2: pk.p2 === 1,
    }));
    this.clientHecate = snap.hecate
      ? {
          x: snap.hecate.x,
          y: snap.hecate.y,
          life: snap.hecate.life,
          maxLife: 20,
          notes: ['string', 'vocal'],
          noteIndex: 0,
          actCd: 1,
          slashAnim: snap.hecate.slashAnim,
          slashAngle: snap.hecate.slashAng,
        }
      : null;
    this.clientLasers = snap.lasers.map((l) => ({
      x1: l.x1,
      y1: l.y1,
      x2: l.x2,
      y2: l.y2,
      color: l.color,
      width: l.w,
      life: l.life,
      maxLife: l.maxLife,
      owner: l.owner,
    }));
  }

  /** 60fps Client smooth interpolation + local P2 movement prediction. */
  public stepClientInterpolation(
    dt: number,
    p1State: CoopCombatantState,
    p2State: CoopCombatantState,
    localMoveX: number,
    localMoveY: number,
    localAimAngle: number,
    beatPhase: number
  ): void {
    const snap = this.latestSnap;
    const halfW = snap?.arenaHalfW ?? 1290;
    const halfH = snap?.arenaHalfH ?? 1290;

    // 1. Local P2 instant 60fps prediction (crawl slowly at 28% speed when downed!)
    const spd = 278 * (p2State.downedTimer > 0 ? 0.28 : p2State.gliding ? 1.55 : 1);
    p2State.entity.vx += (localMoveX * spd - p2State.entity.vx) * Math.min(1, dt * 14);
    p2State.entity.vy += (localMoveY * spd - p2State.entity.vy) * Math.min(1, dt * 14);
    p2State.entity.x = clamp(p2State.entity.x + p2State.entity.vx * dt, WORLD_W / 2 - halfW, WORLD_W / 2 + halfW);
    p2State.entity.y = clamp(p2State.entity.y + p2State.entity.vy * dt, WORLD_H / 2 - halfH, WORLD_H / 2 + halfH);
    p2State.aimAngle = localAimAngle;
    if (Math.abs(p2State.entity.vx) > 18) p2State.facingLeft = p2State.entity.vx < 0;
    else p2State.facingLeft = Math.cos(localAimAngle) < 0;
    if (p2State.weaponSwing > 0) p2State.weaponSwing = Math.max(0, p2State.weaponSwing - dt * 3.8);

    // 2. Smooth 60fps lerp of remote P1 toward latest snapshot target
    if (snap) {
      const k = Math.min(1, dt * 16);
      p1State.entity.x += (snap.p1.x - p1State.entity.x) * k + snap.p1.vx * dt * 0.2;
      p1State.entity.y += (snap.p1.y - p1State.entity.y) * k + snap.p1.vy * dt * 0.2;
      p1State.entity.vx = snap.p1.vx;
      p1State.entity.vy = snap.p1.vy;

      // 3. Smooth 60fps lerp of all enemies toward snapshot targets
      const ek = Math.min(1, dt * 15);
      for (const es of snap.enemies) {
        const cur = this.clientEnemies.get(es.id);
        if (!cur) continue;
        if (Math.hypot(es.x - cur.x, es.y - cur.y) > 320) {
          cur.x = es.x;
          cur.y = es.y;
        } else {
          cur.x += (es.x - cur.x) * ek + es.vx * dt * 0.2;
          cur.y += (es.y - cur.y) * ek + es.vy * dt * 0.2;
        }
        if (cur.hitFlash > 0) cur.hitFlash = Math.max(0, cur.hitFlash - dt);
        if (cur.parryWindowTimer > 0) cur.parryWindowTimer = Math.max(0, cur.parryWindowTimer - dt);
      }
    }

    // 4. Advance projectiles smoothly at 60fps between 25Hz snapshots
    for (const p of this.clientProjs.values()) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    p1State.lastAnim = p1State.anim.update(dt, p1State.entity.vx, p1State.entity.vy, beatPhase);
    p2State.lastAnim = p2State.anim.update(dt, p2State.entity.vx, p2State.entity.vy, beatPhase);
  }

  /** Replay lightweight VFX event locally (used on Client; respects teammateVfxOpacity!). */
  public replayVfxEvent(
    ev: CoopVfxEvent,
    isTeammate: boolean,
    teammateOpacity: number,
    vfx: VFXEngine,
    particles: ParticleSystem,
    camera: CameraDirector,
    audio: AudioBeatEngine,
    shockwaves: ShockwaveRing[],
    screenShakeEnabled: boolean,
    showDamageNumbers: boolean,
    onEmote?: (slot: 'p1' | 'p2', idx: EmoteIndex) => void,
    onJudgment?: (text: string, color: string) => void
  ): void {
    const scale = isTeammate ? clamp(teammateOpacity, 0.2, 1) : 1;
    switch (ev.kind) {
      case 'slash_ribbon':
        vfx.addSlashRibbon(
          ev.x,
          ev.y,
          ev.angle ?? 0,
          ev.arcSpan ?? 1.4,
          (ev.radius ?? 95) * (0.85 + 0.15 * scale),
          ev.color ?? '#19000d',
          ev.color2 ?? '#ff2a55',
          (ev.width ?? 22) * scale,
          0.32
        );
        break;
      case 'spider_lily':
        vfx.spawnSpiderLily(ev.x, ev.y, (ev.radius ?? 210) * (0.8 + 0.2 * scale), 0.95, '#2b0012', ev.color ?? '#ff2a55');
        break;
      case 'sword_rain':
        vfx.spawnSwordRain(ev.x, ev.y);
        if (!isTeammate && screenShakeEnabled) camera.addShake(11);
        audio.playStaggerBreak();
        break;
      case 'requiem_cross':
        vfx.spawnRequiemCross(ev.x, ev.y);
        if (!isTeammate && screenShakeEnabled) {
          camera.triggerImpactFrame('gold_crimson', 2);
          camera.addShake(15);
        }
        audio.playLiberation();
        break;
      case 'stained_barrage':
        vfx.spawnStainedGlassBarrage(ev.x, ev.y, isTeammate ? 8 : 14);
        audio.playLiberation();
        break;
      case 'spiral_finale':
        vfx.spawnSpiralFinale(ev.x, ev.y);
        audio.playHecateSlash();
        break;
      case 'echo_proj':
        if (ev.echoId) vfx.spawnEchoProjection(ev.echoId, ev.x, ev.y, ev.color ?? '#fde047');
        break;
      case 'parry_impact':
        audio.playReverseCounter();
        if (!isTeammate) {
          camera.freeze(0.042);
          if (screenShakeEnabled) camera.addShake(14);
          camera.triggerImpactFrame('bw', 2);
          camera.addScreenRipple(0.5, 0.5, 420, '#fde047', 0.4, 9);
        }
        particles.burst(ev.x, ev.y, Math.round(18 * scale), { colors: ['#fde047', '#ffffff', '#fb923c'], shape: 'spark', speedMax: 340 });
        break;
      case 'stagger_break':
        audio.playStaggerBreak();
        if (screenShakeEnabled) camera.addShake(12);
        camera.triggerImpactFrame('gold_crimson', 2);
        break;
      case 'cutin_single':
        if (!isTeammate && ev.char) {
          vfx.triggerCutIn(ev.char, ev.text ?? '共鸣解放', ev.subtext ?? 'RESONANCE LIBERATION', 1, 0.46, ev.skinId);
        }
        break;
      case 'cutin_dual':
        if (ev.skinId && ev.skinId2) {
          vfx.triggerDualCutIn(ev.skinId, ev.skinId2, Boolean(ev.overload), 0.8);
          if (screenShakeEnabled) camera.addShake(18);
          audio.playLiberation();
        }
        break;
      case 'shockwave':
        shockwaves.push({
          x: ev.x,
          y: ev.y,
          radius: 18,
          maxRadius: ev.radius ?? 220,
          life: 0.4,
          maxLife: 0.4,
          color: ev.color ?? '#fde047',
          lineWidth: Math.max(4, Math.round((ev.width ?? 10) * scale)),
        });
        break;
      case 'decal':
        vfx.addGroundDecal(ev.decalKind ?? 'glass_crack', ev.x, ev.y, ev.radius ?? 110, ev.color ?? '#fde047', 4.2);
        break;
      case 'feathers':
        vfx.spawnFeathers(ev.x, ev.y, ev.color ?? '#fde047', Math.max(4, Math.round(12 * scale)));
        break;
      case 'dmg_num':
        if (showDamageNumbers && ev.text) {
          particles.spawnDamage(ev.x, ev.y, ev.text, { crit: ev.crit, color: ev.color });
        }
        break;
      case 'emote':
        if (ev.emote !== undefined) {
          onEmote?.(ev.actor === 'p2' ? 'p2' : 'p1', ev.emote);
        }
        break;
      case 'judgment':
        if (!isTeammate && ev.text) {
          onJudgment?.(ev.text, ev.color ?? '#fde047');
        }
        break;
    }
  }
}
