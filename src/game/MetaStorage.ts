import { mapSkinId, mapWeaponId } from './CosmeticsCatalog';
import { evaluateNewAchievements } from './GachaDataBank';
import { compareStyleRank } from './StyleSystem';
import { isTouchMobileDevice } from '../utils/device';
import type { EchoId, GameSettings, MetaSave, MetaUpgrades, RunSummary, SkinId, WeaponId } from './types';

const SAVE_KEY = 'phoebe_phrolova_wuwa_v3';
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
  { key: 'maxHp', name: '加厚野餐垫', icon: '💖', desc: '开局提升双人共享最大生命值', perRank: '+18 HP / 级', maxRank: 5, baseCost: 25, costStep: 20 },
  { key: 'skewerRate', name: '烤炉火候升级', icon: '🍢', desc: '提升声骸与烤串掉落概率', perRank: '+15% 掉率 / 级', maxRank: 5, baseCost: 30, costStep: 25 },
  { key: 'beatBonus', name: '逆势校音叉', icon: '🎵', desc: '放宽黄白双圈逆势回击判定窗口', perRank: '+20ms 容错 / 级', maxRank: 4, baseCost: 35, costStep: 30 },
  { key: 'ticketMult', name: 'VIP 演票证', icon: '🎫', desc: '局内与结算获得的演出票倍率提升', perRank: '+20% 门票 / 级', maxRank: 5, baseCost: 40, costStep: 35 },
  { key: 'moveSpeed', name: '轻便小皮靴', icon: '👟', desc: '领队移速与闪避响应小幅提升', perRank: '+5% 移速 / 级', maxRank: 4, baseCost: 30, costStep: 25 },
  { key: 'critPower', name: '异相润色笔', icon: '🌺', desc: '全队暴击与逆势破韧爆发增强', perRank: '+12% 暴伤 / 级', maxRank: 4, baseCost: 40, costStep: 30 },
];

export function defaultMetaSave(): MetaSave {
  return {
    schemaVersion: 3,
    hasCompletedTutorial: false,
    tickets: 80,
    astrite: 0,
    v31GiftClaimed: false,
    bonusTuners: 0,
    pity4: 0,
    pity5: 0,
    totalPulls: 0,
    weapons: {},
    equippedWeapons: { phoebe: null, phrolova: null },
    unlockedSkins: ['phoebe_default', 'phrolova_default'],
    equippedSkins: { phoebe: 'phoebe_default', phrolova: 'phrolova_default' },
    unlockedAchievements: [],
    claimedAchievements: [],
    cumulativeStats: {
      parries: 0,
      dodges: 0,
      staggers: 0,
      doubleCrits: 0,
      badRolls: 0,
      fusions: 0,
      skewers: 0,
      echoesAbsorbed: 0,
      clears: 0,
      hecateKills: 0,
      maxStyleS: false,
      fourParryStreak: 0,
    },
    totalRuns: 0,
    totalKills: 0,
    bestSurvivalSec: 0,
    bestStyleRank: 'D',
    hologramClears: 0,
    hologramBestStars: 0,
    hologramBestTimeSec: 0,
    coopHologramBestStars: 0,
    coopHologramBestTimeSec: 0,
    towerBestFloor: 0,
    towerBestStars: 0,
    redMobKills: 0,
    upgrades: { maxHp: 0, skewerRate: 0, beatBonus: 0, ticketMult: 0, moveSpeed: 0, critPower: 0 },
    discoveredEchoes: ['diurnus_knight', 'gulpuff', 'chest_mimic'],
    discoveredShinyEchoes: [],
    defeatedBosses: [],
    highScores: [],
  };
}

export function defaultSettings(): GameSettings {
  const mobile = isTouchMobileDevice();
  return {
    forgivingBeat: false,
    audioOffsetMs: 0,
    bgmVolume: 0.55,
    sfxVolume: 0.72,
    muted: false,
    showDamageNumbers: true,
    screenShake: true,
    showComboHints: true,
    vfxQuality: mobile ? 'standard' : 'ultra',
    teammateVfxOpacity: 0.75,
    controlMode: 'auto',
  };
}

