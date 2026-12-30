import type { EchoInstance, UpgradeMetaphorId } from './types';

export interface CrisisModifierDef {
  id: string;
  name: string;
  category: 'survival' | 'boss' | 'hazard';
  stars: number;
  desc: string;
}

/**
 * 12 selectable Hologram Strategy 6 Crisis Modifiers (total = 18 stars exact!)
 */
export const CRISIS_MODIFIERS: CrisisModifierDef[] = [
  // Survival & Control (7 stars)
  { id: 'parry_narrow', name: '弹反判定窗 -30%', category: 'survival', stars: 2, desc: '黄白双圈逆势回击容错收窄 30%' },
  { id: 'no_skewer', name: '禁用回血烤串', category: 'survival', stars: 2, desc: '全场不再掉落或生效烤串回复' },
  { id: 'bleed_dot', name: '每秒持续流血', category: 'survival', stars: 2, desc: '战斗中每秒流失 2 点生命（最低保留 1）' },
  { id: 'dodge_slow_cd', name: '极限闪避冷却 +40%', category: 'survival', stars: 1, desc: '闪避冷却时间提高 40%' },
  // Boss Buffs (7 stars)
  { id: 'boss_hp_up', name: 'Boss 血量 +60%', category: 'boss', stars: 2, desc: '三位阶段 Boss 生命值提升 60%' },
  { id: 'boss_aggro_up', name: 'Boss 攻击与移速 +35%', category: 'boss', stars: 2, desc: 'Boss 行动节奏与追击速度加快 35%' },
  { id: 'boss_vib_up', name: '韧性白条 +50%', category: 'boss', stars: 1, desc: 'Boss 共振度白条上限提升 50%' },
  { id: 'boss_phase2_start', name: '开局狂暴二阶段', category: 'boss', stars: 2, desc: '梦魇·赫卡忒登场即进入四连甩鞭二阶段' },
  // Extra Threats (4 stars)
  { id: 'red_cuddle_ally', name: '120级红名巨布偶协战', category: 'hazard', stars: 1, desc: 'Boss 战开场额外刷出 Lv.120 红名巨布偶' },
  { id: 'arena_fissures', name: '场地周期性喷火', category: 'hazard', stars: 1, desc: '启用第 2 幕地裂间歇喷火机关' },
  { id: 'prism_jammer', name: '属性棱镜干扰', category: 'hazard', stars: 1, desc: '每 25 秒刷出免疫单属性的棱镜干扰' },
  { id: 'echo_cd_up', name: '声骸冷却 +50%', category: 'hazard', stars: 1, desc: 'Q 键声骸主动技冷却时间 +50%' },
];

export const MAX_CRISIS_STARS = CRISIS_MODIFIERS.reduce((a, b) => a + b.stars, 0); // 18

export function calcCrisisStars(ids: string[]): number {
  const set = new Set(ids);
  return CRISIS_MODIFIERS.reduce((acc, m) => (set.has(m.id) ? acc + m.stars : acc), 0);
}

export interface TowerAffixDef {
  id: string;
  name: string;
  desc: string;
}

export const TOWER_AFFIXES: TowerAffixDef[] = [
  { id: 'spectro_haste', name: '衍射过载', desc: '衍射伤害 +45%，但敌人移速 +30%' },
  { id: 'havoc_tank', name: '湮灭狂潮', desc: '湮灭伤害 +45%，但敌人血量 +25%' },
  { id: 'parry_thunder', name: '逆势雷罚', desc: '逆势回击触发全场雷击造成 220 范围伤害！' },
  { id: 'floor_fire', name: '地裂余烬', desc: '场地启用周期性喷火地裂（敌我同伤）' },
  { id: 'crit_no_heal', name: '绝境锋芒', desc: '暴击率 +20%，但本层禁止回血烤串' },
  { id: 'regen_surge', name: '协鸣激荡', desc: '共鸣效率 +40%，敌人攻速更快' },
];

export interface HologramConfig {
  crisisIds: string[];
  metamorphIds: UpgradeMetaphorId[];
}

export interface TrainingFlags {
  infiniteHp: boolean;
  infiniteEnergy: boolean;
  fullConcerto: boolean;
  zeroEchoCd: boolean;
}

