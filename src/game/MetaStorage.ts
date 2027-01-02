import { mapSkinId, mapWeaponId } from './CosmeticsCatalog';
import { evaluateNewAchievements, getUnlockedTitleIds } from './GachaDataBank';
import { compareStyleRank } from './StyleSystem';
import { isTouchMobileDevice } from '../utils/device';
import { WAVEBAND_EXCHANGE_ASTRITE } from '../systems/ResonanceChain';
import { DYNAMIC_TITLE_MAP } from '../systems/Achievements';
import { normalizeSonataId } from '../systems/EchoSonata';
import type { CharacterId, EchoId, GameSettings, MetaSave, MetaUpgrades, RunSummary, SkinId, SonataId, WeaponId } from './types';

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
    schemaVersion: 5,
    hasCompletedTutorial: false,
    tickets: 80,
    astrite: 0,
    v31GiftClaimed: false,
    bonusTuners: 0,
    pity4: 0,
    pity5: 0,
    totalPulls: 0,
    weapons: {},
    equippedWeapons: { phoebe: null, phrolova: null, zani: null, shorekeeper: null },
    unlockedSkins: ['phoebe_default', 'phrolova_default', 'zani_default', 'shorekeeper_default'],
    equippedSkins: {
      phoebe: 'phoebe_default',
      phrolova: 'phrolova_default',
      zani: 'zani_default',
      shorekeeper: 'shorekeeper_default',
    },
    squadRoster: ['phoebe', 'zani', 'shorekeeper'],
    resonanceChains: { phoebe: 0, phrolova: 0, zani: 0, shorekeeper: 0 },
    resonanceWavebands: { phoebe: 0, phrolova: 0, zani: 0, shorekeeper: 0 },
    unlockedTitles: [],
    equippedTitleId: null,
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
      trainingVisits: 0,
      crownlessFiveParry: false,
      maxRunQuickSwaps: 0,
      maxSingleHit: 0,
      staggeredBossIds: [],
      seenIllusiveEventIds: [],
      maxIllusiveGoldRelics: 0,
      visitedMapIds: [],
      activatedSonata5Ids: [],
      coopMatches: 0,
      coopRescues: 0,
      coopOverloads: 0,
      coopIllusiveRuns: 0,
      coopTwinHeroes: false,
      coopEmotesSent: 0,
      skewerOrFireworkBossKill: false,
    },
    totalRuns: 0,
    totalKills: 0,
    bestSurvivalSec: 0,
    bestStyleRank: 'D',
    hologramClears: 0,
    hologramBestStars: 0,
    hologramBestTimeSec: 0,
    hologramBossRecords: {},
    finaleRushClears: 0,
    finaleRushBestTimeSec: 0,
    coopFinaleRushBestTimeSec: 0,
    illusiveClears: 0,
    illusiveBestFloor: 0,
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
    showPerfMonitor: false,
    vfxQuality: mobile ? 'standard' : 'ultra',
    teammateVfxOpacity: 0.75,
    controlMode: 'auto',
    gamepadVibration: true,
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
      'zani_default' as SkinId,
      'shorekeeper_default' as SkinId,
      ...rawSkins.map((s) => mapSkinId(s, 'phoebe_default')),
    ])
  );
  const validChars = new Set<CharacterId>(['phoebe', 'phrolova', 'zani', 'shorekeeper']);
  const rawSquad = Array.isArray(parsed.squadRoster)
    ? Array.from(new Set(parsed.squadRoster.filter((c): c is CharacterId => validChars.has(c as CharacterId))))
    : [];
  const finalSquad: CharacterId[] = rawSquad.length === 3 ? rawSquad : [...base.squadRoster];
  const clampChain = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(6, Math.floor(v))) : 0);
  const clampBand = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  const rawSonatas = Array.isArray(parsed.cumulativeStats?.activatedSonata5Ids)
    ? Array.from(new Set(parsed.cumulativeStats!.activatedSonata5Ids.map((s) => normalizeSonataId(s))))
    : [];
  const mergedBase: MetaSave = {
    ...base,
    ...parsed,
    schemaVersion: 5,
    upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
    weapons: migratedWeapons,
    equippedWeapons: {
      phoebe: mapWeaponId(parsed.equippedWeapons?.phoebe),
      phrolova: mapWeaponId(parsed.equippedWeapons?.phrolova),
      zani: mapWeaponId(parsed.equippedWeapons?.zani),
      shorekeeper: mapWeaponId(parsed.equippedWeapons?.shorekeeper),
    },
    unlockedSkins: migratedSkins,
    equippedSkins: {
      phoebe: mapSkinId(parsed.equippedSkins?.phoebe, 'phoebe_default'),
      phrolova: mapSkinId(parsed.equippedSkins?.phrolova, 'phrolova_default'),
      zani: mapSkinId(parsed.equippedSkins?.zani, 'zani_default'),
      shorekeeper: mapSkinId(parsed.equippedSkins?.shorekeeper, 'shorekeeper_default'),
    },
    resonanceChains: {
      phoebe: clampChain(parsed.resonanceChains?.phoebe),
      phrolova: clampChain(parsed.resonanceChains?.phrolova),
      zani: clampChain(parsed.resonanceChains?.zani),
      shorekeeper: clampChain(parsed.resonanceChains?.shorekeeper),
    },
    resonanceWavebands: {
      phoebe: clampBand(parsed.resonanceWavebands?.phoebe),
      phrolova: clampBand(parsed.resonanceWavebands?.phrolova),
      zani: clampBand(parsed.resonanceWavebands?.zani),
      shorekeeper: clampBand(parsed.resonanceWavebands?.shorekeeper),
    },
    unlockedTitles: Array.isArray(parsed.unlockedTitles) ? parsed.unlockedTitles.filter((t) => Boolean(DYNAMIC_TITLE_MAP[t])) : [],
    equippedTitleId: parsed.equippedTitleId && DYNAMIC_TITLE_MAP[parsed.equippedTitleId] ? parsed.equippedTitleId : null,
    hologramBossRecords: { ...(parsed.hologramBossRecords ?? {}) },
    finaleRushClears: typeof parsed.finaleRushClears === 'number' ? parsed.finaleRushClears : 0,
    finaleRushBestTimeSec: typeof parsed.finaleRushBestTimeSec === 'number' ? parsed.finaleRushBestTimeSec : 0,
    coopFinaleRushBestTimeSec: typeof parsed.coopFinaleRushBestTimeSec === 'number' ? parsed.coopFinaleRushBestTimeSec : 0,
    illusiveClears: typeof parsed.illusiveClears === 'number' ? parsed.illusiveClears : 0,
    illusiveBestFloor: typeof parsed.illusiveBestFloor === 'number' ? parsed.illusiveBestFloor : 0,
    squadRoster: finalSquad,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    cumulativeStats: {
      ...base.cumulativeStats,
      ...(parsed.cumulativeStats ?? {}),
      activatedSonata5Ids: rawSonatas as SonataId[],
      staggeredBossIds: Array.isArray(parsed.cumulativeStats?.staggeredBossIds) ? parsed.cumulativeStats!.staggeredBossIds : [],
      seenIllusiveEventIds: Array.isArray(parsed.cumulativeStats?.seenIllusiveEventIds) ? parsed.cumulativeStats!.seenIllusiveEventIds : [],
      visitedMapIds: Array.isArray(parsed.cumulativeStats?.visitedMapIds) ? parsed.cumulativeStats!.visitedMapIds : [],
    },
    discoveredEchoes: Array.isArray(parsed.discoveredEchoes)
      ? Array.from(new Set([...base.discoveredEchoes, ...parsed.discoveredEchoes]))
      : base.discoveredEchoes,
    discoveredShinyEchoes: Array.isArray(parsed.discoveredShinyEchoes) ? parsed.discoveredShinyEchoes : [],
    defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
    highScores: Array.isArray(parsed.highScores) ? parsed.highScores : [],
  };
  mergedBase.unlockedTitles = getUnlockedTitleIds(mergedBase);
  if (mergedBase.equippedTitleId && !mergedBase.unlockedTitles.includes(mergedBase.equippedTitleId)) {
    mergedBase.equippedTitleId = null;
  }
  return mergedBase;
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
    hologramBestGhostCode: summary.mode === 'hologram_rush' && summary.victory && summary.ghostCode
      ? summary.ghostCode
      : save.hologramBestGhostCode,
    pvpveWins: (save.pvpveWins ?? 0) + (summary.mode === 'pvpve_race' && summary.victory ? 1 : 0),
    customStagesCleared: (save.customStagesCleared ?? 0) + (summary.mode === 'custom_stage' && summary.victory ? 1 : 0),
    hologramBossRecords: (() => {
      const prevRecs = { ...(save.hologramBossRecords ?? {}) };
      if (summary.mode === 'hologram_rush' && summary.victory && summary.hologramTargetBoss && summary.hologramTargetBoss !== 'classic_trio') {
        const bid = summary.hologramTargetBoss;
        const cur = prevRecs[bid];
        const t = summary.exactTimeSec ?? summary.survivalSec;
        const st = summary.hologramStars ?? 0;
        const isFaster = !cur || cur.bestTimeSec === 0 || t <= cur.bestTimeSec;
        prevRecs[bid] = {
          stars: Math.max(cur?.stars ?? 0, st),
          bestTimeSec: cur && cur.bestTimeSec > 0 ? Math.min(cur.bestTimeSec, t) : t,
          ghostCode: isFaster && summary.ghostCode ? summary.ghostCode : cur?.ghostCode,
        };
      }
      return prevRecs;
    })(),
    finaleRushClears: (save.finaleRushClears ?? 0) + (summary.mode === 'finale_rush' && summary.victory ? 1 : 0),
    finaleRushBestTimeSec:
      summary.mode === 'finale_rush' && summary.victory && (summary.exactTimeSec ?? 0) > 0
        ? ((save.finaleRushBestTimeSec ?? 0) === 0
            ? (summary.exactTimeSec ?? 0)
            : Math.min(save.finaleRushBestTimeSec ?? 9999, summary.exactTimeSec ?? 9999))
        : (save.finaleRushBestTimeSec ?? 0),
    coopFinaleRushBestTimeSec:
      summary.coopSummary && summary.mode === 'finale_rush' && summary.victory && (summary.exactTimeSec ?? 0) > 0
        ? ((save.coopFinaleRushBestTimeSec ?? 0) === 0
            ? (summary.exactTimeSec ?? 0)
            : Math.min(save.coopFinaleRushBestTimeSec ?? 9999, summary.exactTimeSec ?? 9999))
        : (save.coopFinaleRushBestTimeSec ?? 0),
    illusiveClears: (save.illusiveClears ?? 0) + (summary.mode === 'illusive' && summary.victory ? 1 : 0),
    illusiveBestFloor:
      summary.mode === 'illusive'
        ? Math.max(save.illusiveBestFloor ?? 0, summary.illusiveFloorReached ?? 0)
        : (save.illusiveBestFloor ?? 0),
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
  next.unlockedTitles = getUnlockedTitleIds(next);
  saveMetaSave(next);
  return next;
}

