import type {
  CharacterId,
  EchoId,
  EchoInstance,
  ElementType,
  PhrolovaNoteType,
} from './types';

export interface CharacterEntity {
  id: CharacterId;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  radius: number;
  airHeight: number; // v3.3 M2: airborne height for Jump Pads, Grapples & Plunge Slam!
  airVelZ: number;
  plunging: boolean;
  hitStunTimer: number; // v3.3 M2: recoil shudder on heavy hit
  cancelBoostTimer: number; // v3.3 M2: brief speed burst on Dodge/Swap action cancel
  portalCd: number; // v3.3 M2: 4s personal cooldown for Black Shores Data Portals
  footprintDist: number; // v3.3 M2: accumulated distance for Snow Temple footprints
  footprintStep: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirY: number;
  invulnTimer: number;
  hitFlash: number;
  afterimages: Array<{ x: number; y: number; life: number; flipX: boolean; view: 'front' | 'side' | 'back'; tint?: string }>;
}

export interface EchoEnemyEntity {
  id: number;
  echoId: EchoId;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  vibration: number; // Resonance / Toughness white bar
  maxVibration: number;
  staggerTimer: number; // >0 = paralyzed kneeling state (+50% dmg taken!)
  speed: number;
  damage: number;
  xpValue: number;
  isBoss: boolean;
  isElite: boolean;
  isShiny: boolean; // 异相闪光 (tries to flee, 30s lifespan, drops maxed shiny gold echo!)
  isRed120: boolean; // 120级红名高危怪!
  shinyLifeSec: number;
  // Special echo mechanics
  prismElement?: ElementType; // immune to its own element!
  mimicDisguised: boolean; // chest_mimic waits as glowing golden crate until 110px!
  tortoiseFlipped: boolean; // hoartoise loses 75% armor when frozen/parried/reincarnated!
  // Spectro Frazzle (光噪效应, max 10 stacks)
  frazzleStacks: number;
  frazzleTickCd: number;
  // Statuses
  hitFlash: number;
  freezeTimer: number;
  slowTimer: number;
  vulnTimer: number;
  // AI & Parry Double-Ring Telegraph!
  aiState: 'idle' | 'chase' | 'windup' | 'attack' | 'retreat' | 'leap';
  aiTimer: number;
  attackCd: number;
  comboStep: number; // e.g. cuddle_wuddle 4-hit / hecate 4-hit whip chain!
  parryWindowTimer: number; // >0 = Yellow-White Double Ring actively closing!
  parryWindowMax: number;
  parryableNow: boolean;
  chargeDirX: number;
  chargeDirY: number;
  laserAngle: number;
  laserActive: boolean;
  phase: number; // Boss phase 1 or 2
  wobblePhase: number;
  // v3.3 Milestone 4 Boss Specials (Lorelei Day/Night, Crownless 5-Hit Chain)
  loreleiNightMode?: boolean;
  loreleiCycleTimer?: number;
  loreleiShieldHp?: number;
  // v3.3 Milestone 7: PvPvE isolated symmetric lane (0 = P1 arena, 1 = P2 arena)
  arenaZone?: 0 | 1;
}

export interface MirrorRingEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  freezeDone: boolean;
  pulseCd: number;
}

export interface HecatePhantomEntity {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  notes: PhrolovaNoteType[];
  noteIndex: number;
  actCd: number;
  slashAnim: number;
  slashAngle: number;
}

export interface FloatingEchoDrop {
  id: number;
  echo: EchoInstance;
  x: number;
  y: number;
  bobPhase: number;
  life: number;
  pickedByP1?: boolean;
  pickedByP2?: boolean;
  pickedByP3?: boolean;
}

export interface StellarDomainEntity {
  x: number;
  y: number;
  radius: number;
  stage: 1 | 2 | 3; // 1=浅析星域, 2=解构星域, 3=终极星域
  life: number;
  maxLife: number;
  tickCd: number;
}

