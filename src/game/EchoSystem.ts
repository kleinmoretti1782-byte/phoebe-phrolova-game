import type { SeededRNG } from '../engine/SeededRNG';
import {
  ALL_SONATA_IDS,
  SONATA_CATALOG,
  computeSonataSetSummaries,
  getActiveFivePieceSonata,
  migrateEchoListSonatas,
  normalizeSonataId,
  smartAutoEquipSonata,
} from '../systems/EchoSonata';
import {
  MAX_ECHO_COST,
  MAX_ECHO_SLOTS,
  type EchoCost,
  type EchoId,
  type EchoInstance,
  type EchoRarity,
  type EchoStatKind,
  type EchoSubStat,
  type EchoSubStatKind,
  type SonataBonusSummary,
  type SonataId,
} from './types';

export {
  ALL_SONATA_IDS,
  SONATA_CATALOG,
  getActiveFivePieceSonata,
  migrateEchoListSonatas,
  normalizeSonataId,
  smartAutoEquipSonata,
};

export interface EchoDef {
  id: EchoId;
  name: string;
  tier: '轻波级' | '巨浪级' | '怒涛级' | '周本级';
  cost: EchoCost;
  qSkillName: string;
  qSkillDesc: string;
  cooldown: number;
  defaultSonatas: SonataId[];
  accent: string;
}

