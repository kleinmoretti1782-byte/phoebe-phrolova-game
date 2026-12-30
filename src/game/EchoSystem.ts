import type { SeededRNG } from '../engine/SeededRNG';
import {
  MAX_ECHO_COST,
  MAX_ECHO_SLOTS,
  type EchoCost,
  type EchoId,
  type EchoInstance,
  type EchoRarity,
  type EchoStatKind,
  type SonataBonusSummary,
  type SonataId,
} from './types';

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
    defaultSonatas: ['moonlit_clouds', 'eternal_radiance'],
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
    defaultSonatas: ['moonlit_clouds', 'midnight_veil'],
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
    defaultSonatas: ['eternal_radiance', 'midnight_veil'],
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
    defaultSonatas: ['moonlit_clouds', 'eternal_radiance'],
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
    defaultSonatas: ['midnight_veil', 'moonlit_clouds'],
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
    defaultSonatas: ['eternal_radiance', 'moonlit_clouds'],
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
    defaultSonatas: ['eternal_radiance', 'moonlit_clouds'],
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
    defaultSonatas: ['midnight_veil', 'moonlit_clouds'],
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
    defaultSonatas: ['midnight_veil', 'eternal_radiance'],
    accent: '#e11d48',
  },
};

export const SONATA_DEFS: Record<SonataId, { name: string; color: string; twoDesc: string; fiveDesc: string }> = {
  eternal_radiance: {
    name: '此间永驻之光',
    color: '#facc15',
    twoDesc: '衍射伤害 +20%',
    fiveDesc: '施加光噪时暴击率 +25%、衍射再 +30%',
  },
  midnight_veil: {
    name: '幽夜隐匿之帷',
    color: '#a855f7',
    twoDesc: '湮灭伤害 +20%',
    fiveDesc: '延奏离场释放 480% 湮灭冲击并增伤登场角色 +20%',
  },
  moonlit_clouds: {
    name: '轻云出月',
    color: '#38bdf8',
    twoDesc: '共鸣效率 +25%',
    fiveDesc: '延奏后下一位领队攻击力 +35% 持续 15 秒',
  },
};

export const STAT_LABELS: Record<EchoStatKind, string> = {
  critRate: '暴击率',
  critDmg: '暴击伤害',
  spectroDmg: '衍射伤害',
  havocDmg: '湮灭伤害',
  energyRegen: '共鸣效率',
};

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

export function createStarterEchoes(): EchoInstance[] {
  return [
    {
      uid: 'starter_diurnus',
      id: 'diurnus_knight',
      cost: 3,
      rarity: 'purple',
      shiny: false,
      mainStat: 'spectroDmg',
      mainVal: 22,
      sonata: 'eternal_radiance',
    },
    {
      uid: 'starter_gulpuff',
      id: 'gulpuff',
      cost: 1,
      rarity: 'blue',
      shiny: false,
      mainStat: 'energyRegen',
      mainVal: 14,
      sonata: 'eternal_radiance',
    },
    {
      uid: 'starter_mimic',
      id: 'chest_mimic',
      cost: 1,
      rarity: 'blue',
      shiny: false,
      mainStat: 'havocDmg',
      mainVal: 12,
      sonata: 'midnight_veil',
    },
  ];
}

export function computeSonataBonuses(equipped: EchoInstance[]): SonataBonusSummary[] {
  const counts: Record<SonataId, number> = {
    eternal_radiance: 0,
    midnight_veil: 0,
    moonlit_clouds: 0,
  };
  for (const e of equipped) {
    counts[e.sonata]++;
  }
  return (Object.keys(SONATA_DEFS) as SonataId[])
    .map((id) => ({
      id,
      name: SONATA_DEFS[id].name,
      count: counts[id],
      twoPc: counts[id] >= 2,
      fivePc: counts[id] >= 5,
      color: SONATA_DEFS[id].color,
    }))
    .filter((s) => s.count > 0);
}

export function echoScore(e: EchoInstance): number {
  const rScore = e.rarity === 'gold' ? 40 : e.rarity === 'purple' ? 24 : 12;
  const sScore = e.shiny ? 25 : 0;
  return rScore + sScore + e.cost * 14 + e.mainVal;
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
