import { compareStyleRank } from './StyleSystem';
import type { GameSettings, MetaSave, MetaUpgrades, RunSummary } from './types';

const SAVE_KEY = 'phoebe_phrolova_meta_v1';
const SETTINGS_KEY = 'phoebe_phrolova_settings_v1';

export interface MetaUpgradeDef {
  key: keyof MetaUpgrades;
  name: string;
  icon: string;
  desc: string;
  perRank: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
}

export const META_UPGRADE_DEFS: MetaUpgradeDef[] = [
  {
    key: 'maxHp',
    name: '加厚野餐垫',
    icon: '💖',
    desc: '开局提升双人最大生命值',
    perRank: '+15 HP / 级',
    maxRank: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    key: 'skewerRate',
    name: '烤炉火候升级',
    icon: '🍢',
    desc: '提升补给箱与抢点奖励额外产出率',
    perRank: '+15% 掉率 / 级',
    maxRank: 5,
    baseCost: 30,
    costStep: 25,
  },
  {
    key: 'beatBonus',
    name: '校音叉共鸣',
    icon: '🎵',
    desc: '永久放宽节拍弹反 Perfect/Good 判定窗口',
    perRank: '+15ms 容错 / 级',
    maxRank: 4,
    baseCost: 35,
    costStep: 30,
  },
  {
    key: 'ticketMult',
    name: 'VIP 黄牛证',
    icon: '🎫',
    desc: '局内与结算获得的演出票倍率提升',
    perRank: '+20% 门票 / 级',
    maxRank: 5,
    baseCost: 40,
    costStep: 35,
  },
  {
    key: 'moveSpeed',
    name: '轻便小皮靴',
    icon: '👟',
    desc: '菲比移速与画圈灵活性提升',
    perRank: '+5% 移速 / 级',
    maxRank: 4,
    baseCost: 30,
    costStep: 25,
  },
  {
    key: 'critPower',
    name: '红花润色笔',
    icon: '🌺',
    desc: '全队暴击、弹反与画圈绞杀爆发增强',
    perRank: '+12% 暴伤 / 级',
    maxRank: 4,
    baseCost: 40,
    costStep: 30,
  },
];

export function defaultMetaSave(): MetaSave {
  return {
    tickets: 60,
    totalRuns: 0,
    totalKills: 0,
    bestSurvivalSec: 0,
    bestPerfectRate: 0,
    bestStyleRank: 'D',
    despairClears: 0,
    upgrades: {
      maxHp: 0,
      skewerRate: 0,
      beatBonus: 0,
      ticketMult: 0,
      moveSpeed: 0,
      critPower: 0,
    },
    unlockedWeapons: ['roast_skewer', 'spider_lily'],
    unlockedEvolutions: [],
    unlockedRelics: [],
    defeatedBosses: [],
    unlockedEmotes: [
      'phoebe_0', 'phoebe_1', 'phoebe_2', 'phoebe_3', 'phoebe_4', 'phoebe_5',
      'phrolova_0', 'phrolova_1', 'phrolova_2', 'phrolova_3', 'phrolova_4', 'phrolova_5',
    ],
    highScores: [],
  };
}

export function defaultSettings(): GameSettings {
  return {
    forgivingBeat: false,
    audioOffsetMs: 0,
    bgmVolume: 0.55,
    sfxVolume: 0.72,
    muted: false,
    showDamageNumbers: true,
    screenShake: true,
  };
}

export function loadMetaSave(): MetaSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultMetaSave();
    const parsed = JSON.parse(raw) as Partial<MetaSave>;
    const base = defaultMetaSave();
    return {
      ...base,
      ...parsed,
      bestStyleRank: parsed.bestStyleRank ?? 'D',
      despairClears: parsed.despairClears ?? 0,
      upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
        ? Array.from(new Set([...base.unlockedWeapons, ...parsed.unlockedWeapons]))
        : base.unlockedWeapons,
      unlockedEvolutions: Array.isArray(parsed.unlockedEvolutions) ? parsed.unlockedEvolutions : [],
      unlockedRelics: Array.isArray(parsed.unlockedRelics) ? parsed.unlockedRelics : [],
      defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
      unlockedEmotes: base.unlockedEmotes,
      highScores: Array.isArray(parsed.highScores) ? parsed.highScores : [],
    };
  } catch {
    return defaultMetaSave();
  }
}

export function saveMetaSave(save: MetaSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    return { ...defaultSettings(), ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getUpgradeCost(def: MetaUpgradeDef, currentRank: number): number {
  return def.baseCost + currentRank * def.costStep;
}

export function applyRunToMeta(save: MetaSave, summary: RunSummary): MetaSave {
  const nextBestRank =
    compareStyleRank(summary.bestStyleRank, save.bestStyleRank) > 0
      ? summary.bestStyleRank
      : save.bestStyleRank;
  const next: MetaSave = {
    ...save,
    tickets: save.tickets + summary.ticketsEarned,
    totalRuns: save.totalRuns + 1,
    totalKills: save.totalKills + summary.kills,
    bestSurvivalSec: Math.max(save.bestSurvivalSec, summary.survivalSec),
    bestPerfectRate: Math.max(save.bestPerfectRate, summary.perfectRate),
    bestStyleRank: nextBestRank,
    despairClears: save.despairClears + (summary.despairEmblem ? 1 : 0),
    unlockedWeapons: Array.from(
      new Set([...save.unlockedWeapons, ...summary.weapons.map((w) => w.id)])
    ),
    unlockedEvolutions: Array.from(new Set([...save.unlockedEvolutions, ...summary.evolutions])),
    unlockedRelics: Array.from(new Set([...save.unlockedRelics, ...summary.relics.map((r) => r.id)])),
    defeatedBosses: Array.from(new Set([...save.defeatedBosses, ...summary.defeatedBosses])),
    highScores: [
      {
        seed: summary.seed,
        title: summary.title,
        survivalSec: Math.round(summary.survivalSec),
        kills: summary.kills,
        perfectRate: summary.perfectRate,
        date: new Date().toLocaleDateString('zh-CN'),
        victory: summary.victory,
        difficulty: summary.difficulty,
        styleRank: summary.bestStyleRank,
      },
      ...save.highScores,
    ]
      .sort((a, b) => (b.victory ? 1 : 0) - (a.victory ? 1 : 0) || b.kills - a.kills)
      .slice(0, 8),
  };
  saveMetaSave(next);
  return next;
}