export const ECHO_DEFS: Record<EchoId, EchoDef> = {
  gulpuff: {
    id: 'gulpuff',
    name: '咕咕河豚',
    tier: '轻波级',
    cost: 1,
    qSkillName: '冰泡连吐',
    qSkillDesc: '喷射 5 枚追踪冰泡，造成伤害并减速敌人 3 秒',
    cooldown: 6.5,
    defaultSonatas: ['freezing_frost', 'moonlit_clouds', 'celestial_light'],
    accent: '#38bdf8',
  },
  chest_mimic: {
    id: 'chest_mimic',
    name: '欺诈奇藏',
    tier: '轻波级',
    cost: 1,
    qSkillName: '贪吃猛咬',
    qSkillDesc: '召唤宝箱啃咬周围敌群，额外爆出演出票与回血零食',
    cooldown: 8.5,
    defaultSonatas: ['moonlit_clouds', 'sun_sinking_eclipse', 'celestial_light'],
    accent: '#f59e0b',
  },
  prism: {
    id: 'prism',
    name: '衍射/湮灭棱镜',
    tier: '轻波级',
    cost: 1,
    qSkillName: '晶体折光盾',
    qSkillDesc: '展开折射护盾持续 4 秒，反弹碰到的敌方弹幕！',
    cooldown: 9.0,
    defaultSonatas: ['celestial_light', 'sun_sinking_eclipse', 'freezing_frost'],
    accent: '#c084fc',
  },
  hoartoise: {
    id: 'hoartoise',
    name: '寒霜陆龟',
    tier: '轻波级',
    cost: 1,
    qSkillName: '玄冰护甲',
    qSkillDesc: '获得 50% 减伤冰甲持续 4 秒并震飞周围敌人',
    cooldown: 9.5,
    defaultSonatas: ['freezing_frost', 'moonlit_clouds', 'celestial_light'],
    accent: '#7dd3fc',
  },
  cuddle_wuddle: {
    id: 'cuddle_wuddle',
    name: '巨布偶',
    tier: '巨浪级',
    cost: 3,
    qSkillName: '布偶泰山压顶',
    qSkillDesc: '召唤巨布偶狠狠砸地，超大范围击飞并高额削减共振度白条',
    cooldown: 9.0,
    defaultSonatas: ['sun_sinking_eclipse', 'freezing_frost', 'moonlit_clouds'],
    accent: '#f472b6',
  },
  diurnus_knight: {
    id: 'diurnus_knight',
    name: '幻昼骑士',
    tier: '巨浪级',
    cost: 3,
    qSkillName: '炽金圣剑三连斩',
    qSkillDesc: '朝前方斩出三道炽金剑气波，附带衍射光噪与破韧',
    cooldown: 8.0,
    defaultSonatas: ['celestial_light', 'moonlit_clouds'],
    accent: '#fbbf24',
  },
  sentry_construct: {
    id: 'sentry_construct',
    name: '异构武装',
    tier: '怒涛级',
    cost: 4,
    qSkillName: '极冰天降轰炸',
    qSkillDesc: '幻形高空俯冲轰炸，冻结大范围敌人 3 秒并重创白条',
    cooldown: 11.0,
    defaultSonatas: ['freezing_frost', 'celestial_light', 'moonlit_clouds'],
    accent: '#60a5fa',
  },
  dragon_of_dirge: {
    id: 'dragon_of_dirge',
    name: '叹息古龙',
    tier: '怒涛级',
    cost: 4,
    qSkillName: '悲恸领域',
    qSkillDesc: '在目标点张开 6 秒悲恸火环，持续灼烧并降低敌人抗性',
    cooldown: 12.0,
    defaultSonatas: ['sun_sinking_eclipse', 'moonlit_clouds'],
    accent: '#ea580c',
  },
  nightmare_hecate: {
    id: 'nightmare_hecate',
    name: '梦魇·赫卡忒',
    tier: '周本级',
    cost: 4,
    qSkillName: '彼岸旋鞭终响',
    qSkillDesc: '旋转甩鞭引爆三段彼岸花冲击波（触发弗洛洛赫卡忒强力连携！）',
    cooldown: 10.5,
    defaultSonatas: ['sun_sinking_eclipse', 'celestial_light'],
    accent: '#e11d48',
  },
  lorelei: {
    id: 'lorelei',
    name: '洛蕾莱',
    tier: '周本级',
    cost: 4,
    qSkillName: '深海潮汐咏叹',
    qSkillDesc: '召唤洛蕾莱幻影掀起大范围深海潮汐，持续水波伤害并强力减速 40%',
    cooldown: 11.0,
    defaultSonatas: ['freezing_frost', 'moonlit_clouds'],
    accent: '#38bdf8',
  },
  crownless: {
    id: 'crownless',
    name: '无冠者',
    tier: '周本级',
    cost: 4,
    qSkillName: '暗雷三连突刺',
    qSkillDesc: '化身无冠者虚影高速三连暗雷长枪突刺，附带巨额共振度破韧！',
    cooldown: 10.0,
    defaultSonatas: ['sun_sinking_eclipse', 'moonlit_clouds'],
    accent: '#a855f7',
  },
  jue: {
    id: 'jue',
    name: '岁主·角',
    tier: '周本级',
    cost: 4,
    qSkillName: '岁时雷罚降临',
    qSkillDesc: '召唤岁主·角虚影冻结周围小怪 2.5 秒并降下 5 道追踪天雷！',
    cooldown: 12.0,
    defaultSonatas: ['celestial_light', 'moonlit_clouds'],
    accent: '#fde047',
  },
};

export const SONATA_DEFS: Record<SonataId, { name: string; color: string; twoDesc: string; fiveDesc: string }> = {
  celestial_light: {
    name: SONATA_CATALOG.celestial_light.name,
    color: SONATA_CATALOG.celestial_light.color,
    twoDesc: SONATA_CATALOG.celestial_light.twoDesc,
    fiveDesc: SONATA_CATALOG.celestial_light.fiveDesc,
  },
  sun_sinking_eclipse: {
    name: SONATA_CATALOG.sun_sinking_eclipse.name,
    color: SONATA_CATALOG.sun_sinking_eclipse.color,
    twoDesc: SONATA_CATALOG.sun_sinking_eclipse.twoDesc,
    fiveDesc: SONATA_CATALOG.sun_sinking_eclipse.fiveDesc,
  },
  moonlit_clouds: {
    name: SONATA_CATALOG.moonlit_clouds.name,
    color: SONATA_CATALOG.moonlit_clouds.color,
    twoDesc: SONATA_CATALOG.moonlit_clouds.twoDesc,
    fiveDesc: SONATA_CATALOG.moonlit_clouds.fiveDesc,
  },
  freezing_frost: {
    name: SONATA_CATALOG.freezing_frost.name,
    color: SONATA_CATALOG.freezing_frost.color,
    twoDesc: SONATA_CATALOG.freezing_frost.twoDesc,
    fiveDesc: SONATA_CATALOG.freezing_frost.fiveDesc,
  },
};

