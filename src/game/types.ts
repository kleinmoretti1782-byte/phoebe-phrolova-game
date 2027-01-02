export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'loadout'
  | 'guide'
  | 'victory'
  | 'gameover';

export type GameMode =
  | 'standard'
  | 'challenge'
  | 'endless'
  | 'hologram_rush'
  | 'finale_rush'
  | 'illusive'
  | 'tower'
  | 'training'
  | 'tutorial'
  | 'pvpve_race'
  | 'custom_stage';

export type CoopSlot = 'p1' | 'p2' | 'p3';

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

export type BossId =
  | 'sentry_construct'
  | 'dragon_of_dirge'
  | 'nightmare_hecate'
  | 'lorelei'
  | 'crownless'
  | 'jue';

export type EchoId =
  | 'gulpuff'
  | 'chest_mimic'
  | 'prism'
  | 'hoartoise'
  | 'cuddle_wuddle'
  | 'diurnus_knight'
  | BossId;

export type FinaleSupplyChoice = 'heal50' | 'atk20' | 'reset_ult';

export type EchoCost = 1 | 3 | 4;

export type EchoRarity = 'blue' | 'purple' | 'gold';

export type SonataId = 'celestial_light' | 'sun_sinking_eclipse' | 'moonlit_clouds' | 'freezing_frost';

export type EchoStatKind = 'critRate' | 'critDmg' | 'spectroDmg' | 'havocDmg' | 'energyRegen';

export type EchoSubStatKind =
  | 'critRate'
  | 'critDmg'
  | 'spectroDmg'
  | 'havocDmg'
  | 'energyRegen'
  | 'atkPct'
  | 'flatDef'
  | 'flatHp';

export interface EchoSubStat {
  kind: EchoSubStatKind;
  val: number;
  isPercent: boolean;
}

export interface EchoInstance {
  uid: string;
  id: EchoId;
  cost: EchoCost;
  rarity: EchoRarity;
  shiny: boolean;
  mainStat: EchoStatKind;
  mainVal: number; // percent integer (e.g. 22 = +22%)
  sonata: SonataId;
  subStats?: EchoSubStat[];
  isDoubleCrit?: boolean; // both critRate + critDmg rolled -> rainbow gold card!
  isBadRoll?: boolean; // >= 2 flatDef/flatHp -> Phrolova roast!
}

