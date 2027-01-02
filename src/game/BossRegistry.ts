import type { BossActionId, BossActionPose } from '../engine/ActionSpriteManager';
import type { SelectableMapId } from './MapRegistry';
import type { BiomeStage, BossId, EchoCost, EchoId } from './types';

export type BossBehaviorTag =
  | 'sweeping_laser'
  | 'frost_zone'
  | 'bullet_ring'
  | 'lamentation_fire'
  | 'sky_dive_spikes'
  | 'whip_parry_chain'
  | 'petal_bombs'
  | 'lorelei_day_night'
  | 'lorelei_bubble_barrage'
  | 'lorelei_tidal_vortex'
  | 'crownless_five_parry'
  | 'crownless_shadow_backstab'
  | 'jue_time_stasis'
  | 'jue_thunder_breath'
  | 'jue_lightning_storm';

export interface BossDefinition {
  id: BossId;
  echoId: EchoId;
  actionId: BossActionId;
  name: string;
  subtitle: string;
  stage: BiomeStage;
  baseHp: number;
  baseVibration: number;
  radius: number;
  speed: number;
  damage: number;
  xpValue: number;
  phase2HpRatio: number;
  dropEchoId: EchoId;
  dropCost: EchoCost;
  themeColor: string;
  fourPoses: Record<BossActionPose, BossActionPose>;
  behaviorTags: BossBehaviorTag[];
  preferredMap: SelectableMapId;
}

const REGISTRY = new Map<BossId, BossDefinition>();

const BUILTIN_BOSSES: BossDefinition[] = [
  {
    id: 'sentry_construct',
    echoId: 'sentry_construct',
    actionId: 'boss_sentry',
    name: '异构武装',
    subtitle: '4C 怒涛级 · 极寒自律机甲',
    stage: 1,
    baseHp: 3900,
    baseVibration: 420,
    radius: 56,
    speed: 98,
    damage: 24,
    xpValue: 180,
    phase2HpRatio: 0.3,
    dropEchoId: 'sentry_construct',
    dropCost: 4,
    themeColor: '#60a5fa',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['sweeping_laser', 'frost_zone', 'bullet_ring'],
    preferredMap: 'mt_firmament_snow',
  },
  {
    id: 'dragon_of_dirge',
    echoId: 'dragon_of_dirge',
    actionId: 'boss_dragon',
    name: '叹息古龙',
    subtitle: '4C 怒涛级 · 焚炎悲恸巨骸',
    stage: 2,
    baseHp: 5600,
    baseVibration: 540,
    radius: 62,
    speed: 108,
    damage: 30,
    xpValue: 260,
    phase2HpRatio: 0.3,
    dropEchoId: 'dragon_of_dirge',
    dropCost: 4,
    themeColor: '#fb923c',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['lamentation_fire', 'sky_dive_spikes'],
    preferredMap: 'rinascita_carnival',
  },
  {
    id: 'nightmare_hecate',
    echoId: 'nightmare_hecate',
    actionId: 'boss_hecate',
    name: '梦魇 · 赫卡忒',
    subtitle: '4C 周本级 · 终末歌剧裁决者',
    stage: 3,
    baseHp: 8200,
    baseVibration: 680,
    radius: 64,
    speed: 118,
    damage: 36,
    xpValue: 400,
    phase2HpRatio: 0.5,
    dropEchoId: 'nightmare_hecate',
    dropCost: 4,
    themeColor: '#ff2a55',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['whip_parry_chain', 'petal_bombs'],
    preferredMap: 'classic_auto',
  },
  {
    id: 'lorelei',
    echoId: 'lorelei',
    actionId: 'boss_lorelei',
    name: '洛蕾莱',
    subtitle: '4C 周本级 · 昼夜海妖歌姬',
    stage: 2,
    baseHp: 6400,
    baseVibration: 560,
    radius: 62,
    speed: 106,
    damage: 28,
    xpValue: 340,
    phase2HpRatio: 0.3,
    dropEchoId: 'lorelei',
    dropCost: 4,
    themeColor: '#38bdf8',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['lorelei_day_night', 'lorelei_bubble_barrage', 'lorelei_tidal_vortex'],
    preferredMap: 'rinascita_carnival',
  },
  {
    id: 'crownless',
    echoId: 'crownless',
    actionId: 'boss_crownless',
    name: '无冠者',
    subtitle: '4C 周本级 · 暗雷五连拼刀疯狗',
    stage: 3,
    baseHp: 7400,
    baseVibration: 640,
    radius: 58,
    speed: 136,
    damage: 34,
    xpValue: 380,
    phase2HpRatio: 0.3,
    dropEchoId: 'crownless',
    dropCost: 4,
    themeColor: '#a855f7',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['crownless_five_parry', 'crownless_shadow_backstab'],
    preferredMap: 'mt_firmament_snow',
  },
  {
    id: 'jue',
    echoId: 'jue',
    actionId: 'boss_jue',
    name: '岁主 · 角',
    subtitle: '4C 周本级 · 雷光时停神龙',
    stage: 3,
    baseHp: 9400,
    baseVibration: 760,
    radius: 76,
    speed: 102,
    damage: 38,
    xpValue: 480,
    phase2HpRatio: 0.3,
    dropEchoId: 'jue',
    dropCost: 4,
    themeColor: '#fde047',
    fourPoses: { idle: 'idle', attack: 'attack', broken: 'broken', phase2: 'phase2' },
    behaviorTags: ['jue_time_stasis', 'jue_thunder_breath', 'jue_lightning_storm'],
    preferredMap: 'black_shores_tethys',
  },
];