export const STAT_LABELS: Record<EchoStatKind, string> = {
  critRate: '暴击率',
  critDmg: '暴击伤害',
  spectroDmg: '衍射伤害',
  havocDmg: '湮灭伤害',
  energyRegen: '共鸣效率',
};

export const SUBSTAT_LABELS: Record<EchoSubStatKind, string> = {
  critRate: '暴击率',
  critDmg: '暴击伤害',
  spectroDmg: '衍射增伤',
  havocDmg: '湮灭增伤',
  energyRegen: '共鸣效率',
  atkPct: '攻击力',
  flatDef: '小防御',
  flatHp: '小生命',
};

export const BAD_ROLL_ROASTS: string[] = [
  '“防御力拉满，准备站着挨打到明年吗？”',
  '“恭喜获得纯肉装主C，Boss 打你都嫌费力。”',
  '“两条小生命……这是在给怪做慈善吗？”',
  '“把调谐器喂给史莱姆都比这响。”',
];

export const DOUBLE_CRIT_CHEERS: string[] = [
  '“哇！双暴毕业！！菲比今晚请吃十串！”',
  '“七彩金框闪瞎眼！这下真成全息6战神了！”',
];

const SUBSTAT_SPECS: Array<{ kind: EchoSubStatKind; min: number; max: number; isPercent: boolean; weight: number }> = [
  { kind: 'critRate', min: 6, max: 11, isPercent: true, weight: 1.0 },
  { kind: 'critDmg', min: 12, max: 22, isPercent: true, weight: 1.0 },
  { kind: 'spectroDmg', min: 8, max: 14, isPercent: true, weight: 1.05 },
  { kind: 'havocDmg', min: 8, max: 14, isPercent: true, weight: 1.05 },
  { kind: 'energyRegen', min: 8, max: 13, isPercent: true, weight: 1.0 },
  { kind: 'atkPct', min: 7, max: 13, isPercent: true, weight: 1.15 },
  { kind: 'flatDef', min: 40, max: 75, isPercent: false, weight: 1.45 },
  { kind: 'flatHp', min: 320, max: 640, isPercent: false, weight: 1.45 },
];

export function tuneEchoInstance(echo: EchoInstance, rng: SeededRNG): {
  tuned: EchoInstance;
  subStats: EchoSubStat[];
  isDoubleCrit: boolean;
  isBadRoll: boolean;
} {
  const pool = [...SUBSTAT_SPECS];
  const rolled: EchoSubStat[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const totalW = pool.reduce((a, b) => a + b.weight, 0);
    let r = rng.next() * totalW;
    let pickIdx = 0;
    for (let k = 0; k < pool.length; k++) {
      r -= pool[k].weight;
      if (r <= 0) { pickIdx = k; break; }
    }
    const spec = pool.splice(pickIdx, 1)[0];
    const val = Math.round(spec.min + rng.next() * (spec.max - spec.min));
    rolled.push({ kind: spec.kind, val, isPercent: spec.isPercent });
  }
  const hasCritRate = rolled.some((s) => s.kind === 'critRate');
  const hasCritDmg = rolled.some((s) => s.kind === 'critDmg');
  const badCount = rolled.filter((s) => s.kind === 'flatDef' || s.kind === 'flatHp').length;
  const isDoubleCrit = hasCritRate && hasCritDmg;
  const isBadRoll = !isDoubleCrit && badCount >= 2;

  return {
    tuned: {
      ...echo,
      subStats: rolled,
      isDoubleCrit,
      isBadRoll,
    },
    subStats: rolled,
    isDoubleCrit,
    isBadRoll,
  };
}

/**
 * 5-to-1 Echo Fusion Furnace: high chance for 4C Boss Echoes & Shiny Echoes!
 */
