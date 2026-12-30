import {
  SKIN_CATALOG,
  UNLOCKABLE_SKINS,
  WEAPON_CATALOG,
} from './CosmeticsCatalog';
import type { GachaPullResult, MetaSave, WeaponId } from './types';

export {
  ALL_SKIN_IDS,
  ALL_WEAPON_IDS,
  SKIN_CATALOG as SKIN_DEFS,
  UNLOCKABLE_SKINS,
  WEAPON_CATALOG as WEAPON_DEFS,
} from './CosmeticsCatalog';

export type GachaBanner = 'combined' | 'weapon' | 'skin';

// === Gacha Engine (10-pull 4★/skin pity, 30-pull 5★ hard pity, R1-R5 refine & overflow) ===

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
  };

  const fiveStarWeapons: WeaponId[] = ['luminous_hymn', 'radiant_bbq_skewer', 'lethean_elegy', 'stringmaster'];
  const fourStarWeapons: WeaponId[] = ['oceans_gift', 'augment'];
  const fiveStarSkins = UNLOCKABLE_SKINS.filter((s) => SKIN_CATALOG[s].rarity === 5);
  const fourStarSkins = UNLOCKABLE_SKINS.filter((s) => SKIN_CATALOG[s].rarity === 4);
  const results: GachaPullResult[] = [];
  let highestRarity: 4 | 5 = 4;

  const giveWeapon = (wid: WeaponId) => {
    const def = WEAPON_CATALOG[wid];
    const prev = next.weapons[wid] ?? 0;
    if (prev >= 5) {
      const refAstrite = def.rarity === 5 ? 320 : 80;
      const refTuners = def.rarity === 4 ? 1 : 0;
      next.astrite += refAstrite;
      next.bonusTuners += refTuners;
      results.push({
        kind: 'weapon',
        id: wid,
        name: def.name,
        rarity: def.rarity,
        isNew: false,
        refineLevel: 5,
        overflowAstrite: refAstrite,
        overflowTuners: refTuners || undefined,
      });
    } else {
      next.weapons[wid] = prev + 1;
      results.push({
        kind: 'weapon',
        id: wid,
        name: def.name,
        rarity: def.rarity,
        isNew: prev === 0,
        refineLevel: prev + 1,
      });
    }
  };

  const giveSkinOrFallback = (pool: typeof UNLOCKABLE_SKINS, rarity: 4 | 5) => {
    const locked = pool.filter((s) => !next.unlockedSkins.includes(s));
    if (locked.length > 0) {
      const sid = locked[Math.floor(Math.random() * locked.length)];
      next.unlockedSkins.push(sid);
      results.push({ kind: 'skin', id: sid, name: SKIN_CATALOG[sid].name, rarity, isNew: true });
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
      const skinChance = banner === 'skin' ? 0.72 : banner === 'weapon' ? 0.0 : 0.35;
      if (Math.random() < skinChance && giveSkinOrFallback(fiveStarSkins, 5)) continue;
      giveWeapon(fiveStarWeapons[Math.floor(Math.random() * fiveStarWeapons.length)]);
    } else {
      next.pity4 = 0;
      const skinChance = banner === 'skin' ? 0.65 : banner === 'weapon' ? 0.0 : 0.3;
      if (Math.random() < skinChance && giveSkinOrFallback([...fourStarSkins, ...fiveStarSkins], 4)) continue;
      giveWeapon(fourStarWeapons[Math.floor(Math.random() * fourStarWeapons.length)]);
    }
  }

  const newly = evaluateNewAchievements(next);
  if (newly.length > 0) {
    next.unlockedAchievements = Array.from(new Set([...next.unlockedAchievements, ...newly]));
  }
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
  const skinExp = Math.max(0, save.unlockedSkins.length - 2) * 50;
  const achExp = save.unlockedAchievements.length * 35;
  const totalExp = echoExp + shinyExp + weaponExp + skinExp + achExp;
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

