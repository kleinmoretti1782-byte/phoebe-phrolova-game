export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'loadout'
  | 'victory'
  | 'gameover';

export type GameMode = 'standard' | 'challenge' | 'endless';

export type DifficultyId = 'casual' | 'inferno' | 'hologram';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  badge: string;
  desc: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  bossAggroMult: number;
  redMobMult: number;
  ticketMult: number;
  accent: string;
}

export const DIFFICULTY_DEFS: Record<DifficultyId, DifficultyConfig> = {
  casual: {
    id: 'casual',
    name: '休闲野餐',
    badge: '轻松尝鲜',
    desc: '敌方伤害与攻击频率放缓，轻松体验菲比/弗洛洛共鸣回路与弹反',
    enemyHpMult: 0.78,
    enemyDmgMult: 0.72,
    bossAggroMult: 0.85,
    redMobMult: 0.75,
    ticketMult: 0.9,
    accent: '#22c55e',
  },
  inferno: {
    id: 'inferno',
    name: '炼狱烧烤',
    badge: '推荐挑战',
    desc: '标准《鸣潮》高难手感：双圈逆势回击、极限闪避与声骸破韧',
    enemyHpMult: 1.05,
    enemyDmgMult: 1.18,
    bossAggroMult: 1.05,
    redMobMult: 1.0,
    ticketMult: 1.25,
    accent: '#f97316',
  },
  hologram: {
    id: 'hologram',
    name: '终末全息',
    badge: '全息战略6',
    desc: 'Boss 攻击欲望翻倍、红名 120 级强化！通关授予专属金色徽章',
    enemyHpMult: 1.38,
    enemyDmgMult: 1.65,
    bossAggroMult: 1.65,
    redMobMult: 1.4,
    ticketMult: 2.0,
    accent: '#eab308',
  },
};

export type ElementType = 'spectro' | 'havoc';

export type EchoId =
  | 'gulpuff'
  | 'chest_mimic'
  | 'prism'
  | 'hoartoise'
  | 'cuddle_wuddle'
  | 'diurnus_knight'
  | 'sentry_construct'
  | 'dragon_of_dirge'
  | 'nightmare_hecate';

export type EchoCost = 1 | 3 | 4;

export type EchoRarity = 'blue' | 'purple' | 'gold';

export type SonataId = 'eternal_radiance' | 'midnight_veil' | 'moonlit_clouds';

export type EchoStatKind = 'critRate' | 'critDmg' | 'spectroDmg' | 'havocDmg' | 'energyRegen';

export interface EchoInstance {
  uid: string;
  id: EchoId;
  cost: EchoCost;
  rarity: EchoRarity;
  shiny: boolean;
  mainStat: EchoStatKind;
  mainVal: number; // percent integer (e.g. 22 = +22%)
  sonata: SonataId;
}

export interface SonataBonusSummary {
  id: SonataId;
  name: string;
  count: number;
  twoPc: boolean;
  fivePc: boolean;
  color: string;
}

export type PhoebeStance = 'none' | 'absolution' | 'confession';

export type PhrolovaNoteType = 'string' | 'vocal';

export type BiomeStage = 1 | 2 | 3;

export const BIOME_DEFS: Record<BiomeStage, { name: string; subtitle: string; accent: string }> = {
  1: { name: '拉古那阳光草坪', subtitle: '第一幕 · 0:00-2:00', accent: '#6da353' },
  2: { name: '焚炎悲恸荒原', subtitle: '第二幕 · 2:00-4:00', accent: '#ea580c' },
  3: { name: '彼岸终末歌剧院', subtitle: '第三幕 · 4:00-6:00', accent: '#be123c' },
};

export type EmoteIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type CharacterId = 'phoebe' | 'phrolova';

export type FacingView = 'front' | 'side' | 'back';

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SSS';

export type StyleActionKind =
  | 'parry'
  | 'dodge'
  | 'heavy'
  | 'liberation'
  | 'echo'
  | 'concerto'
  | 'hecate'
  | 'stagger';

export type UpgradeMetaphorId =
  | 'twin_mirror'
  | 'confession_surge'
  | 'absolution_nova'
  | 'scarlet_parry'
  | 'aftersound_echo'
  | 'hecate_encore'
  | 'shiny_luck'
  | 'long_witchtime'
  | 'echo_overdrive'
  | 'concerto_rush'
  | 'counter_quake'
  | 'frazzle_spread'
  | 'moonlit_blessing'
  | 'mimic_fortune'
  | 'red_hunter'
  | 'golden_ring';