export function fuseEchoesToNew(rng: SeededRNG): EchoInstance {
  const bossIds: EchoId[] = ['sentry_construct', 'dragon_of_dirge', 'nightmare_hecate', 'lorelei', 'crownless', 'jue'];
  const eliteIds: EchoId[] = ['cuddle_wuddle', 'diurnus_knight'];
  const mobIds: EchoId[] = ['gulpuff', 'chest_mimic', 'prism', 'hoartoise'];
  const roll = rng.next();
  const id = roll < 0.55 ? rng.pick(bossIds) : roll < 0.9 ? rng.pick(eliteIds) : rng.pick(mobIds);
  const shiny = rng.chance(0.22);
  const forceGold = rng.chance(0.78);
  return rollEchoInstance(id, rng, { shiny, forceGold });
}

export const ALL_ECHO_IDS = Object.keys(ECHO_DEFS) as EchoId[];

let uidSeq = 1;

export function rollEchoInstance(
  echoId: EchoId,
  rng: SeededRNG,
  opts?: { shiny?: boolean; forceGold?: boolean }
): EchoInstance {
  const def = ECHO_DEFS[echoId];
  const shiny = Boolean(opts?.shiny);
  const rarity: EchoRarity = shiny || opts?.forceGold
    ? 'gold'
    : rng.chance(0.28)
      ? 'gold'
      : rng.chance(0.65)
        ? 'purple'
        : 'blue';

  const statPool: EchoStatKind[] = ['critRate', 'critDmg', 'spectroDmg', 'havocDmg', 'energyRegen'];
  const mainStat: EchoStatKind = def.cost === 4
    ? rng.pick(['critRate', 'critDmg'] as EchoStatKind[])
    : def.cost === 3
      ? rng.pick(['spectroDmg', 'havocDmg', 'energyRegen'] as EchoStatKind[])
      : rng.pick(statPool);

  const rarityMult = rarity === 'gold' ? (shiny ? 1.3 : 1.0) : rarity === 'purple' ? 0.78 : 0.58;
  const baseVal =
    mainStat === 'critRate' ? 22 :
    mainStat === 'critDmg' ? 44 :
    mainStat === 'energyRegen' ? 32 : 30;
  const mainVal = Math.round(baseVal * (def.cost === 4 ? 1.0 : def.cost === 3 ? 0.92 : 0.65) * rarityMult);

  const sonata = rng.pick(def.defaultSonatas);
  return {
    uid: `echo_${Date.now()}_${uidSeq++}_${Math.floor(rng.next() * 999)}`,
    id: echoId,
    cost: def.cost,
    rarity,
    shiny,
    mainStat,
    mainVal,
    sonata,
  };
}