for (const def of BUILTIN_BOSSES) {
  REGISTRY.set(def.id, def);
}

export const ALL_BOSS_IDS: BossId[] = [
  'sentry_construct',
  'dragon_of_dirge',
  'nightmare_hecate',
  'lorelei',
  'crownless',
  'jue',
];

/** Exact 6-Boss Finale Rush gauntlet order + rotating epic battlefields! */
export const FINALE_RUSH_ORDER: Array<{ bossId: BossId; mapId: SelectableMapId; stageLabel: string }> = [
  { bossId: 'nightmare_hecate', mapId: 'classic_auto', stageLabel: '第1战 · 终末歌剧院' },
  { bossId: 'dragon_of_dirge', mapId: 'rinascita_carnival', stageLabel: '第2战 · 黎那汐塔狂欢城' },
  { bossId: 'sentry_construct', mapId: 'mt_firmament_snow', stageLabel: '第3战 · 乘霄山雪落古刹' },
  { bossId: 'lorelei', mapId: 'rinascita_carnival', stageLabel: '第4战 · 幻夜海妖狂欢夜' },
  { bossId: 'crownless', mapId: 'mt_firmament_snow', stageLabel: '第5战 · 霜雪绝境拼刀' },
  { bossId: 'jue', mapId: 'black_shores_tethys', stageLabel: '最终战 · 泰缇斯星海天雷' },
];

export function isBossEchoId(id: EchoId): id is BossId {
  return REGISTRY.has(id as BossId);
}

export function registerBoss(def: BossDefinition): void {
  REGISTRY.set(def.id, def);
}

export function getBossDef(id: string): BossDefinition | undefined {
  return REGISTRY.get(id as BossId);
}

export function getBossForStage(stage: BiomeStage): BossDefinition {
  if (stage === 1) return REGISTRY.get('sentry_construct')!;
  if (stage === 2) return REGISTRY.get('dragon_of_dirge')!;
  return REGISTRY.get('nightmare_hecate')!;
}

export function getHologramRushBossIds(): BossId[] {
  return ['sentry_construct', 'dragon_of_dirge', 'nightmare_hecate'];
}

export function listRegisteredBosses(): BossDefinition[] {
  return Array.from(REGISTRY.values());
}