export function deepMergeMetaSave(parsed: Partial<MetaSave>): MetaSave {
  const base = defaultMetaSave();
  // Safely migrate any legacy weapon/skin IDs from earlier Milestone 5 saves!
  const migratedWeapons: Partial<Record<WeaponId, number>> = {};
  if (parsed.weapons && typeof parsed.weapons === 'object') {
    for (const [k, v] of Object.entries(parsed.weapons)) {
      const mapped = mapWeaponId(k);
      if (mapped && typeof v === 'number' && v > 0) {
        migratedWeapons[mapped] = Math.min(5, Math.max(migratedWeapons[mapped] ?? 0, v));
      }
    }
  }
  const rawSkins = Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : [];
  const migratedSkins = Array.from(
    new Set([
      'phoebe_default' as SkinId,
      'phrolova_default' as SkinId,
      ...rawSkins.map((s) => mapSkinId(s, 'phoebe_default')),
    ])
  );
  return {
    ...base,
    ...parsed,
    schemaVersion: 3,
    upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
    weapons: migratedWeapons,
    equippedWeapons: {
      phoebe: mapWeaponId(parsed.equippedWeapons?.phoebe),
      phrolova: mapWeaponId(parsed.equippedWeapons?.phrolova),
    },
    unlockedSkins: migratedSkins,
    equippedSkins: {
      phoebe: mapSkinId(parsed.equippedSkins?.phoebe, 'phoebe_default'),
      phrolova: mapSkinId(parsed.equippedSkins?.phrolova, 'phrolova_default'),
    },
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    cumulativeStats: { ...base.cumulativeStats, ...(parsed.cumulativeStats ?? {}) },
    discoveredEchoes: Array.isArray(parsed.discoveredEchoes)
      ? Array.from(new Set([...base.discoveredEchoes, ...parsed.discoveredEchoes]))
      : base.discoveredEchoes,
    discoveredShinyEchoes: Array.isArray(parsed.discoveredShinyEchoes) ? parsed.discoveredShinyEchoes : [],
    defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
    highScores: Array.isArray(parsed.highScores) ? parsed.highScores : [],
  };
}

export function loadMetaSave(): MetaSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultMetaSave();
    const merged = deepMergeMetaSave(JSON.parse(raw) as Partial<MetaSave>);
    // Catch up any achievements satisfied by migrated or previously saved stats
    const newly = evaluateNewAchievements(merged);
    if (newly.length > 0) {
      merged.unlockedAchievements = Array.from(new Set([...merged.unlockedAchievements, ...newly]));
      saveMetaSave(merged);
    }
    return merged;
  } catch {
    return defaultMetaSave();
  }
}

export function exportSaveCode(save: MetaSave): string {
  const json = JSON.stringify(save);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function importSaveCode(code: string): { ok: true; save: MetaSave } | { ok: false; error: string } {
  try {
    const clean = code.trim();
    if (!clean) return { ok: false, error: '存档码不能为空' };
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<MetaSave>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.tickets !== 'number') {
      return { ok: false, error: '存档格式校验失败' };
    }
    const merged = deepMergeMetaSave(parsed);
    saveMetaSave(merged);
    return { ok: true, save: merged };
  } catch {
    return { ok: false, error: '存档码无效或已损坏（Base64 解析失败）' };
  }
}

export function claimV31Gift(save: MetaSave): MetaSave {
  if (save.v31GiftClaimed) return save;
  const next: MetaSave = { ...save, astrite: save.astrite + 3200, v31GiftClaimed: true };
  saveMetaSave(next);
  return next;
}

export function saveMetaSave(save: MetaSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage limits
  }
}