export function createStarterEchoes(richDebug = false): EchoInstance[] {
  const base: EchoInstance[] = [
    {
      uid: 'starter_diurnus',
      id: 'diurnus_knight',
      cost: 3,
      rarity: 'gold',
      shiny: false,
      mainStat: 'spectroDmg',
      mainVal: 26,
      sonata: 'celestial_light',
    },
    {
      uid: 'starter_gulpuff',
      id: 'gulpuff',
      cost: 1,
      rarity: 'blue',
      shiny: false,
      mainStat: 'energyRegen',
      mainVal: 14,
      sonata: 'celestial_light',
    },
    {
      uid: 'starter_mimic',
      id: 'chest_mimic',
      cost: 1,
      rarity: 'blue',
      shiny: false,
      mainStat: 'havocDmg',
      mainVal: 12,
      sonata: 'sun_sinking_eclipse',
    },
    {
      uid: 'starter_hoartoise',
      id: 'hoartoise',
      cost: 1,
      rarity: 'blue',
      shiny: false,
      mainStat: 'energyRegen',
      mainVal: 13,
      sonata: 'freezing_frost',
    },
  ];
  if (richDebug) {
    base.push(
      { uid: 'dbg_hecate', id: 'nightmare_hecate', cost: 4, rarity: 'gold', shiny: false, mainStat: 'critRate', mainVal: 22, sonata: 'sun_sinking_eclipse' },
      { uid: 'dbg_lorelei', id: 'lorelei', cost: 4, rarity: 'gold', shiny: false, mainStat: 'critDmg', mainVal: 44, sonata: 'freezing_frost' },
      { uid: 'dbg_crownless', id: 'crownless', cost: 4, rarity: 'gold', shiny: false, mainStat: 'critRate', mainVal: 24, sonata: 'sun_sinking_eclipse' },
      { uid: 'dbg_jue', id: 'jue', cost: 4, rarity: 'gold', shiny: true, mainStat: 'critDmg', mainVal: 48, sonata: 'celestial_light' },
      { uid: 'dbg_s1', id: 'gulpuff', cost: 1, rarity: 'blue', shiny: false, mainStat: 'energyRegen', mainVal: 12, sonata: 'moonlit_clouds' },
      { uid: 'dbg_s2', id: 'hoartoise', cost: 1, rarity: 'blue', shiny: false, mainStat: 'havocDmg', mainVal: 11, sonata: 'freezing_frost' },
      { uid: 'dbg_s3', id: 'prism', cost: 1, rarity: 'purple', shiny: false, mainStat: 'spectroDmg', mainVal: 16, sonata: 'celestial_light' },
      { uid: 'dbg_s4', id: 'chest_mimic', cost: 1, rarity: 'blue', shiny: false, mainStat: 'critDmg', mainVal: 20, sonata: 'sun_sinking_eclipse' },
      { uid: 'dbg_s5', id: 'cuddle_wuddle', cost: 3, rarity: 'purple', shiny: false, mainStat: 'havocDmg', mainVal: 21, sonata: 'sun_sinking_eclipse' },
      { uid: 'dbg_s6', id: 'hoartoise', cost: 1, rarity: 'gold', shiny: false, mainStat: 'critRate', mainVal: 15, sonata: 'celestial_light' },
    );
  }
  return base;
}

/**
 * Curated Training Arena 20-Echo Pack: 5 complete 12-COST pieces for EVERY Sonata set
 * (浮星祛暗 / 沉日劫明 / 轻云出月 / 凝夜白霜) so players can test all 4 5-piece auras & buffs in 1 click!
 */
