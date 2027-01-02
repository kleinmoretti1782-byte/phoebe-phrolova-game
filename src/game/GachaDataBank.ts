import {
  SKIN_CATALOG,
  UNLOCKABLE_SKINS,
  WEAPON_CATALOG,
} from './CosmeticsCatalog';
import {
  ACHIEVEMENTS_50,
  ACHIEVEMENT_MAP,
  DYNAMIC_TITLES,
  DYNAMIC_TITLE_MAP,
  evaluateNewAchievements50,
  getUnlockedTitleIds,
  type AchievementDef,
} from '../systems/Achievements';
import type { CharacterId, GachaPullResult, MetaSave, WeaponId } from './types';

export {
  ALL_SKIN_IDS,
  ALL_WEAPON_IDS,
  SKIN_CATALOG as SKIN_DEFS,
  UNLOCKABLE_SKINS,
  WEAPON_CATALOG as WEAPON_DEFS,
} from './CosmeticsCatalog';

export {
  ACHIEVEMENTS_50 as ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  DYNAMIC_TITLES,
  DYNAMIC_TITLE_MAP,
  evaluateNewAchievements50 as evaluateNewAchievements,
  getUnlockedTitleIds,
  type AchievementDef,
};

export type GachaBanner = 'combined' | 'weapon' | 'skin';

// === Gacha Engine (10-pull 4★/skin pity, 30-pull 5★ hard pity, R1-R5 refine + Duplicate Waveband Conversion!) ===

export function performGachaPulls(
  save: MetaSave,
  count: 1 | 10,
  banner: GachaBanner = 'combined'
): {
  nextSave: MetaSave;
  results: GachaPullResult[];
  highestRarity: 4 | 5;
} {
  const cost = count * 160;
  if (save.astrite < cost) return { nextSave: save, results: [], highestRarity: 4 };

  const next: MetaSave = {
    ...save,
    astrite: save.astrite - cost,
    totalPulls: save.totalPulls + count,
    weapons: { ...save.weapons },
    unlockedSkins: [...save.unlockedSkins],
    resonanceWavebands: {
      phoebe: save.resonanceWavebands?.phoebe ?? 0,
      phrolova: save.resonanceWavebands?.phrolova ?? 0,
      zani: save.resonanceWavebands?.zani ?? 0,
      shorekeeper: save.resonanceWavebands?.shorekeeper ?? 0,
    },
  };

  const fiveStarWeapons: WeaponId[] = ['luminous_hymn', 'radiant_bbq_skewer', 'lethean_elegy', 'stringmaster', 'blazing_justice', 'stellar_symphony'];
  const fourStarWeapons: WeaponId[] = ['oceans_gift', 'augment'];
  const fiveStarSkins = UNLOCKABLE_SKINS.filter((s) => SKIN_CATALOG[s].rarity === 5);
  const fourStarSkins = UNLOCKABLE_SKINS.filter((s) => SKIN_CATALOG[s].rarity === 4);
  const results: GachaPullResult[] = [];
  let highestRarity: 4 | 5 = 4;

  const addWaveband = (char: CharacterId, amt = 1) => {
    next.resonanceWavebands[char] = (next.resonanceWavebands[char] ?? 0) + amt;
  };

  const giveWeapon = (wid: WeaponId) => {
    const def = WEAPON_CATALOG[wid];
    const prev = next.weapons[wid] ?? 0;
    if (prev >= 5) {
      const refAstrite = def.rarity === 5 ? 320 : 80;
      const refTuners = def.rarity === 4 ? 1 : 0;
      next.astrite += refAstrite;
      next.bonusTuners += refTuners;
      const wb = def.rarity === 5 ? 1 : 0;
      if (wb > 0) addWaveband(def.char, wb);
      results.push({
        kind: 'weapon',
        id: wid,
        name: def.name,
        rarity: def.rarity,
        isNew: false,
        refineLevel: 5,
        overflowAstrite: refAstrite,
        overflowTuners: refTuners || undefined,
        wavebandChar: wb > 0 ? def.char : undefined,
        wavebandCount: wb || undefined,
      });
    } else {
      next.weapons[wid] = prev + 1;
      // Duplicate 5★ weapon pulls also yield +1 Resonance Waveband for its character!
      const wb = def.rarity === 5 && prev >= 1 ? 1 : 0;
      if (wb > 0) addWaveband(def.char, wb);
      results.push({
        kind: 'weapon',
        id: wid,
        name: def.name,
        rarity: def.rarity,
        isNew: prev === 0,
        refineLevel: prev + 1,
        wavebandChar: wb > 0 ? def.char : undefined,
        wavebandCount: wb || undefined,
      });
    }
  };

  const giveSkin = (pool: typeof UNLOCKABLE_SKINS, rarity: 4 | 5) => {
    const locked = pool.filter((s) => !next.unlockedSkins.includes(s));
    if (locked.length > 0) {
      const sid = locked[Math.floor(Math.random() * locked.length)];
      next.unlockedSkins.push(sid);
      results.push({ kind: 'skin', id: sid, name: SKIN_CATALOG[sid].name, rarity, isNew: true });
      return true;
    }
    // Already own all skins in pool -> duplicate limited skin automatically converts into +1 Resonance Waveband!
    if (pool.length > 0) {
      const sid = pool[Math.floor(Math.random() * pool.length)];
      const def = SKIN_CATALOG[sid];
      addWaveband(def.char, 1);
      results.push({
        kind: 'skin',
        id: sid,
        name: def.name,
        rarity,
        isNew: false,
        wavebandChar: def.char,
        wavebandCount: 1,
      });
      return true;
    }
    return false;
  };

  for (let i = 0; i < count; i++) {
    next.pity4 += 1;
    next.pity5 += 1;

    const hit5 = next.pity5 >= 30 || Math.random() < 0.055;
    if (hit5) {
      next.pity5 = 0;
      next.pity4 = 0;
      highestRarity = 5;
      const skinChance = banner === 'skin' ? 0.78 : banner === 'weapon' ? 0.0 : 0.38;
      if (Math.random() < skinChance && giveSkin(fiveStarSkins, 5)) continue;
      giveWeapon(fiveStarWeapons[Math.floor(Math.random() * fiveStarWeapons.length)]);
    } else {
      next.pity4 = 0;
      const skinChance = banner === 'skin' ? 0.72 : banner === 'weapon' ? 0.0 : 0.32;
      if (Math.random() < skinChance && giveSkin([...fourStarSkins, ...fiveStarSkins], 4)) continue;
      giveWeapon(fourStarWeapons[Math.floor(Math.random() * fourStarWeapons.length)]);
    }
  }

  const newly = evaluateNewAchievements50(next);
  if (newly.length > 0) {
    next.unlockedAchievements = Array.from(new Set([...next.unlockedAchievements, ...newly]));
  }
  next.unlockedTitles = getUnlockedTitleIds(next);
  return { nextSave: next, results, highestRarity };
}

