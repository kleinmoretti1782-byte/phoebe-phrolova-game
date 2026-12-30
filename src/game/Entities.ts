import type { BossKind, EnemyKind } from './types';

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
  beatDashTimer: number;
  beatDashDirX: number;
  beatDashDirY: number;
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
  phase: number; // 1 or 2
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
  | 'fire_bolt';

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
}

export interface OrbitSkewer {
  angle: number;
  radius: number;
  hitCooldowns: Map<number, number>;
  burnDropTimer: number;
}

export type GroundZoneKind =
  | 'burn'
  | 'grill'
  | 'picnic_basket_warn'
  | 'boss_telegraph_circle'
  | 'boss_fire_line'
  | 'boss_safe_zone'
  | 'vip_field'
  | 'lily_blast_echo';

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

export type PickupKind = 'xp' | 'skewer' | 'chili' | 'charred' | 'ticket';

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
  kind: 'blanket' | 'flowers' | 'tree' | 'bush' | 'sign' | 'lily_patch';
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
}