// === 30 Memey Achievements (Event-Driven, Never Polled Per Frame!) ===

export interface AchievementDef {
  id: string;
  name: string;
  category: 'combat' | 'echo' | 'mode' | 'fun';
  icon: string;
  desc: string;
  rewardAstrite: number;
  check: (s: MetaSave) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'c_first_parry', name: '听见铛的一声了吗', category: 'combat', icon: '🛡️', desc: '累计成功触发 1 次逆势回击', rewardAstrite: 160, check: (s) => s.cumulativeStats.parries >= 1 },
  { id: 'c_parry_20', name: '铁匠铺首席学徒', category: 'combat', icon: '🔨', desc: '累计成功逆势回击 20 次', rewardAstrite: 240, check: (s) => s.cumulativeStats.parries >= 20 },
  { id: 'c_parry_100', name: '黄金双圈支配者', category: 'combat', icon: '👑', desc: '累计成功逆势回击 100 次', rewardAstrite: 480, check: (s) => s.cumulativeStats.parries >= 100 },
  { id: 'c_four_streak', name: '四连全弹反：赫卡忒克星', category: 'combat', icon: '⚔️', desc: '连续完美弹反达到 4 次', rewardAstrite: 320, check: (s) => s.cumulativeStats.fourParryStreak >= 4 },
  { id: 'c_dodge_10', name: '极限时停大师', category: 'combat', icon: '⏳', desc: '累计触发 10 次极限闪避时停', rewardAstrite: 240, check: (s) => s.cumulativeStats.dodges >= 10 },
  { id: 'c_stagger_10', name: '跪下！给爷输出！', category: 'combat', icon: '💥', desc: '累计将敌人破韧瘫痪 10 次', rewardAstrite: 240, check: (s) => s.cumulativeStats.staggers >= 10 },
  { id: 'c_style_s', name: '华丽度 S 阶演出', category: 'combat', icon: '✨', desc: '任一对局达到 S 或 SSS 评级', rewardAstrite: 240, check: (s) => s.cumulativeStats.maxStyleS },
  { id: 'c_kills_500', name: '拉古那环保清洁工', category: 'combat', icon: '🧹', desc: '累计击败 500 只声骸', rewardAstrite: 320, check: (s) => s.totalKills >= 500 },
  { id: 'e_first_absorb', name: 'F 键按冒烟了', category: 'echo', icon: '🔮', desc: '累计吸收 1 枚声骸', rewardAstrite: 160, check: (s) => s.cumulativeStats.echoesAbsorbed >= 1 },
  { id: 'e_all_9', name: '全声骸图鉴制霸', category: 'echo', icon: '📘', desc: '发现全部 9 种声骸', rewardAstrite: 480, check: (s) => s.discoveredEchoes.length >= 9 },
  { id: 'e_first_shiny', name: '欧气初现：彩虹异相', category: 'echo', icon: '🌈', desc: '收录第 1 只异相闪光声骸', rewardAstrite: 320, check: (s) => s.discoveredShinyEchoes.length >= 1 },
  { id: 'e_shiny_3', name: '异相收藏家', category: 'echo', icon: '💎', desc: '累计收录 3 种异相声骸', rewardAstrite: 480, check: (s) => s.discoveredShinyEchoes.length >= 3 },
  { id: 'e_double_crit', name: '双暴毕业欧皇', category: 'echo', icon: '🎰', desc: '调谐开出 1 枚暴击+爆伤双暴声骸', rewardAstrite: 320, check: (s) => s.cumulativeStats.doubleCrits >= 1 },
  { id: 'e_bad_roll', name: '三条小防御：留着过年？', category: 'echo', icon: '💀', desc: '调谐歪出 1 次高防/高血词条', rewardAstrite: 160, check: (s) => s.cumulativeStats.badRolls >= 1 },
  { id: 'e_fuse_1', name: '炼金炉启动！', category: 'echo', icon: '🔥', desc: '完成 1 次 5 合 1 声骸融合', rewardAstrite: 160, check: (s) => s.cumulativeStats.fusions >= 1 },
  { id: 'e_fuse_5', name: '废胚粉碎机', category: 'echo', icon: '♻️', desc: '累计完成 5 次 5 合 1 融合', rewardAstrite: 320, check: (s) => s.cumulativeStats.fusions >= 5 },
  { id: 'm_first_run', name: '初入拉古那野餐', category: 'mode', icon: '🧺', desc: '完成 1 局任意模式结算', rewardAstrite: 160, check: (s) => s.totalRuns >= 1 },
  { id: 'm_clear_1', name: '拉古那协奏冠军', category: 'mode', icon: '🏆', desc: '通关 1 次声骸潮或全息模式', rewardAstrite: 320, check: (s) => s.cumulativeStats.clears >= 1 },
  { id: 'm_red_1', name: '屠红名战神', category: 'mode', icon: '☠️', desc: '斩杀 1 只 120 级红名高危精英', rewardAstrite: 320, check: (s) => s.redMobKills >= 1 },
  { id: 'm_red_5', name: '红名收割机', category: 'mode', icon: '🩸', desc: '累计斩杀 5 只 120 级红名怪', rewardAstrite: 480, check: (s) => s.redMobKills >= 5 },
  { id: 'm_hecate', name: '梦魇终曲', category: 'mode', icon: '🎭', desc: '击败终极 Boss 梦魇·赫卡忒', rewardAstrite: 320, check: (s) => s.cumulativeStats.hecateKills >= 1 },
  { id: 'm_holo_6', name: '全息六阶挑战者', category: 'mode', icon: '🌟', desc: '全息战略六阶通关 ≥6 星', rewardAstrite: 320, check: (s) => s.hologramBestStars >= 6 },
  { id: 'm_holo_18', name: '全息18星登神', category: 'mode', icon: '🔱', desc: '全息战略六阶满星 18★ 通关', rewardAstrite: 800, check: (s) => s.hologramBestStars >= 18 },
  { id: 'm_tower_10', name: '深塔10层突破', category: 'mode', icon: '🗼', desc: '逆境深塔抵达第 10 层', rewardAstrite: 480, check: (s) => s.towerBestFloor >= 10 },
  { id: 'f_first_pull', name: '星声闪耀的一刻', category: 'fun', icon: '🌠', desc: '完成 1 次星声唤取', rewardAstrite: 160, check: (s) => s.totalPulls >= 1 },
  { id: 'f_ten_pull', name: '十连出金玄学', category: 'fun', icon: '🎉', desc: '累计唤取达到 10 抽', rewardAstrite: 240, check: (s) => s.totalPulls >= 10 },
  { id: 'f_five_star', name: '专武共鸣者', category: 'fun', icon: '🪄', desc: '持有任意 1 把五星武器', rewardAstrite: 320, check: (s) => (['luminous_hymn', 'radiant_bbq_skewer', 'lethean_elegy', 'stringmaster'] as WeaponId[]).some((w) => (s.weapons[w] ?? 0) >= 1) },
  { id: 'f_skin', name: '舞台换装秀', category: 'fun', icon: '👗', desc: '解锁任意 1 套角色限定涂装', rewardAstrite: 240, check: (s) => s.unlockedSkins.length >= 3 },
  { id: 'f_skewer', name: '菲比烤串大胃王', category: 'fun', icon: '🍢', desc: '累计捡起 10 份烤串', rewardAstrite: 160, check: (s) => s.cumulativeStats.skewers >= 10 },
  { id: 'f_databank_10', name: '共鸣学者 Lv.10', category: 'fun', icon: '📚', desc: '数据坞等级达到 Lv.10', rewardAstrite: 480, check: (s) => computeDataBank(s).level >= 10 },
];

export function evaluateNewAchievements(save: MetaSave): string[] {
  const newly: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!save.unlockedAchievements.includes(a.id) && a.check(save)) {
      newly.push(a.id);
    }
  }
  return newly;
}