export function unlockNextResonanceNode(save: MetaSave, char: CharacterId): MetaSave {
  const cur = save.resonanceChains[char] ?? 0;
  const bands = save.resonanceWavebands[char] ?? 0;
  if (cur >= 6 || bands < 1) return save;
  const next: MetaSave = {
    ...save,
    resonanceChains: { ...save.resonanceChains, [char]: cur + 1 },
    resonanceWavebands: { ...save.resonanceWavebands, [char]: bands - 1 },
  };
  const newly = evaluateNewAchievements(next);
  if (newly.length > 0) {
    next.unlockedAchievements = Array.from(new Set([...next.unlockedAchievements, ...newly]));
  }
  next.unlockedTitles = getUnlockedTitleIds(next);
  saveMetaSave(next);
  return next;
}

export function exchangeAstriteForWaveband(save: MetaSave, char: CharacterId): MetaSave {
  if (save.astrite < WAVEBAND_EXCHANGE_ASTRITE) return save;
  const next: MetaSave = {
    ...save,
    astrite: save.astrite - WAVEBAND_EXCHANGE_ASTRITE,
    resonanceWavebands: {
      ...save.resonanceWavebands,
      [char]: (save.resonanceWavebands[char] ?? 0) + 1,
    },
  };
  saveMetaSave(next);
  return next;
}

export function equipDynamicTitle(save: MetaSave, titleId: string | null): MetaSave {
  const unlocked = getUnlockedTitleIds(save);
  if (titleId !== null && !unlocked.includes(titleId)) return save;
  const next: MetaSave = {
    ...save,
    unlockedTitles: unlocked,
    equippedTitleId: titleId,
  };
  saveMetaSave(next);
  return next;
}
