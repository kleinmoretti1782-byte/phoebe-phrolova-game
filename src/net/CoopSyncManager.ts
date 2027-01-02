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
  StellarDomainEntity,
} from '../game/Entities';
import {
  WORLD_H,
  WORLD_W,
  type CharacterId,
  type CoopSlot,
  type EchoId,
  type EmoteIndex,
  type PhoebeStance,
  type PhrolovaNoteType,
  type SkinId,
  type SonataId,
  type UpgradeMetaphorId,
  type WeaponId,
} from '../game/types';
import { SeededRNG } from '../engine/SeededRNG';
import type {
  ClientInputPacket,
  CoopGuestSlot,
  CoopHeroSnap,
  CoopNetwork,
  CoopPlayerProfile,
  CoopVfxEvent,
  CoopWorldSnapshot,
} from './CoopNetwork';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export interface CoopCombatantState {
  slot: CoopSlot;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  weaponRefine: number;
  mainEchoId: EchoId;
  titleId?: string | null;
  activeSonata5?: SonataId | null;
  resonanceChain: number;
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
  // Zani & Shorekeeper circuits
  blaze: number;
  berserkSec: number;
  guardTimer: number;
  guardCd: number;
  skShieldTimer: number;
  skShieldCd: number;
  reviveReady: boolean;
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
  dualCharge: number;
  downedTimer: number;
  rescueProgress: number;
  downedEmoteTick: number;
  metaphors: Map<UpgradeMetaphorId, number>;
  parries: number;
  perfectDodges: number;
  rescues: number;
  disruptionsSent: number;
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
  INPUT_BIT.DUAL_ULT |
  INPUT_BIT.DISRUPT_RED |
  INPUT_BIT.DISRUPT_SMOKE |
  INPUT_BIT.DISRUPT_CHAOS;

function emptyInput(): ClientInputPacket {
  return {
    seq: 0,
    moveX: 0,
    moveY: 0,
    aimAngle: 0,
    aimWorldX: WORLD_W / 2,
    aimWorldY: WORLD_H / 2,
    bits: 0,
    emote: null,
  };
}

export function createCoopCombatant(profile: CoopPlayerProfile, x: number, y: number, maxHp = 160): CoopCombatantState {
  return {
    slot: profile.slot,
    char: profile.char,
    skinId: profile.skinId,
    weaponId: profile.weaponId,
    weaponRefine: profile.weaponRefine,
    mainEchoId: profile.mainEchoId,
    titleId: profile.titleId ?? null,
    activeSonata5: profile.activeSonata5 ?? null,
    resonanceChain: profile.resonanceChain ?? 0,
    entity: {
      id: profile.char,
      x,
      y,
      prevX: x,
      prevY: y,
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
      airHeight: 0,
      airVelZ: 0,
      plunging: false,
      hitStunTimer: 0,
      cancelBoostTimer: 0,
      portalCd: 0,
      footprintDist: 0,
      footprintStep: 0,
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
    blaze: 40,
    berserkSec: 0,
    guardTimer: 0,
    guardCd: 0,
    skShieldTimer: 0,
    skShieldCd: 0,
    reviveReady: false,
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
    disruptionsSent: 0,
    dpsLog: [],
    dps3s: 0,
    peakDps: 0,
  };
}

/**
 * 3P Star-Topology Host-Authoritative World Sync (25Hz P2P / 16Hz Relay) + 30Hz Client Input
 * + 60fps Smooth Multi-Teammate Interpolation. Zero particle coordinates sent over the wire.
 */
export class CoopSyncManager {
  public readonly maxCoopSlots = 3;
  private snapSeq = 0;
  private inputSeq = 0;
  private hostBroadcastTimer = 0;
  private clientInputTimer = 0;

  // Independent per-guest latched inputs (P2 & P3)
  private readonly guestLatest = new Map<CoopGuestSlot, ClientInputPacket>([
    ['p2', emptyInput()],
    ['p3', emptyInput()],
  ]);
  private readonly guestEdgeBits = new Map<CoopGuestSlot, number>([
    ['p2', 0],
    ['p3', 0],
  ]);
  private readonly guestEmotes = new Map<CoopGuestSlot, EmoteIndex | null>([
    ['p2', null],
    ['p3', null],
  ]);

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
  public clientStellarDomain: StellarDomainEntity | null = null;
  public clientLasers: LaserBeam[] = [];
  private dummyRng = new SeededRNG('COOPCLIENT');

  public reset(): void {
    this.snapSeq = 0;
    this.inputSeq = 0;
    this.hostBroadcastTimer = 0;
    this.clientInputTimer = 0;
    this.guestLatest.set('p2', emptyInput());
    this.guestLatest.set('p3', emptyInput());
    this.guestEdgeBits.set('p2', 0);
    this.guestEdgeBits.set('p3', 0);
    this.guestEmotes.set('p2', null);
    this.guestEmotes.set('p3', null);
    this.latestSnap = null;
    this.clientEnemies.clear();
    this.clientProjs.clear();
    this.clientRings = [];
    this.clientLilies = [];
    this.clientZones = [];
    this.clientDrops = [];
    this.clientPickups = [];
    this.clientHecate = null;
    this.clientStellarDomain = null;
    this.clientLasers = [];
  }

  public receiveGuestInput(slot: CoopGuestSlot, pkt: ClientInputPacket): void {
    this.guestEdgeBits.set(slot, (this.guestEdgeBits.get(slot) ?? 0) | (pkt.bits & EDGE_ACTION_MASK));
    if (pkt.emote !== null) this.guestEmotes.set(slot, pkt.emote);
    this.guestLatest.set(slot, pkt);
  }

  public receiveClientInput(pkt: ClientInputPacket, slot: CoopGuestSlot = 'p2'): void {
    this.receiveGuestInput(slot, pkt);
  }

  public consumeHostGuestInput(slot: CoopGuestSlot): {
    moveX: number;
    moveY: number;
    aimAngle: number;
    aimWorldX: number;
    aimWorldY: number;
    continuousBits: number;
    edgeBits: number;
    emote: EmoteIndex | null;
  } {
    const latest = this.guestLatest.get(slot) ?? emptyInput();
    const edge = this.guestEdgeBits.get(slot) ?? 0;
    const emote = this.guestEmotes.get(slot) ?? null;
    this.guestEdgeBits.set(slot, 0);
    this.guestEmotes.set(slot, null);
    return {
      moveX: latest.moveX,
      moveY: latest.moveY,
      aimAngle: latest.aimAngle,
      aimWorldX: latest.aimWorldX,
      aimWorldY: latest.aimWorldY,
      continuousBits: latest.bits & (INPUT_BIT.ATTACK | INPUT_BIT.GLIDE | INPUT_BIT.RESCUE_HOLD | INPUT_BIT.TACTICAL_HOLD),
      edgeBits: edge,
      emote,
    };
  }

  public consumeHostP2Input() {
    return this.consumeHostGuestInput('p2');
  }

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

  private applyHeroSnap(state: CoopCombatantState, hs: CoopHeroSnap, isLocal: boolean, actionSprites: ActionSpriteManager): void {
    void actionSprites.preloadSkin(hs.skinId);
    state.char = hs.char;
    state.skinId = hs.skinId;
    state.weaponId = hs.weaponId;
    state.hp = hs.hp;
    state.maxHp = hs.maxHp;
    state.pose = hs.pose;
    if (!isLocal) {
      state.facingLeft = hs.facingLeft;
      state.aimAngle = hs.aimAngle;
      state.weaponSwing = hs.weaponSwing;
    } else {
      state.weaponSwing = Math.max(state.weaponSwing, hs.weaponSwing);
    }
    state.stance = hs.stance;
    state.prayer = hs.prayer;
    state.fervor = hs.fervor;
    state.mirrorCombo = hs.mirrorCombo;
    state.notes = hs.notes;
    state.aftersound = hs.aftersound;
    state.reincarnation = hs.reincarnation;
    state.tuned = hs.tuned;
    state.requiemUsed = !hs.requiemReady;
    state.gliding = hs.gliding;
    state.stamina = hs.stamina;
    state.shieldTimer = hs.shieldActive ? 1 : 0;
    state.entity.invulnTimer = hs.invuln;
    state.skillCd = hs.skillCd;
    state.libCd = hs.libCd;
    if (state.char === 'phoebe') state.shieldCd = hs.tacticalCd;
    else if (state.char === 'zani') state.guardCd = hs.tacticalCd;
    else if (state.char === 'shorekeeper') state.skShieldCd = hs.tacticalCd;
    else state.waltzCd = hs.tacticalCd;
    state.blaze = hs.zaniBlaze ?? state.blaze;
    state.berserkSec = hs.zaniBerserk ?? 0;
    state.reviveReady = Boolean(hs.skReviveReady);
    if (hs.activeSonata5 !== undefined) state.activeSonata5 = hs.activeSonata5;
    if (hs.titleId !== undefined) state.titleId = hs.titleId;
    if (hs.resonanceChain !== undefined) state.resonanceChain = hs.resonanceChain;
    if (state.char === 'zani') state.guardTimer = hs.shieldActive ? 1 : 0;
    if (state.char === 'shorekeeper') state.skShieldTimer = hs.shieldActive ? 1 : 0;
    state.echoCd = hs.echoCd;
    state.echoMaxCd = hs.echoMaxCd;
    state.mainEchoId = hs.mainEchoId;
    state.entity.dodgeCooldown = hs.dodgeCd;
    state.grappleCd = hs.grappleCd;
    state.dualCharge = hs.dualCharge;
    state.downedTimer = hs.downedSec;
    state.rescueProgress = hs.rescueProg;
    state.entity.airHeight = hs.airH ?? 0;
    state.entity.hitStunTimer = hs.hitStun ?? 0;
    state.parries = hs.parries;
    state.perfectDodges = hs.dodges;
    state.rescues = hs.rescues;
    state.damageDealt = hs.dmg;
    state.dps3s = hs.dps3s;
    state.peakDps = hs.peakDps;

    const err = Math.hypot(hs.x - state.entity.x, hs.y - state.entity.y);
    if (isLocal) {
      if (err > 210) {
        state.entity.x = hs.x;
        state.entity.y = hs.y;
      } else if (err > 4) {
        state.entity.x += (hs.x - state.entity.x) * 0.25;
        state.entity.y += (hs.y - state.entity.y) * 0.25;
      }
    } else if (err > 280) {
      state.entity.x = hs.x;
      state.entity.y = hs.y;
    }
  }

  public receiveWorldSnapshot(
    snap: CoopWorldSnapshot,
    states: Partial<Record<CoopSlot, CoopCombatantState>>,
    localSlot: CoopSlot,
    actionSprites: ActionSpriteManager
  ): void {
    if (this.latestSnap && snap.seq < this.latestSnap.seq) return;
    this.latestSnap = snap;

    if (states.p1) this.applyHeroSnap(states.p1, snap.p1, localSlot === 'p1', actionSprites);
    if (states.p2 && snap.p2) this.applyHeroSnap(states.p2, snap.p2, localSlot === 'p2', actionSprites);
    if (states.p3 && snap.p3) this.applyHeroSnap(states.p3, snap.p3, localSlot === 'p3', actionSprites);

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
          loreleiNightMode: es.loreleiNight,
          loreleiShieldHp: es.loreleiShield,
          arenaZone: es.arenaZone,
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
        cur.loreleiNightMode = es.loreleiNight;
        cur.loreleiShieldHp = es.loreleiShield;
        cur.arenaZone = es.arenaZone;
      }
    }
    for (const id of Array.from(this.clientEnemies.keys())) {
      if (!seenIds.has(id)) this.clientEnemies.delete(id);
    }

    const seenProj = new Set<number>();
    for (const ps of snap.projs) {
      seenProj.add(ps.id);
      const curP = this.clientProjs.get(ps.id);
      const mappedOwner =
        ps.actor === 'enemy'
          ? 'enemy'
          : ps.actor === 'p1'
            ? snap.p1.char
            : ps.actor === 'p2'
              ? (snap.p2?.char ?? 'phrolova')
              : (snap.p3?.char ?? 'zani');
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
        });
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
      pickedByP3: d.p3 === 1,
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
      pickedByP3: pk.p3 === 1,
    }));
    this.clientStellarDomain = snap.stellarDomain
      ? {
          x: snap.stellarDomain.x,
          y: snap.stellarDomain.y,
          radius: snap.stellarDomain.r,
          stage: snap.stellarDomain.stage,
          life: snap.stellarDomain.life,
          maxLife: 18,
          tickCd: 1,
        }
      : null;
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

  public stepClientInterpolation(
    dt: number,
    states: Partial<Record<CoopSlot, CoopCombatantState>>,
    localSlot: CoopSlot,
    localMoveX: number,
    localMoveY: number,
    localAimAngle: number,
    beatPhase: number,
    pvpveArenaOffsetX = 0
  ): void {
    const snap = this.latestSnap;
    const halfW = snap?.arenaHalfW ?? 1290;
    const halfH = snap?.arenaHalfH ?? 1290;
    const centerX = WORLD_W / 2 + pvpveArenaOffsetX;

    const localState = states[localSlot];
    if (localState) {
      const spd = 278 * (localState.downedTimer > 0 ? 0.28 : localState.gliding ? 1.55 : 1);
      localState.entity.vx += (localMoveX * spd - localState.entity.vx) * Math.min(1, dt * 14);
      localState.entity.vy += (localMoveY * spd - localState.entity.vy) * Math.min(1, dt * 14);
      localState.entity.x = clamp(localState.entity.x + localState.entity.vx * dt, centerX - halfW, centerX + halfW);
      localState.entity.y = clamp(localState.entity.y + localState.entity.vy * dt, WORLD_H / 2 - halfH, WORLD_H / 2 + halfH);
      localState.aimAngle = localAimAngle;
      if (Math.abs(localState.entity.vx) > 18) localState.facingLeft = localState.entity.vx < 0;
      else localState.facingLeft = Math.cos(localAimAngle) < 0;
      if (localState.weaponSwing > 0) localState.weaponSwing = Math.max(0, localState.weaponSwing - dt * 3.8);
    }

    if (snap) {
      const k = Math.min(1, dt * 16);
      const lerpRemote = (st: CoopCombatantState | undefined, hs: CoopHeroSnap | undefined) => {
        if (!st || !hs || st.slot === localSlot) return;
        st.entity.x += (hs.x - st.entity.x) * k + hs.vx * dt * 0.2;
        st.entity.y += (hs.y - st.entity.y) * k + hs.vy * dt * 0.2;
        st.entity.vx = hs.vx;
        st.entity.vy = hs.vy;
      };
      lerpRemote(states.p1, snap.p1);
      lerpRemote(states.p2, snap.p2);
      lerpRemote(states.p3, snap.p3);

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

    for (const p of this.clientProjs.values()) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (const st of Object.values(states)) {
      if (st) st.lastAnim = st.anim.update(dt, st.entity.vx, st.entity.vy, beatPhase);
    }
  }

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
    onEmote?: (slot: CoopSlot, idx: EmoteIndex) => void,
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
        if (ev.emote !== undefined && (ev.actor === 'p1' || ev.actor === 'p2' || ev.actor === 'p3')) {
          onEmote?.(ev.actor, ev.emote);
        }
        break;
      case 'firework_boom':
        audio.playStaggerBreak();
        if (screenShakeEnabled) camera.addShake(14);
        vfx.addGroundDecal('boss_crater', ev.x, ev.y, 130, '#f59e0b', 4.0);
        shockwaves.push({ x: ev.x, y: ev.y, radius: 18, maxRadius: ev.radius ?? 260, life: 0.45, maxLife: 0.45, color: '#fde047', lineWidth: 12 });
        particles.burst(ev.x, ev.y, Math.round(24 * scale), { colors: ['#fde047', '#fb7185', '#38bdf8', '#c084fc'], shape: 'star', speedMax: 340 });
        break;
      case 'ice_shatter':
        audio.playMirrorRing();
        if (screenShakeEnabled) camera.addShake(11);
        vfx.addGroundDecal('glass_crack', ev.x, ev.y, 145, '#38bdf8', 4.5);
        shockwaves.push({ x: ev.x, y: ev.y, radius: 18, maxRadius: ev.radius ?? 270, life: 0.48, maxLife: 0.48, color: '#38bdf8', lineWidth: 11 });
        particles.burst(ev.x, ev.y, Math.round(22 * scale), { colors: ['#e0f2fe', '#38bdf8', '#ffffff'], shape: 'spark', speedMax: 310 });
        break;
      case 'portal_warp':
        audio.playDash();
        shockwaves.push({ x: ev.x, y: ev.y, radius: 12, maxRadius: 110, life: 0.34, maxLife: 0.34, color: ev.color ?? '#38bdf8', lineWidth: 8 });
        particles.burst(ev.x, ev.y, Math.round(14 * scale), { colors: [ev.color ?? '#38bdf8', '#ffffff', '#c084fc'], shape: 'star', speedMax: 240 });
        break;
      case 'plunge_slam':
        audio.playStaggerBreak();
        if (screenShakeEnabled) camera.addShake(14);
        vfx.addGroundDecal('boss_crater', ev.x, ev.y, 140, ev.color ?? '#fde047', 4.2);
        shockwaves.push({ x: ev.x, y: ev.y, radius: 20, maxRadius: ev.radius ?? 230, life: 0.42, maxLife: 0.42, color: ev.color ?? '#fde047', lineWidth: 12 });
        particles.burst(ev.x, ev.y, Math.round(20 * scale), { colors: [ev.color ?? '#fde047', '#ffffff', '#38bdf8'], shape: 'star', speedMax: 310 });
        break;
      case 'domain_dim':
        vfx.triggerDomainDim(ev.color ?? '24, 12, 48', 2.2, 0.55);
        break;
      case 'quickswap_ghost':
        shockwaves.push({ x: ev.x, y: ev.y, radius: 14, maxRadius: 140, life: 0.35, maxLife: 0.35, color: ev.color ?? '#fde047', lineWidth: 8 });
        particles.burst(ev.x, ev.y, Math.round(14 * scale), { colors: [ev.color ?? '#fde047', '#ffffff'], shape: 'spark', speedMax: 220 });
        break;
      case 'judgment':
        if (!isTeammate && ev.text) {
          onJudgment?.(ev.text, ev.color ?? '#fde047');
        }
        break;
    }
  }
}