export type ProjectileOwner = CharacterId | 'echo' | 'enemy';
export type ProjectileKind =
  | 'spectro_bolt'
  | 'shamir_star'
  | 'starflare_heavy'
  | 'havoc_slash'
  | 'murmur_wave'
  | 'zani_blaze_wave'
  | 'star_wave'
  | 'star_butterfly'
  | 'echo_bubble'
  | 'echo_sword'
  | 'skewer_meteor'
  | 'enemy_bubble'
  | 'enemy_orb'
  | 'enemy_spike'
  | 'parried_bolt';

export interface ProjectileEntity {
  id: number;
  owner: ProjectileOwner;
  kind: ProjectileKind;
  element: ElementType | 'none';
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  vibDamage: number; // toughness/white bar dmg
  critChance: number;
  pierce: number;
  bouncesLeft: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  color: string;
  hitIds: Set<number>;
  homing?: boolean;
  slowSec?: number;
  frazzleAdd?: number;
  ringRefracted?: boolean;
  dodgeRewarded?: boolean;
  parryable?: boolean;
  coopActor?: 'p1' | 'p2' | 'p3' | 'enemy';
  arenaZone?: 0 | 1;
}

export type GroundZoneKind =
  | 'ice_slow'
  | 'lamentation_domain' // Dragon of Dirge 6s fire ring
  | 'enemy_fire'
  | 'hecate_petal_bomb'
  | 'boss_red_circle'
  | 'frost_sweep'
  | 'finale_vortex' // Phrolova 8s black hole vortex!
  | 'music_bud' // Phrolova Crimson Waltz delayed musical bud (1.2s)!
  | 'tidal_vortex' // Lorelei deep sea tide (phase2 & 4C Echo Q!)
  | 'time_stasis' // Jué golden clockwork time-stasis field!
  | 'jue_lightning_pillar'; // Jué storm telegraph -> sky lightning strike!

export interface GroundZone {
  id: number;
  kind: GroundZoneKind;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  tickCd: number;
  owner: 'friendly' | 'enemy';
}

export type PickupKind = 'xp' | 'skewer' | 'ticket';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  bobPhase: number;
  magnetized: boolean;
  life: number;
  pickedByP1?: boolean;
  pickedByP2?: boolean;
  pickedByP3?: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface LaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
  owner: 'friendly' | 'enemy';
}

export interface OverheadEmoteBubble {
  character: CharacterId;
  emote: 0 | 1 | 2 | 3 | 4 | 5;
  life: number;
  maxLife: number;
  coopSlot?: 'p1' | 'p2' | 'p3';
}

export interface ArenaObstacle {
  id: number;
  kind: 'pillar' | 'crystal_barrel' | 'firework_barrel' | 'ice_pillar';
  x: number;
  y: number;
  radius: number;
  minStage: 1 | 2 | 3;
  fuseTimer: number;
  broken: boolean;
  respawnTimer?: number;
}

export interface JumpPad {
  id: number;
  x: number;
  y: number;
  radius: number;
  pulseCd: number;
}

export interface DataPortal {
  id: number;
  pairId: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  radius: number;
  color: string;
}

export interface LowGravZone {
  id: number;
  x: number;
  y: number;
  radius: number;
}

/** v3.3 M2: Quick-Swap (真·合轴残影) entity finishing an outgoing hero's skill while incoming hero acts! */
export interface QuickSwapGhost {
  char: CharacterId;
  skinId: import('./types').SkinId;
  weaponId: import('./types').WeaponId | null;
  pose: import('../engine/ActionSpriteManager').HeroActionPose;
  x: number;
  y: number;
  facingLeft: boolean;
  aimAngle: number;
  skillTag: 'starflare' | 'sword_rain' | 'shield' | 'finale' | 'waltz' | 'greatsword' | 'stellar_domain' | 'skill';
  life: number;
  maxLife: number;
  pulseCd: number;
  pulsesLeft: number;
  damagePerPulse: number;
  haloColor: string;
}

export interface PicnicPad {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
}

export interface FissureVent {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cycleTimer: number;
  state: 'idle' | 'warn' | 'fire';
  tickCd: number;
}

export interface Spotlight {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
}

export interface GrappleAnchor {
  id: number;
  x: number;
  y: number;
}

export interface GrappleState {
  targetX: number;
  targetY: number;
  isBossPlunge: boolean;
  startX: number;
  startY: number;
  speed: number;
}

export interface LilyNode {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  tickCd: number;
}
