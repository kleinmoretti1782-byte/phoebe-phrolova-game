import { WORLD_H, WORLD_W, type BiomeStage } from './types';

export type SelectableMapId =
  | 'classic_auto'
  | 'rinascita_carnival'
  | 'mt_firmament_snow'
  | 'black_shores_tethys';

export type MapThemeId =
  | 'lagunna_meadow'
  | 'incinerated_wasteland'
  | 'crimson_opera'
  | 'rinascita_carnival'
  | 'mt_firmament_snow'
  | 'black_shores_tethys'
  | (string & {});

export type MapWeatherKind =
  | 'sunlit_petals'
  | 'ember_ash'
  | 'crimson_moon'
  | 'carnival_confetti'
  | 'blizzard_snow'
  | 'tethys_data';

export type MapInteractableKind =
  | 'picnic_pad'
  | 'stone_pillar'
  | 'crystal_barrel'
  | 'fissure_vent'
  | 'spotlight'
  | 'grapple_anchor'
  | 'firework_barrel'
  | 'jump_pad'
  | 'ice_pillar'
  | 'data_portal'
  | 'low_grav_zone';

export type MapSurfaceKind = 'grass' | 'ash' | 'velvet' | 'stone_gold' | 'snow' | 'starfield';

export interface MapThemeDefinition {
  id: MapThemeId;
  biomeStage: BiomeStage;
  name: string;
  shortName: string;
  subtitle: string;
  featureSummary: string;
  worldWidth: number;
  worldHeight: number;
  chunkSize: number;
  clearColor: string;
  borderColor: string;
  accentColor: string;
  weather: MapWeatherKind;
  surface: MapSurfaceKind;
  leavesFootprints?: boolean;
  supportsNeonTransition?: boolean;
  interactables: MapInteractableKind[];
  painterStyle: 'meadow' | 'wasteland' | 'opera' | 'carnival' | 'snow_temple' | 'tethys_starfield';
}

const REGISTRY = new Map<MapThemeId, MapThemeDefinition>();

const BUILTIN_MAPS: MapThemeDefinition[] = [
  {
    id: 'lagunna_meadow',
    biomeStage: 1,
    name: '拉古那阳光草坪',
    shortName: '拉古那草坪',
    subtitle: '经典第一幕 · 0:00-2:00',
    featureSummary: '野餐加速垫 · 石柱掩体 · 3幕生态自动演进',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#85ba6a',
    borderColor: '#b9895b',
    accentColor: '#6da353',
    weather: 'sunlit_petals',
    surface: 'grass',
    interactables: ['picnic_pad', 'stone_pillar', 'grapple_anchor'],
    painterStyle: 'meadow',
  },
  {
    id: 'incinerated_wasteland',
    biomeStage: 2,
    name: '焚炎悲恸荒原',
    shortName: '焚炎荒原',
    subtitle: '经典第二幕 · 2:00-4:00',
    featureSummary: '喷火烤架带 · 共鸣爆炸晶桶',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#4d3328',
    borderColor: '#ea580c',
    accentColor: '#ea580c',
    weather: 'ember_ash',
    surface: 'ash',
    interactables: ['stone_pillar', 'crystal_barrel', 'fissure_vent', 'grapple_anchor'],
    painterStyle: 'wasteland',
  },
  {
    id: 'crimson_opera',
    biomeStage: 3,
    name: '彼岸终末歌剧院',
    shortName: '终末歌剧院',
    subtitle: '经典第三幕 · 4:00-6:00',
    featureSummary: '游走暴击聚光灯 · 彼岸花缩圈舞台',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#180d1b',
    borderColor: '#be123c',
    accentColor: '#be123c',
    weather: 'crimson_moon',
    surface: 'velvet',
    interactables: ['spotlight', 'stone_pillar', 'grapple_anchor'],
    painterStyle: 'opera',
  },
  // === v3.3 Milestone 2: 3 Brand-New Interactive Theme Battlefields ===
  {
    id: 'rinascita_carnival',
    biomeStage: 1,
    name: '黎那汐塔 · 浮空狂欢城',
    shortName: '浮空狂欢城',
    subtitle: '交互战场 · 暖金广场 → 霓虹夜景',
    featureSummary: '烟花桶大爆眩晕 · 弹射跳板高跳下落砸',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#c9a66b',
    borderColor: '#f59e0b',
    accentColor: '#f59e0b',
    weather: 'carnival_confetti',
    surface: 'stone_gold',
    supportsNeonTransition: true,
    interactables: ['firework_barrel', 'jump_pad', 'stone_pillar', 'grapple_anchor'],
    painterStyle: 'carnival',
  },
  {
    id: 'mt_firmament_snow',
    biomeStage: 2,
    name: '乘霄山 · 雪落古刹',
    shortName: '雪落古刹',
    subtitle: '交互战场 · 动态暴雪与真实雪地脚印',
    featureSummary: '击碎寒冰柱爆发冰环冻结3秒 · 实时脚印',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#9eb1c6',
    borderColor: '#38bdf8',
    accentColor: '#38bdf8',
    weather: 'blizzard_snow',
    surface: 'snow',
    leavesFootprints: true,
    interactables: ['ice_pillar', 'stone_pillar', 'grapple_anchor'],
    painterStyle: 'snow_temple',
  },
  {
    id: 'black_shores_tethys',
    biomeStage: 3,
    name: '黑海岸 · 泰缇斯星海',
    shortName: '泰缇斯星海',
    subtitle: '交互战场 · 星空镜面与漂浮数据流',
    featureSummary: '双向数据传送门(4s CD) · 低重力星跃区',
    worldWidth: WORLD_W,
    worldHeight: WORLD_H,
    chunkSize: 512,
    clearColor: '#070b1a',
    borderColor: '#38bdf8',
    accentColor: '#818cf8',
    weather: 'tethys_data',
    surface: 'starfield',
    leavesFootprints: true,
    interactables: ['data_portal', 'low_grav_zone', 'grapple_anchor'],
    painterStyle: 'tethys_starfield',
  },
];