// === Data Bank Lv.1 ~ Lv.20 ===

export interface DataBankInfo {
  level: number;
  exp: number;
  nextExp: number;
  goldBonusPct: number;
  shinyBonusPct: number;
  starterBonusTuners: number;
  titleBadge: string | null;
  titleColor: string;
}

export function computeDataBank(save: MetaSave): DataBankInfo {
  const echoExp = save.discoveredEchoes.length * 40;
  const shinyExp = save.discoveredShinyEchoes.length * 70;
  const weaponExp = Object.keys(save.weapons).length * 45;
  const skinExp = Math.max(0, save.unlockedSkins.length - 4) * 50;
  const achExp = save.unlockedAchievements.length * 35;
  const chainExp = Object.values(save.resonanceChains ?? {}).reduce((a, b) => a + b * 25, 0);
  const totalExp = echoExp + shinyExp + weaponExp + skinExp + achExp + chainExp;
  const level = Math.min(20, Math.max(1, 1 + Math.floor(totalExp / 100)));
  const exp = totalExp % 100;
  const titleBadge = level >= 20 ? '👑 声骸收集大师' : level >= 10 ? '✦ 共鸣学者' : null;
  const titleColor = level >= 20 ? '#d97706' : '#0284c7';
  return {
    level,
    exp,
    nextExp: 100,
    goldBonusPct: level * 2,
    shinyBonusPct: Math.floor(level * 0.8),
    starterBonusTuners: Math.floor(level / 4),
    titleBadge,
    titleColor,
  };
}