export function createDefaultTrainingFlags(): TrainingFlags {
  return {
    infiniteHp: true,
    infiniteEnergy: true,
    fullConcerto: false,
    zeroEchoCd: false,
  };
}

/**
 * Pre-tuned 12-COST Boss Rush Echo Loadout: 4C + 3C + 3C + 1C + 1C = 12 COST exact!
 */
export function createHologramPresetEchoes(): EchoInstance[] {
  return [
    {
      uid: 'holo_4c_hecate',
      id: 'nightmare_hecate',
      cost: 4,
      rarity: 'gold',
      shiny: true,
      mainStat: 'critRate',
      mainVal: 26,
      sonata: 'midnight_veil',
      isDoubleCrit: true,
      subStats: [
        { kind: 'critRate', val: 10, isPercent: true },
        { kind: 'critDmg', val: 20, isPercent: true },
        { kind: 'atkPct', val: 11, isPercent: true },
      ],
    },
    {
      uid: 'holo_3c_knight',
      id: 'diurnus_knight',
      cost: 3,
      rarity: 'gold',
      shiny: false,
      mainStat: 'spectroDmg',
      mainVal: 30,
      sonata: 'eternal_radiance',
      subStats: [
        { kind: 'critRate', val: 9, isPercent: true },
        { kind: 'spectroDmg', val: 12, isPercent: true },
        { kind: 'energyRegen', val: 11, isPercent: true },
      ],
    },
    {
      uid: 'holo_3c_cuddle',
      id: 'cuddle_wuddle',
      cost: 3,
      rarity: 'gold',
      shiny: false,
      mainStat: 'havocDmg',
      mainVal: 30,
      sonata: 'midnight_veil',
      subStats: [
        { kind: 'critDmg', val: 18, isPercent: true },
        { kind: 'havocDmg', val: 12, isPercent: true },
        { kind: 'atkPct', val: 10, isPercent: true },
      ],
    },
    {
      uid: 'holo_1c_gulpuff',
      id: 'gulpuff',
      cost: 1,
      rarity: 'gold',
      shiny: false,
      mainStat: 'energyRegen',
      mainVal: 22,
      sonata: 'moonlit_clouds',
      subStats: [
        { kind: 'energyRegen', val: 12, isPercent: true },
        { kind: 'critRate', val: 8, isPercent: true },
        { kind: 'atkPct', val: 8, isPercent: true },
      ],
    },
    {
      uid: 'holo_1c_prism',
      id: 'prism',
      cost: 1,
      rarity: 'gold',
      shiny: false,
      mainStat: 'critDmg',
      mainVal: 28,
      sonata: 'eternal_radiance',
      subStats: [
        { kind: 'critDmg', val: 17, isPercent: true },
        { kind: 'critRate', val: 8, isPercent: true },
        { kind: 'atkPct', val: 9, isPercent: true },
      ],
    },
  ];
}

export class ModeController {
  public activeCrisis = new Set<string>();
  public towerFloor = 1;
  public towerTotalStars = 0;
  public towerAffix: TowerAffixDef = TOWER_AFFIXES[0];
  public towerFloorTimeSec = 0;
  public towerChoosingDoor = false;
  public bossRushStage = 0; // 0=sentry, 1=dragon, 2=hecate
  public bossRushInterlude = 0;
  public trainingFlags: TrainingFlags = createDefaultTrainingFlags();
  public hecateDrillActive = false;
  public drillParryStreak = 0;
  public prismJammerTimer = 25;

  reset(): void {
    this.activeCrisis.clear();
    this.towerFloor = 1;
    this.towerTotalStars = 0;
    this.towerAffix = TOWER_AFFIXES[0];
    this.towerFloorTimeSec = 0;
    this.towerChoosingDoor = false;
    this.bossRushStage = 0;
    this.bossRushInterlude = 0;
    this.trainingFlags = createDefaultTrainingFlags();
    this.hecateDrillActive = false;
    this.drillParryStreak = 0;
    this.prismJammerTimer = 25;
  }

  hasCrisis(id: string): boolean {
    return this.activeCrisis.has(id);
  }
}