export interface UpgradeChoice {
  id: UpgradeMetaphorId;
  name: string;
  owner: 'phoebe' | 'phrolova' | 'echo' | 'common';
  level: number;
  maxLevel: number;
  icon: string;
  tag: string;
  description: string;
  tradeoff?: string;
  flavor: string;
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
  bossId: 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate';
  name: string;
  subtitle: string;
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

export interface EchoToast {
  echo: EchoInstance;
  name: string;
  statLabel: string;
  sonataName: string;
  ttl: number;
  maxTtl: number;
}

export interface ConcertoSplash {
  enteringChar: CharacterId;
  title: string;
  line: string;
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
  bestStyleRank: StyleRank;
  hologramClears: number;
  redMobKills: number;
  upgrades: MetaUpgrades;
  discoveredEchoes: EchoId[];
  discoveredShinyEchoes: EchoId[];
  defeatedBosses: string[];
  highScores: Array<{
    seed: string;
    title: string;
    survivalSec: number;
    kills: number;
    date: string;
    victory: boolean;
    difficulty: DifficultyId;
    styleRank: StyleRank;
    redKills: number;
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
  parryCount: number;
  staggerCount: number;
  perfectDodges: number;
  concertoSwitches: number;
  echoCasts: number;
  echoesAbsorbed: number;
  shinyAbsorbed: number;
  redMobsKilled: number;
  bestStyleRank: StyleRank;
  phoebeDamage: number;
  phrolovaDamage: number;
  echoDamage: number;
  mainEcho: EchoInstance | null;
  equippedEchoes: EchoInstance[];
  activeSonatas: SonataBonusSummary[];
  metaphors: Array<{ id: UpgradeMetaphorId; level: number }>;
  defeatedBosses: Array<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'>;
  title: string;
  commentary: string;
  phoebeEmote: EmoteIndex;
  phrolovaEmote: EmoteIndex;
  hologramEmblem: boolean;
}

export interface RadarDot {
  nx: number;
  ny: number;
  kind: 'player' | 'boss' | 'elite' | 'enemy' | 'shiny' | 'red120' | 'echo_drop' | 'spotlight' | 'chest';
  r?: number;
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
  leader: CharacterId;
  hp: number;
  maxHp: number;
  xp: number;
  xpNext: number;
  level: number;
  kills: number;
  tickets: number;
  // Phoebe circuit
  phoebePrayer: number; // 0..100
  phoebeFervor: number; // 0..120 (4 segments)
  phoebeStance: PhoebeStance;
  phoebeSkillCd: number;
  phoebeMirrorActive: boolean;
  phoebeLibCd: number;
  phoebeLibMaxCd: number;
  phoebeHeavyReady: boolean;
  // Phrolova circuit
  phrolovaNotes: PhrolovaNoteType[]; // max 6
  phrolovaAftersound: number; // 余响 stacks
  phrolovaReincarnation: boolean; // 重世 active
  phrolovaTuned: boolean; // 定音 ready for R
  phrolovaMaestroActive: boolean;
  phrolovaMaestroRemaining: number;
  phrolovaSkillCd: number;
  phrolovaLibCd: number;
  // Concerto & Dodging
  concerto: number; // 0..100
  dodgeCdRatio: number; // 0..1
  dodgeCounterReady: boolean;
  timeFreezeActive: boolean;
  // Echo Loadout (12 COST)
  echoSkillCd: number;
  echoSkillMaxCd: number;
  echoCostUsed: number;
  echoCostMax: number;
  equippedEchoes: EchoInstance[];
  echoInventory: EchoInstance[];
  activeSonatas: SonataBonusSummary[];
  nearbyEchoDropName: string | null;
  // Combat & Style
  styleRank: StyleRank;
  styleProgress: number;
  styleFresh: boolean;
  styleLabel: string;
  parryCount: number;
  staggerCount: number;
  perfectDodges: number;
  redMobsKilled: number;
  inSpotlight: boolean;
  combo: number;
  lastJudgment: { id: number; text: string; color: string } | null;
  // Beat sync
  beatPhase: number;
  beatIndex: number;
  // Emotes & Toasts
  phoebeEmote: EmoteIndex;
  phrolovaEmote: EmoteIndex;
  phoebeBanter: BanterEntry | null;
  phrolovaBanter: BanterEntry | null;
  concertoSplash: ConcertoSplash | null;
  echoToast: EchoToast | null;
  activeBoss: {
    id: 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate';
    name: string;
    hp: number;
    maxHp: number;
    vibration: number;
    maxVibration: number;
    staggered: boolean;
    phase: number;
  } | null;
  bossBanner: BossBanner | null;
  biomeBanner: BiomeBanner | null;
  radarDots: RadarDot[];
  arenaRingRatio: number;
  upgradeChoices: UpgradeChoice[];
  metaphors: Array<{ id: UpgradeMetaphorId; level: number }>;
  summary: RunSummary | null;
  isEndless: boolean;
}

export const WORLD_W = 2800;
export const WORLD_H = 2800;
export const WORLD_MARGIN = 110;
export const BPM = 124;
export const BEAT_SEC = 60 / BPM;
export const RUN_DURATION_SEC = 360;
export const MAX_ECHO_COST = 12;
export const MAX_ECHO_SLOTS = 5;
export const MIRROR_RING_RADIUS = 175;
export const PARRY_WINDOW_SEC = 0.28;
export const DODGE_WINDOW_SEC = 0.19;
export const RED_MOB_SPAWN_TIMES = [90, 210]; // 1:30 & 3:30
