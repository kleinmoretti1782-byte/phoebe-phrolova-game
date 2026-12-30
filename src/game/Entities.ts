import type { BossKind, EliteAffix, EnemyKind, Vec2 } from './types';

export interface CharacterEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  slingshotTimer: number; // active high-speed launch window!
  slingshotPower: number;
  slingshotHitIds: Set<number>;
  invulnTimer: number;
  hitFlash: number;
  speedBoostTimer: number;
  charredDizzyTimer: number;
  afterimages: Array<{ x: number; y: number; life: number; flipX: boolean; view: 'front' | 'side' | 'back' }>;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  elite: boolean;
  affix?: EliteAffix;
  affixCd: number;
  isClone?: boolean;
  shieldBroken: boolean;
  shieldedByBuffer: boolean;
  buffTimer: number;
  executeReady: boolean;
  hitFlash: number;
  stunTimer: number;
  slowTimer: number;
  vulnTimer: number;
  burnTick: number;
  attackCd: number;
  facingX: number;
  facingY: number;
  wobblePhase: number;
  lilyMarked: boolean;
  lilyTimer: number;
  // Sniper AI
  sniperState: 'kite' | 'aiming' | 'cooldown';
  aimTimer: number;
  aimAngle: number;
  // Assassin Beat-4 Warp AI
  teleportWarnTimer: number;
  teleportTargetX: number;
  teleportTargetY: number;
  tetherHitCd: number;
}

export interface BossEntity {
  id: number;
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  phase: number;
  hitFlash: number;
  slowTimer: number;
  vulnTimer: number;
  lilyMarked: boolean;
  state: 'chase' | 'windup' | 'charge' | 'cast' | 'stagger';
  stateTimer: number;
  actionCd: number;
  chargeDirX: number;
  chargeDirY: number;
  laserAngle: number;
  laserSpeed: number;
  laserActive: boolean;
  tetherHitCd: number;
  wobblePhase: number;
}

export type ProjectileOwner = 'phoebe' | 'phrolova' | 'enemy' | 'boss';
export type ProjectileKind =
  | 'baton_ray'
  | 'starlight'
  | 'skewer_throw'
  | 'deadeye_note'
  | 'ticket_blade'
  | 'flame_breath'
  | 'sonic_orb'
  | 'boss_ring_orb'
  | 'fire_bolt'
  | 'parried_bolt'
  | 'coal_lob';

export interface ProjectileEntity {
  id: number;
  owner: ProjectileOwner;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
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
  vulnSec?: number;
  parryable?: boolean;
  parried?: boolean;
  targetX?: number;
  targetY?: number;
  dodgeRewarded?: boolean;
}

export interface OrbitSkewer {
  angle: number;
  radius: number;
  hitCooldowns: Map<number, number>;
  burnDropTimer: number;
}

export type GroundZoneKind =
  | 'burn'
  | 'enemy_fire'
  | 'grill'
  | 'picnic_basket_warn'
  | 'boss_telegraph_circle'
  | 'boss_fire_line'
  | 'boss_safe_zone'
  | 'vip_field'
  | 'lily_blast_echo'
  | 'lasso_burn';

export interface GroundZone {
  id: number;
  kind: GroundZoneKind;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  tickCd: number;
  owner: 'phoebe' | 'phrolova' | 'duo' | 'enemy';
  triggered?: boolean;
  safeRadius?: number;
}

export type PickupKind = 'xp' | 'skewer' | 'chili' | 'charred' | 'ticket' | 'relic_orb';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  radius: number;
  bobPhase: number;
  magnetized: boolean;
  life: number;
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

export interface OverheadEmoteBubble {
  character: 'phoebe' | 'phrolova';
  emote: 0 | 1 | 2 | 3 | 4 | 5;
  life: number;
  maxLife: number;
}

export interface PicnicProp {
  x: number;
  y: number;
  kind: 'blanket' | 'flowers' | 'tree' | 'bush' | 'sign' | 'lily_patch' | 'lantern';
  scale: number;
  rot: number;
  colorVariant: number;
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
  owner?: 'friendly' | 'enemy';
}

// --- v2.0 Interactive Arena Entities ---

export type ObstacleKind = 'fence' | 'boulder' | 'crate' | 'barrel';

export interface ArenaObstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number; // for circular boulder/barrel/crate checks
  hp: number;
  maxHp: number;
  minStage: 1 | 2 | 3;
  fuseTimer: number; // >0 means red charcoal barrel about to explode!
  hitFlash: number;
  broken: boolean;
}

export interface PicnicPad {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  variant: number;
}

export interface GrillVent {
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
  phase: number;
}

export interface CaptureEventEntity {
  id: number;
  name: string;
  x: number;
  y: number;
  radius: number;
  progressSec: number; // needs 5.0s inside!
  requiredSec: number;
  lifeSec: number; // expires if ignored for 28s
  maxLifeSec: number;
  completed: boolean;
  inside: boolean;
  spawnTickCd: number;
}

export interface LassoTrailPoint extends Vec2 {
  t: number; // timestamp
}

export interface LassoFlash {
  polygon: Vec2[];
  cx: number;
  cy: number;
  life: number;
  maxLife: number;
  caughtCount: number;
}