export function createTrainingSonataEchoes(): EchoInstance[] {
  return [
    // 浮星祛暗 (4+3+3+1+1 = 12C)
    { uid: 'trn_cel_4', id: 'jue', cost: 4, rarity: 'gold', shiny: true, mainStat: 'critRate', mainVal: 26, sonata: 'celestial_light', isDoubleCrit: true, subStats: [{ kind: 'critRate', val: 10, isPercent: true }, { kind: 'critDmg', val: 20, isPercent: true }, { kind: 'spectroDmg', val: 12, isPercent: true }] },
    { uid: 'trn_cel_3a', id: 'diurnus_knight', cost: 3, rarity: 'gold', shiny: false, mainStat: 'spectroDmg', mainVal: 28, sonata: 'celestial_light' },
    { uid: 'trn_cel_3b', id: 'diurnus_knight', cost: 3, rarity: 'gold', shiny: false, mainStat: 'spectroDmg', mainVal: 26, sonata: 'celestial_light' },
    { uid: 'trn_cel_1a', id: 'prism', cost: 1, rarity: 'gold', shiny: false, mainStat: 'critDmg', mainVal: 22, sonata: 'celestial_light' },
    { uid: 'trn_cel_1b', id: 'gulpuff', cost: 1, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 18, sonata: 'celestial_light' },
    // 沉日劫明 (4+3+3+1+1 = 12C)
    { uid: 'trn_sun_4', id: 'nightmare_hecate', cost: 4, rarity: 'gold', shiny: true, mainStat: 'critDmg', mainVal: 48, sonata: 'sun_sinking_eclipse', isDoubleCrit: true, subStats: [{ kind: 'critRate', val: 10, isPercent: true }, { kind: 'critDmg', val: 21, isPercent: true }, { kind: 'havocDmg', val: 13, isPercent: true }] },
    { uid: 'trn_sun_3a', id: 'cuddle_wuddle', cost: 3, rarity: 'gold', shiny: false, mainStat: 'havocDmg', mainVal: 28, sonata: 'sun_sinking_eclipse' },
    { uid: 'trn_sun_3b', id: 'cuddle_wuddle', cost: 3, rarity: 'gold', shiny: false, mainStat: 'havocDmg', mainVal: 26, sonata: 'sun_sinking_eclipse' },
    { uid: 'trn_sun_1a', id: 'chest_mimic', cost: 1, rarity: 'gold', shiny: false, mainStat: 'critRate', mainVal: 15, sonata: 'sun_sinking_eclipse' },
    { uid: 'trn_sun_1b', id: 'prism', cost: 1, rarity: 'gold', shiny: false, mainStat: 'havocDmg', mainVal: 18, sonata: 'sun_sinking_eclipse' },
    // 轻云出月 (4+3+3+1+1 = 12C)
    { uid: 'trn_moon_4', id: 'crownless', cost: 4, rarity: 'gold', shiny: false, mainStat: 'critRate', mainVal: 24, sonata: 'moonlit_clouds' },
    { uid: 'trn_moon_3a', id: 'diurnus_knight', cost: 3, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 30, sonata: 'moonlit_clouds' },
    { uid: 'trn_moon_3b', id: 'cuddle_wuddle', cost: 3, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 28, sonata: 'moonlit_clouds' },
    { uid: 'trn_moon_1a', id: 'gulpuff', cost: 1, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 20, sonata: 'moonlit_clouds' },
    { uid: 'trn_moon_1b', id: 'chest_mimic', cost: 1, rarity: 'gold', shiny: false, mainStat: 'critDmg', mainVal: 22, sonata: 'moonlit_clouds' },
    // 凝夜白霜 (4+3+3+1+1 = 12C)
    { uid: 'trn_frz_4', id: 'lorelei', cost: 4, rarity: 'gold', shiny: true, mainStat: 'critRate', mainVal: 25, sonata: 'freezing_frost' },
    { uid: 'trn_frz_3a', id: 'cuddle_wuddle', cost: 3, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 28, sonata: 'freezing_frost' },
    { uid: 'trn_frz_3b', id: 'diurnus_knight', cost: 3, rarity: 'gold', shiny: false, mainStat: 'spectroDmg', mainVal: 26, sonata: 'freezing_frost' },
    { uid: 'trn_frz_1a', id: 'hoartoise', cost: 1, rarity: 'gold', shiny: false, mainStat: 'energyRegen', mainVal: 20, sonata: 'freezing_frost' },
    { uid: 'trn_frz_1b', id: 'gulpuff', cost: 1, rarity: 'gold', shiny: false, mainStat: 'critDmg', mainVal: 22, sonata: 'freezing_frost' },
  ];
}

export function computeSonataBonuses(equipped: EchoInstance[]): SonataBonusSummary[] {
  return computeSonataSetSummaries(equipped);
}

export function echoScore(e: EchoInstance): number {
  const rScore = e.rarity === 'gold' ? 40 : e.rarity === 'purple' ? 24 : 12;
  const sScore = e.shiny ? 25 : 0;
  const dcScore = e.isDoubleCrit ? 35 : 0;
  return rScore + sScore + dcScore + e.cost * 14 + e.mainVal;
}

/**
 * Smart optimal auto-equip aiming for classic 4+3+3+1+1 = 12 COST within 5 slots!
 */
export function smartAutoEquip(inventory: EchoInstance[]): EchoInstance[] {
  const sorted = [...inventory].sort((a, b) => echoScore(b) - echoScore(a));
  const picked: EchoInstance[] = [];
  let costUsed = 0;

  // First pass: greedy highest score respecting <= 12 COST & <= 5 slots
  for (const e of sorted) {
    if (picked.length >= MAX_ECHO_SLOTS) break;
    if (costUsed + e.cost <= MAX_ECHO_COST) {
      picked.push(e);
      costUsed += e.cost;
    }
  }
  return picked;
}

export function totalEchoCost(equipped: EchoInstance[]): number {
  return equipped.reduce((acc, e) => acc + e.cost, 0);
}