export function recordDiscoveredEcho(save: MetaSave, echoId: EchoId, shiny: boolean): MetaSave {
  const discoveredEchoes = save.discoveredEchoes.includes(echoId)
    ? save.discoveredEchoes
    : [...save.discoveredEchoes, echoId];
  const discoveredShinyEchoes = shiny && !save.discoveredShinyEchoes.includes(echoId)
    ? [...save.discoveredShinyEchoes, echoId]
    : save.discoveredShinyEchoes;
  const next = { ...save, discoveredEchoes, discoveredShinyEchoes };
  saveMetaSave(next);
  return next;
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
  const nextBestRank = compareStyleRank(summary.bestStyleRank, save.bestStyleRank) > 0 ? summary.bestStyleRank : save.bestStyleRank;
  const next: MetaSave = {
    ...save,
    tickets: save.tickets + summary.ticketsEarned,
    astrite: save.astrite + summary.astriteEarned,
    totalRuns: save.totalRuns + 1,
    totalKills: save.totalKills + summary.kills,
    bestSurvivalSec: Math.max(save.bestSurvivalSec, summary.survivalSec),
    bestStyleRank: nextBestRank,
    hologramClears: save.hologramClears + (summary.hologramEmblem ? 1 : 0),
    hologramBestStars: summary.mode === 'hologram_rush' && summary.victory
      ? Math.max(save.hologramBestStars, summary.hologramStars ?? 0)
      : save.hologramBestStars,
    hologramBestTimeSec: summary.mode === 'hologram_rush' && summary.victory && (summary.exactTimeSec ?? 0) > 0
      ? (save.hologramBestTimeSec === 0 ? (summary.exactTimeSec ?? 0) : Math.min(save.hologramBestTimeSec, summary.exactTimeSec ?? 9999))
      : save.hologramBestTimeSec,
    coopHologramBestStars: summary.coopSummary && summary.mode === 'hologram_rush' && summary.victory
      ? Math.max(save.coopHologramBestStars ?? 0, summary.hologramStars ?? 0)
      : (save.coopHologramBestStars ?? 0),
    coopHologramBestTimeSec: summary.coopSummary && summary.mode === 'hologram_rush' && summary.victory && (summary.exactTimeSec ?? 0) > 0
      ? ((save.coopHologramBestTimeSec ?? 0) === 0 ? (summary.exactTimeSec ?? 0) : Math.min(save.coopHologramBestTimeSec, summary.exactTimeSec ?? 9999))
      : (save.coopHologramBestTimeSec ?? 0),
    towerBestFloor: summary.mode === 'tower' ? Math.max(save.towerBestFloor, summary.towerFloor ?? 0) : save.towerBestFloor,
    towerBestStars: summary.mode === 'tower' ? Math.max(save.towerBestStars, summary.towerStars ?? 0) : save.towerBestStars,
    redMobKills: save.redMobKills + summary.redMobsKilled,
    defeatedBosses: Array.from(new Set([...save.defeatedBosses, ...summary.defeatedBosses])),
    cumulativeStats: {
      ...save.cumulativeStats,
      parries: save.cumulativeStats.parries + summary.parryCount,
      dodges: save.cumulativeStats.dodges + summary.perfectDodges,
      staggers: save.cumulativeStats.staggers + summary.staggerCount,
      echoesAbsorbed: save.cumulativeStats.echoesAbsorbed + summary.echoesAbsorbed,
      clears: save.cumulativeStats.clears + (summary.victory ? 1 : 0),
      hecateKills: save.cumulativeStats.hecateKills + (summary.defeatedBosses.includes('nightmare_hecate') ? 1 : 0),
      maxStyleS: save.cumulativeStats.maxStyleS || summary.bestStyleRank === 'S' || summary.bestStyleRank === 'SSS',
    },
    highScores: [
      {
        seed: summary.seed,
        title: summary.title,
        survivalSec: Math.round(summary.survivalSec),
        kills: summary.kills,
        date: new Date().toLocaleDateString('zh-CN'),
        victory: summary.victory,
        difficulty: summary.difficulty,
        styleRank: summary.bestStyleRank,
        redKills: summary.redMobsKilled,
      },
      ...save.highScores,
    ]
      .sort((a, b) => (b.victory ? 1 : 0) - (a.victory ? 1 : 0) || b.kills - a.kills)
      .slice(0, 8),
  };
  const newly = evaluateNewAchievements(next);
  if (newly.length > 0) {
    next.unlockedAchievements = Array.from(new Set([...next.unlockedAchievements, ...newly]));
  }
  saveMetaSave(next);
  return next;
}