for (const def of BUILTIN_MAPS) {
  REGISTRY.set(def.id, def);
}

export const SELECTABLE_BATTLEFIELDS: Array<{ id: SelectableMapId; label: string; icon: string; badge: string; desc: string }> = [
  { id: 'classic_auto', label: '经典三幕演进', icon: '🌿', badge: '默认', desc: '草坪 → 荒原 → 歌剧院自动切幕' },
  { id: 'rinascita_carnival', label: '黎那汐塔·狂欢城', icon: '🎆', badge: '烟花+跳板', desc: '烟花桶眩晕 · 跳板高跳下落猛击 · 霓虹夜景' },
  { id: 'mt_firmament_snow', label: '乘霄山·雪落古刹', icon: '❄️', badge: '冰柱+雪印', desc: '动态暴雪 · 真实雪地脚印 · 击碎冰柱冻结3秒' },
  { id: 'black_shores_tethys', label: '黑海岸·泰缇斯星海', icon: '🌌', badge: '传送+低重', desc: '双向数据传送门 · 低重力星跃滞空连招' },
];

export function registerMapTheme(def: MapThemeDefinition): void {
  REGISTRY.set(def.id, def);
}

export function getMapTheme(id: MapThemeId): MapThemeDefinition | undefined {
  return REGISTRY.get(id);
}

export function resolveActiveMapTheme(selectedMapId: SelectableMapId, biomeStage: BiomeStage): MapThemeDefinition {
  if (selectedMapId !== 'classic_auto') {
    const custom = REGISTRY.get(selectedMapId);
    if (custom) return custom;
  }
  return getMapThemeForStage(biomeStage);
}

export function getMapThemeForStage(stage: BiomeStage): MapThemeDefinition {
  if (stage === 2) return REGISTRY.get('incinerated_wasteland')!;
  if (stage === 3) return REGISTRY.get('crimson_opera')!;
  return REGISTRY.get('lagunna_meadow')!;
}

export function listRegisteredMaps(): MapThemeDefinition[] {
  return Array.from(REGISTRY.values());
}
