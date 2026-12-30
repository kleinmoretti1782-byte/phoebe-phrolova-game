export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'victory'
  | 'gameover';

export type GameMode = 'standard' | 'challenge' | 'endless';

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
  | 'greedy_slime'
  | 'offkey_ghost'
  | 'charcoal_bomb'
  | 'queue_shield'
  | 'metronome_imp';

export type BossKind = 'tuba_giant' | 'charcoal_knight' | 'finale_maestro';

export type BeatJudgment = 'perfect' | 'good' | 'miss';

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
  maxHp: number; // +15 HP per rank (max 5)
  skewerRate: number; // +15% basket/skewer drop rate (max 5)
  beatBonus: number; // +15ms timing window (max 4)
  ticketMult: number; // +20% ticket gain (max 5)
  moveSpeed: number; // +5% move speed (max 4)
  critPower: number; // +12% crit dmg (max 4)
}

export interface MetaSave {
  tickets: number;
  totalRuns: number;
  totalKills: number;
  bestSurvivalSec: number;
  bestPerfectRate: number;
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
  }>;
}

export interface RunSummary {
  victory: boolean;
  endless: boolean;
  seed: string;
  mode: GameMode;
  survivalSec: number;
  level: number;
  kills: number;
  ticketsEarned: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  maxCombo: number;
  perfectRate: number;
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
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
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
  hyper: number; // 0..100
  conductor: number; // 0..100
  overdriveActive: boolean;
  overdriveRemaining: number;
  overdriveDuration: number;
  tetherDist: number;
  tetherState: 'relaxed' | 'taut' | 'danger' | 'overdrive';
  combo: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  beatPhase: number; // 0..1 within current beat
  beatIndex: number; // 0..3 within bar (3 = heavy crimson beat!)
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
  evolutionToast: EvolutionToast | null;
  rerollCost: number;
  totalMetaTickets: number;
  upgradeChoices: UpgradeChoice[];
  lockedChoiceIds: string[];
  summary: RunSummary | null;
  isEndless: boolean;
}

export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const WORLD_MARGIN = 96;
export const BPM = 124;
export const BEAT_SEC = 60 / BPM; // ~0.48387s
export const RUN_DURATION_SEC = 360; // 6 minutes
export const TETHER_TAUT_MIN = 120;
export const TETHER_TAUT_MAX = 260;
export const TETHER_YANK_DIST = 320;