export interface HeroStatSummary {
  critRate: number; // percent 0..100
  critDmg: number; // percent e.g. 165
  spectroDmg: number; // percent e.g. 120
  havocDmg: number; // percent e.g. 100
  energyRegen: number; // percent e.g. 100
  atkPct: number; // bonus percent e.g. 12
  flatDef: number;
  bonusHp: number;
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

export type CharacterId = 'phoebe' | 'phrolova' | 'zani' | 'shorekeeper';

export const ALL_CHARACTER_IDS: readonly CharacterId[] = ['phoebe', 'phrolova', 'zani', 'shorekeeper'] as const;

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
  | 'golden_ring'
  // v3.1 Milestone 2: 12 Golden Skill Metamorphosis Evolutions!
  | 'triple_prism'
  | 'roaming_sanctuary'
  | 'radiant_railgun'
  | 'frazzle_detonation'
  | 'skewer_eucharist'
  | 'strawhat_aegis'
  | 'trio_hecate'
  | 'lily_chain'
  | 'perpetual_tuner'
  | 'finale_vortex'
  | 'deadpan_dread'
  | 'blood_encore';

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
  isMetamorphosis?: boolean;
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
  bossId: BossId;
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

export type VfxQuality = 'ultra' | 'standard' | 'performance';

export type ControlMode = 'auto' | 'touch' | 'kbm';

export interface PerfTelemetry {
  fps: number;
  logicMs: number;
  renderMs: number;
  spatialMs: number;
  activeEntities: number;
  poolReusePct: number;
  visibleChunks: number;
}

export interface GameSettings {
  forgivingBeat: boolean;
  audioOffsetMs: number;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  showDamageNumbers: boolean;
  screenShake: boolean;
  showComboHints: boolean;
  showPerfMonitor: boolean;
  vfxQuality: VfxQuality;
  teammateVfxOpacity: number; // 0.2..1.0 (co-op teammate VFX clarity)
  controlMode: ControlMode; // auto / touch / kbm
  gamepadVibration?: boolean; // native Gamepad API dual-rumble haptics
}

export interface MetaUpgrades {
  maxHp: number;
  skewerRate: number;
  beatBonus: number;
  ticketMult: number;
  moveSpeed: number;
  critPower: number;
}

export type WeaponId =
  | 'luminous_hymn'
  | 'radiant_bbq_skewer'
  | 'oceans_gift'
  | 'lethean_elegy'
  | 'stringmaster'
  | 'augment'
  | 'blazing_justice'
  | 'stellar_symphony';

export type SkinId =
  | 'phoebe_default'
  | 'phoebe_sacred_praise'
  | 'phoebe_starry_concerto'
  | 'phoebe_woodland_afternoon'
  | 'phrolova_default'
  | 'phrolova_white_symphony'
  | 'phrolova_night_shadow'
  | 'phrolova_crimson_ivory'
  | 'zani_default'
  | 'zani_formal'
  | 'zani_casual'
  | 'zani_legendary'
  | 'shorekeeper_default'
  | 'shorekeeper_formal'
  | 'shorekeeper_casual'
  | 'shorekeeper_legendary';

export interface GachaPullResult {
  kind: 'weapon' | 'skin';
  id: string;
  name: string;
  rarity: 4 | 5;
  isNew: boolean;
  refineLevel?: number;
  overflowAstrite?: number;
  overflowTuners?: number;
  wavebandChar?: CharacterId;
  wavebandCount?: number;
}

export interface DpsSample {
  t: number;
  dps: number;
  marker?: 'lib' | 'boss';
}

export interface DamageBreakdown {
  phoebe: number;
  phrolova: number;
  zani?: number;
  shorekeeper?: number;
  hecate: number;
  echo: number;
  reaction: number;
}

export interface CumulativeStats {
  parries: number;
  dodges: number;
  staggers: number;
  doubleCrits: number;
  badRolls: number;
  fusions: number;
  skewers: number;
  echoesAbsorbed: number;
  clears: number;
  hecateKills: number;
  maxStyleS: boolean;
  fourParryStreak: number;
  // v3.3 Milestone 6: 50-Achievement tracking stats
  trainingVisits?: number;
  crownlessFiveParry?: boolean;
  maxRunQuickSwaps?: number;
  maxSingleHit?: number;
  staggeredBossIds?: BossId[];
  seenIllusiveEventIds?: string[];
  maxIllusiveGoldRelics?: number;
  visitedMapIds?: string[];
  activatedSonata5Ids?: SonataId[];
  coopMatches?: number;
  coopRescues?: number;
  coopOverloads?: number;
  coopIllusiveRuns?: number;
  coopTwinHeroes?: boolean;
  coopEmotesSent?: number;
  skewerOrFireworkBossKill?: boolean;
}

export interface MetaSave {
  schemaVersion: number;
  hasCompletedTutorial: boolean;
  tickets: number;
  astrite: number;
  v31GiftClaimed: boolean;
  bonusTuners: number;
  pity4: number;
  pity5: number;
  totalPulls: number;
  weapons: Partial<Record<WeaponId, number>>;
  equippedWeapons: Record<CharacterId, WeaponId | null>;
  unlockedSkins: SkinId[];
  equippedSkins: Record<CharacterId, SkinId>;
  squadRoster: CharacterId[]; // v3.3 M3: 4-pick-3 customizable active squad!
  resonanceChains: Record<CharacterId, number>; // v3.3 M6: S0..S6 per hero
  resonanceWavebands: Record<CharacterId, number>; // v3.3 M6: Wavebands from gacha duplicates / exchange
  unlockedTitles: string[]; // v3.3 M6: Unlocked animated colorful title IDs
  equippedTitleId: string | null; // v3.3 M6: Equipped colorful title displayed overhead / lobby / poster
  unlockedAchievements: string[];
  claimedAchievements: string[];
  cumulativeStats: CumulativeStats;
  totalRuns: number;
  totalKills: number;
  bestSurvivalSec: number;
  bestStyleRank: StyleRank;
  hologramClears: number;
  hologramBestStars: number;
  hologramBestTimeSec: number;
  hologramBestGhostCode?: string;
  hologramBossRecords?: Partial<Record<BossId, { stars: number; bestTimeSec: number; ghostCode?: string }>>;
  pvpveWins?: number;
  customStagesCleared?: number;
  finaleRushClears?: number;
  finaleRushBestTimeSec?: number;
  coopFinaleRushBestTimeSec?: number;
  illusiveClears?: number;
  illusiveBestFloor?: number;
  coopHologramBestStars: number;
  coopHologramBestTimeSec: number;
  towerBestFloor: number;
  towerBestStars: number;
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
  defeatedBosses: BossId[];
  title: string;
  commentary: string;
  // Skin & Weapon visuals for live Concerto splash & Collector Poster
  phoebeSkinId?: SkinId;
  phrolovaSkinId?: SkinId;
  squadRoster?: CharacterId[];
  squadSkins?: Partial<Record<CharacterId, SkinId>>;
  squadWeapons?: Partial<Record<CharacterId, { id: WeaponId; refine: number } | null>>;
  phoebeEmote: EmoteIndex;
  phrolovaEmote: EmoteIndex;
  hologramEmblem: boolean;
  hologramStars?: number;
  hologramTargetBoss?: BossId | 'classic_trio';
  finaleRushCleared?: boolean;
  finaleRushStageReached?: number;
  illusiveCleared?: boolean;
  illusiveFloorReached?: number;
  illusiveRelicIds?: string[];
  exactTimeSec?: number;
  towerFloor?: number;
  towerStars?: number;
  pickedMetamorphNames?: string[];
  astriteEarned: number;
  dpsSamples: DpsSample[];
  peakDps: number;
  damageBreakdown: DamageBreakdown;
  parryAttempts: number;
  equippedPhoebeWeapon: { id: WeaponId; refine: number } | null;
  equippedPhrolovaWeapon: { id: WeaponId; refine: number } | null;
  equippedTitleId?: string | null;
  newlyUnlockedAchievements: string[];
  ghostCode?: string;
  ghostDeltaSec?: number;
  workshopCode?: string;
  workshopTitle?: string;
  coopSummary?: CoopRunSummary;
}

export interface CoopPlayerRecap {
  slot: CoopSlot;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  weaponRefine: number;
  titleId?: string | null;
  resonanceChain?: number;
  damage: number;
  parries: number;
  perfectDodges: number;
  rescues: number;
  peakDps: number;
  disruptionsSent?: number;
}

export interface PvpveRecap {
  winnerSlot: 'p1' | 'p2' | 'draw';
  reason: string;
  p1Waves: number;
  p2Waves: number;
  p1Score: number;
  p2Score: number;
  p1Disruptions: number;
  p2Disruptions: number;
}

export interface CoopRunSummary {
  roomCode: string;
  playerCount?: 2 | 3;
  p1: CoopPlayerRecap;
  p2: CoopPlayerRecap;
  p3?: CoopPlayerRecap;
  overloadCount: number;
  pvpve?: PvpveRecap;
}

export interface RadarDot {
  nx: number;
  ny: number;
  kind: 'player' | 'teammate' | 'boss' | 'elite' | 'enemy' | 'shiny' | 'red120' | 'echo_drop' | 'spotlight' | 'chest';
  r?: number;
}

export interface IllusiveHudState {
  overlay: 'none' | 'map' | 'event' | 'market' | 'camp' | 'reward';
  seed: string;
  floor: number; // 0..15 current cleared / active floor
  coins: number;
  nodes: import('../modes/IllusiveMapGenerator').IllusiveMapNode[];
  currentNodeId: string | null;
  visitedNodeIds: string[];
  reachableNodeIds: string[];
  relics: import('../modes/IllusiveRelics').OwnedIllusiveRelic[];
  bonusAtkPct: number;
  bonusCritRate: number;
  activeEventId: string | null;
  eventOutcome: string | null;
  eventAmbushPending: boolean;
  marketItems: import('../modes/IllusiveMapGenerator').IllusiveMarketItem[];
  campUsed: boolean;
  rewardChoices: string[];
  rewardGoldBanner: boolean;
  // 2P / 3P Co-op voting & ready badges
  voteP1: string | null;
  voteP2: string | null;
  voteP3?: string | null;
  voteTimerSec: number;
  readyP1: boolean;
  readyP2: boolean;
  readyP3?: boolean;
  p1Char?: CharacterId;
  p2Char?: CharacterId;
  p3Char?: CharacterId;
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
  squadRoster: CharacterId[];
  squadSkins: Partial<Record<CharacterId, SkinId>>;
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
  phoebeMirrorCount: number;
  phoebeLibCd: number;
  phoebeLibMaxCd: number;
  phoebeHeavyReady: boolean;
  phoebeGliding: boolean;
  phoebeStamina: number; // 0..100
  phoebeShieldActive: boolean;
  phoebeShieldCd: number;
  phrolovaWaltzCd: number;
  requiemReady: boolean;
  dualUltCharge: number; // 0..100 (G key dual ultimate!)
  phoebeMirrorCombo: number; // 0..3 -> 4th hit in Mirror Ring triggers Sword Rain!
  grappleReady: boolean;
  grappleLockedBoss: boolean;
  hasGrappleTarget: boolean;
  hasParryThreatNear: boolean;
  aegisReady: boolean;
  // Phrolova circuit
  phrolovaNotes: PhrolovaNoteType[]; // max 6
  phrolovaAftersound: number; // 余响 stacks
  phrolovaReincarnation: boolean; // 重世 active
  phrolovaTuned: boolean; // 定音 ready for R
  phrolovaMaestroActive: boolean;
  phrolovaMaestroRemaining: number;
  phrolovaSkillCd: number;
  phrolovaLibCd: number;
  // Zani circuit (烈焰值 / 坚壁盾反 / 烈焰大剑狂暴)
  zaniBlaze: number; // 0..100
  zaniBerserkSec: number; // 0..12s
  zaniGuardActive: boolean;
  zaniSkillCd: number;
  zaniGuardCd: number;
  zaniLibCd: number;
  // Shorekeeper circuit (化蝶穿梭 / 终极星域三阶进化 / 免死保命)
  shorekeeperDomainStage: 0 | 1 | 2 | 3;
  shorekeeperDomainSec: number; // 0..18s
  shorekeeperReviveReady: boolean;
  shorekeeperGliding: boolean;
  shorekeeperStamina: number; // 0..100
  shorekeeperSkillCd: number;
  shorekeeperShieldActive: boolean;
  shorekeeperShieldCd: number;
  shorekeeperLibCd: number;
  // Concerto & Dodging
  concerto: number; // 0..100
  dodgeCdRatio: number; // 0..1
  dodgeCounterReady: boolean;
  timeFreezeActive: boolean;
  // Echo Loadout (12 COST) & Tuning/Fusion
  echoSkillCd: number;
  echoSkillMaxCd: number;
  echoCostUsed: number;
  echoCostMax: number;
  tuners: number;
  equippedEchoes: EchoInstance[];
  echoInventory: EchoInstance[];
  activeSonatas: SonataBonusSummary[];
  heroStats: HeroStatSummary;
  nearbyEchoDropName: string | null;
  hasTunableGoldEcho: boolean;
  showComboHints: boolean;
  comboHintText: string | null;
  dodgeCooldownSec: number;
  grappleCooldownSec: number;
  tutorialActive: boolean;
  tutorialSteps: boolean[];
  tutorialCompleteBanner: boolean;
  // Intermission Skewer Rest Station (2:00 / 4:00)
  intermissionActive: boolean;
  intermissionSec: number;
  intermissionNextStage: BiomeStage;
  lastTuneFeedback: { id: number; kind: 'double_crit' | 'bad' | 'normal'; text: string } | null;
  // v3.1 Milestone 4 + v3.3 Milestone 4: Hologram Rush / Finale 6-Boss Rush / Reverse Tower / Training snapshots
  hologramStars: number;
  hologramBossIndex: number;
  hologramBossTotal: number;
  hologramInterludeSec: number;
  finaleStage: number; // 0..5
  finaleTotal: number; // 6
  finaleSupplyActive: boolean;
  finaleSupplySec: number;
  finaleAtkBonusPct: number;
  finaleCoopPicked?: { p1: boolean; p2: boolean; p3?: boolean };
  illusive?: IllusiveHudState | null;
  towerFloor: number;
  towerTotalStars: number;
  towerAffixName: string;
  towerAffixDesc: string;
  towerFloorTimeSec: number;
  towerChoosingDoor: boolean;
  towerIsBossFloor: boolean;
  trainingFlags: { infiniteHp: boolean; infiniteEnergy: boolean; fullConcerto: boolean; zeroEchoCd: boolean; maxResonanceS6: boolean };
  effectiveResonanceChains?: Record<CharacterId, number>;
  activeFivePcSonata?: SonataId | null;
  sonataBuffText?: string | null;
  equippedTitleId?: string | null;
  dummyActive: boolean;
  dummyDps3s: number;
  dummyPeakDps: number;
  dummyTotalDmg: number;
  hecateDrillActive: boolean;
  drillParryStreak: number;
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
  // Skin & Weapon visuals for live Concerto splash & Collector Poster
  phoebeSkinId?: SkinId;
  phrolovaSkinId?: SkinId;
  phoebeEmote: EmoteIndex;
  phrolovaEmote: EmoteIndex;
  squadEmotes?: Partial<Record<CharacterId, EmoteIndex>>;
  phoebeBanter: BanterEntry | null;
  phrolovaBanter: BanterEntry | null;
  activeBanter?: BanterEntry | null;
  concertoSplash: ConcertoSplash | null;
  echoToast: EchoToast | null;
  activeBoss: {
    id: BossId;
    name: string;
    hp: number;
    maxHp: number;
    vibration: number;
    maxVibration: number;
    staggered: boolean;
    phase: number;
    statusBadge?: string;
  } | null;
  bossBanner: BossBanner | null;
  biomeBanner: BiomeBanner | null;
  radarDots: RadarDot[];
  arenaRingRatio: number;
  upgradeChoices: UpgradeChoice[];
  metaphors: Array<{ id: UpgradeMetaphorId; level: number }>;
  summary: RunSummary | null;
  isEndless: boolean;
  // v3.2/v3.3: 2P & 3P Co-op HUD, Rules, Downed Rescue, Triple Overload, PvPvE, Workshop, Beat & Ghost
  coopActive?: boolean;
  coopRole?: 'none' | 'host' | 'client';
  coopLocalSlot?: CoopSlot;
  coopPlayerCount?: 2 | 3;
  coopRoomCode?: string;
  coopRttMs?: number;
  coopTransport?: 'none' | 'p2p' | 'relay';
  coopTeammate?: {
    slot: 'P1' | 'P2' | 'P3';
    char: CharacterId;
    skinId: SkinId;
    hp: number;
    maxHp: number;
    downedSec?: number;
  } | null;
  coopTeammates?: Array<{
    slot: 'P1' | 'P2' | 'P3';
    char: CharacterId;
    skinId: SkinId;
    hp: number;
    maxHp: number;
    downedSec?: number;
  }>;
  coopIntermissionReady?: { p1: boolean; p2: boolean; p3?: boolean };
  coopTowerVote?: {
    p1: 'tune' | 'metamorph' | 'skewer' | null;
    p2: 'tune' | 'metamorph' | 'skewer' | null;
    p3?: 'tune' | 'metamorph' | 'skewer' | null;
    p1Char: CharacterId;
    p2Char: CharacterId;
    p3Char?: CharacterId;
    timerSec: number;
  } | null;
  coopTrainingDps?: {
    p1Dps3s: number;
    p1Total: number;
    p2Dps3s: number;
    p2Total: number;
    p3Dps3s?: number;
    p3Total?: number;
    teamDps3s: number;
    teamTotal: number;
  } | null;
  coopLevelUp?: {
    level: number;
    choices: UpgradeChoice[];
    myPicked: boolean;
    matePicked: boolean;
    timerSec: number;
  } | null;
  coopDownedSelf?: { timerSec: number; maxSec: number; rescueProgress: number } | null;
  coopDownedMate?: {
    slot: 'P1' | 'P2' | 'P3';
    timerSec: number;
    maxSec: number;
    rescueProgress: number;
    canRescueNow: boolean;
  } | null;
  coopOverloadBanner?: {
    initiatorSlot: 'P1' | 'P2' | 'P3';
    timerSec: number;
    isInitiator: boolean;
    pressedCount?: number;
    neededCount?: number;
  } | null;
  coopDualChargeP1?: number;
  coopDualChargeP2?: number;
  coopDualChargeP3?: number;
  pvpve?: {
    myWave: number;
    totalWaves: number;
    myScore: number;
    myPoints: number;
    myHp: number;
    myMaxHp: number;
    oppWave: number;
    oppScore: number;
    oppHp: number;
    oppMaxHp: number;
    oppChar: CharacterId;
    smokeSec: number;
    chaosKind: 'none' | 'haste' | 'gravity' | 'flame';
    chaosSec: number;
    myDisruptions: number;
    oppDisruptions: number;
    alertText: string | null;
  } | null;
  customStage?: {
    title: string;
    wave: number;
    totalWaves: number;
    bossPhase: boolean;
    code: string;
  } | null;
  beatSync?: {
    active: boolean;
    trackName: string;
    bpm: number;
    pulse: number;
    inWindow: boolean;
    perfectCount: number;
  } | null;
  ghostRace?: {
    active: boolean;
    label: string;
    ghostTotalSec: number;
    deltaSec: number;
    ahead: boolean;
    ghostFinished: boolean;
  } | null;
  gamepadConnected?: string | null;
  perf?: PerfTelemetry;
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
