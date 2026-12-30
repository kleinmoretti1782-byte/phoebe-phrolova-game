export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'victory'
  | 'gameover';

export type GameMode = 'standard' | 'challenge' | 'endless';

export type DifficultyId = 'casual' | 'inferno' | 'despair';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  badge: string;
  desc: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  bulletMult: number;
  eliteMult: number;
  ticketMult: number;
  accent: string;
}

export const DIFFICULTY_DEFS: Record<DifficultyId, DifficultyConfig> = {
  casual: {
    id: 'casual',
    name: '休闲野餐',
    badge: '轻松尝鲜',
    desc: '敌方伤害与弹幕放缓，适合熟悉画圈、弹弓与弹反节奏',
    enemyHpMult: 0.78,
    enemyDmgMult: 0.72,
    bulletMult: 0.85,
    eliteMult: 0.75,
    ticketMult: 0.85,
    accent: '#22c55e',
  },
  inferno: {
    id: 'inferno',
    name: '炼狱烧烤',
    badge: '默认推荐',
    desc: '标准硬核强度：战术编队压迫、高伤火焰封路，必须主动破盾弹反',
    enemyHpMult: 1.08,
    enemyDmgMult: 1.25,
    bulletMult: 1.2,
    eliteMult: 1.15,
    ticketMult: 1.25,
    accent: '#f97316',
  },
  despair: {
    id: 'despair',
    name: '终末绝望',
    badge: '金色徽章',
    desc: '弹幕 ×1.6、伤害 ×1.8、精英翻倍！通关授予专属金色绝望徽章',
    enemyHpMult: 1.38,
    enemyDmgMult: 1.8,
    bulletMult: 1.6,
    eliteMult: 2.0,
    ticketMult: 2.0,
    accent: '#eab308',
  },
};

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SSS';

export type StyleActionKind =
  | 'lasso'
  | 'slingshot'
  | 'parry'
  | 'dodge'
  | 'execute'
  | 'tether'
  | 'barrel'
  | 'weapon';

export type BiomeStage = 1 | 2 | 3;

export const BIOME_DEFS: Record<BiomeStage, { name: string; subtitle: string; accent: string }> = {
  1: { name: '阳光野餐草坪', subtitle: '第一幕 · 0:00-2:00', accent: '#6da353' },
  2: { name: '失控黄昏烧烤街', subtitle: '第二幕 · 2:00-4:00', accent: '#ea580c' },
  3: { name: '深夜彼岸花终末歌剧院', subtitle: '第三幕 · 4:00-6:00', accent: '#be123c' },
};

export type EmoteIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type CharacterId = 'phoebe' | 'phrolova';

export type FacingView = 'front' | 'side' | 'back';

export type WeaponId =
  | 'roast_skewer'
  | 'picnic_basket'
  | 'starlight_hat'
  | 'spider_lily'
  | 'deadeye_note'
  | 'ticket_blade';

export type EvolutionId =
  | 'hell_bbq_symphony'
  | 'duet_resonator'
  | 'vip_picnic_seat';

export type RelicId =
  | 'vintage_ticket'
  | 'giant_sunhat'
  | 'spicy_cumin'
  | 'phrolova_painkiller'
  | 'taut_string'
  | 'half_skewer'
  | 'sheet_music_stand'
  | 'picnic_thermos'
  | 'baton_rosin'
  | 'stray_sparkle'
  | 'earplugs'
  | 'bbq_apron'
  | 'magnet_fork'
  | 'metronome_weight'
  | 'red_ribbon'
  | 'encore_bell';

export type EnemyKind =
  | 'queue_shield'
  | 'offkey_sniper'
  | 'charcoal_thrower'
  | 'metronome_assassin'
  | 'tuba_buffer'
  | 'choir_ghost';

export type EliteAffix = 'clone' | 'barrage' | 'berserk';

export const AFFIX_META: Record<EliteAffix, { label: string; color: string }> = {
  clone: { label: '分身', color: '#8b5cf6' },
  barrage: { label: '弹幕爆裂', color: '#e11d48' },
  berserk: { label: '嗜血狂奔', color: '#ea580c' },
};

export type BossKind = 'tuba_giant' | 'charcoal_knight' | 'finale_maestro';

export type BeatJudgment = 'perfect' | 'good' | 'miss' | 'parry' | 'execute';

export interface Vec2 {
  x: number;
  y: number;
}

export interface UpgradeChoice {
  id: string;
  kind: 'weapon' | 'relic' | 'snack';
  itemId: WeaponId | RelicId | 'heal_skewer';
  name: string;
  owner: 'phoebe' | 'phrolova' | 'duo' | 'common';
  level: number;
  maxLevel: number;
  icon: string;
  tag: string;
  description: string;
  tradeoff?: string;
  flavor: string;
  evolutionHint?: string;
  locked?: boolean;
}

export interface BanterEntry {
  character: CharacterId;
  emote: EmoteIndex;
  text: string;
  ttl: number;
  maxTtl: number;
  id: number;
}

export interface BossBanner {
  bossKind: BossKind;
  name: string;
  subtitle: string;
  phoebeLine: string;
  phrolovaLine: string;
  ttl: number;
  maxTtl: number;
}

export interface BiomeBanner {
  stage: BiomeStage;
  name: string;
  subtitle: string;
  ttl: number;
  maxTtl: number;
}

export interface EvolutionToast {
  id: EvolutionId;
  name: string;
  subtitle: string;
  ttl: number;
  maxTtl: number;
}

export interface GameSettings {
  forgivingBeat: boolean;
  audioOffsetMs: number;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  showDamageNumbers: boolean;
  screenShake: boolean;
}

export interface MetaUpgrades {
  maxHp: number;
  skewerRate: number;
  beatBonus: number;
  ticketMult: number;
  moveSpeed: number;
  critPower: number;
}

export interface MetaSave {
  tickets: number;
  totalRuns: number;
  totalKills: number;
  bestSurvivalSec: number;
  bestPerfectRate: number;
  bestStyleRank: StyleRank;
  despairClears: number;
  upgrades: MetaUpgrades;
  unlockedWeapons: string[];
  unlockedEvolutions: string[];
  unlockedRelics: string[];
  defeatedBosses: string[];
  unlockedEmotes: string[];
  highScores: Array<{
    seed: string;
    title: string;
    survivalSec: number;
    kills: number;
    perfectRate: number;
    date: string;
    victory: boolean;
    difficulty?: DifficultyId;
    styleRank?: StyleRank;
  }>;
}

export interface RunSummary {
  victory: boolean;
  endless: boolean;
  seed: string;
  mode: GameMode;
  difficulty: DifficultyId;
  survivalSec: number;
  level: number;
  kills: number;
  ticketsEarned: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  maxCombo: number;
  perfectRate: number;
  bestStyleRank: StyleRank;
  lassoCount: number;
  slingshotHits: number;
  parryCount: number;
  executeCount: number;
  perfectDodges: number;
  captureClears: number;
  phoebeDamage: number;
  phrolovaDamage: number;
  tetherDamage: number;
  weapons: Array<{ id: WeaponId; level: number }>;
  evolutions: EvolutionId[];
  relics: Array<{ id: RelicId; level: number }>;
  defeatedBosses: BossKind[];
  yankCount: number;
  charredCount: number;
  overdriveCount: number;
  reviveUsed: boolean;
  title: string;
  commentary: string;
  phoebeEmote: EmoteIndex;
  phrolovaEmote: EmoteIndex;
  damageTaken: number;
  isDailyChallenge: boolean;
  despairEmblem: boolean;
}

export interface RadarDot {
  nx: number; // 0..1 normalized world coord
  ny: number;
  kind: 'player' | 'boss' | 'elite' | 'enemy' | 'capture' | 'barrel' | 'spotlight';
  r?: number;
}

export interface CaptureEventHud {
  name: string;
  progress: number; // 0..1
  timeLeft: number;
  inside: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: DifficultyId;
  biomeStage: BiomeStage;
  biomeName: string;
  seed: string;
  timeSec: number;
  maxTimeSec: number;
  hp: number;
  maxHp: number;
  shieldReady: boolean;
  shieldCdRatio: number;
  xp: number;
  xpNext: number;
  level: number;
  kills: number;
  tickets: number;
  dashCdRatio: number;
  hyper: number;
  conductor: number;
  overdriveActive: boolean;
  overdriveRemaining: number;
  overdriveDuration: number;
  tetherDist: number;
  tetherState: 'relaxed' | 'taut' | 'danger' | 'overdrive' | 'slingshot';
  slingshotCharge: number; // 0..1
  styleRank: StyleRank;
  styleProgress: number; // 0..1 within current rank tier
  styleFresh: boolean;
  styleLabel: string;
  inSpotlight: boolean;
  onPicnicPad: boolean;
  combo: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  parryCount: number;
  lassoCount: number;
  executeCount: number;
  beatPhase: number;
  beatIndex: number;
  anyBeatUnlocked: boolean;
  lastJudgment: { kind: BeatJudgment; id: number; text: string } | null;
  phoebeEmote: EmoteIndex;
  phoebeEmoteTick: number;
  phrolovaEmote: EmoteIndex;
  phrolovaEmoteTick: number;
  phoebeBanter: BanterEntry | null;
  phrolovaBanter: BanterEntry | null;
  weapons: Array<{ id: WeaponId; level: number }>;
  evolutions: EvolutionId[];
  relics: Array<{ id: RelicId; level: number }>;
  activeBoss: {
    kind: BossKind;
    name: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    phase: number;
  } | null;
  bossBanner: BossBanner | null;
  biomeBanner: BiomeBanner | null;
  captureEvent: CaptureEventHud | null;
  evolutionToast: EvolutionToast | null;
  radarDots: RadarDot[];
  arenaRingRatio: number; // 1 = full, <1 shrinking during final boss
  rerollCost: number;
  totalMetaTickets: number;
  upgradeChoices: UpgradeChoice[];
  lockedChoiceIds: string[];
  summary: RunSummary | null;
  isEndless: boolean;
}

export const WORLD_W = 2800;
export const WORLD_H = 2800;
export const WORLD_MARGIN = 110;
export const BPM = 124;
export const BEAT_SEC = 60 / BPM;
export const RUN_DURATION_SEC = 360;
export const TETHER_TAUT_MIN = 120;
export const TETHER_TAUT_MAX = 270;
export const TETHER_YANK_DIST = 350;
export const SLINGSHOT_MAX_CHARGE = 0.8;
export const AUTO_WEAPON_DMG_FACTOR = 0.65; // v2.0: -35% passive auto-weapon dmg so active skills shine!
export const PARRY_RADIUS = 115;
