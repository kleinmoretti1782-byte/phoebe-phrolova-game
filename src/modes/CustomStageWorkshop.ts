import { ALL_BOSS_IDS } from '../game/BossRegistry';
import type { MapWeatherKind, SelectableMapId } from '../game/MapRegistry';
import { CRISIS_MODIFIERS } from '../game/ModeController';
import type { BossId } from '../game/types';

export type WorkshopWeatherOverride = 'auto' | MapWeatherKind;
export type WorkshopMobDensity = 'normal' | 'swarm' | 'elite';

export interface WorkshopStageConfig {
  title: string;
  mapId: SelectableMapId;
  weather: WorkshopWeatherOverride;
  waves: number; // 1..5
  mobDensity: WorkshopMobDensity;
  bossIds: BossId[]; // 1 or 2 simultaneous bosses!
  crisisIds: string[];
}

export const WORKSHOP_WEATHER_OPTIONS: Array<{ id: WorkshopWeatherOverride; label: string; icon: string }> = [
  { id: 'auto', label: '跟随战场默认', icon: '🌤️' },
  { id: 'sunlit_petals', label: '拉古那暖阳花瓣', icon: '🌸' },
  { id: 'carnival_confetti', label: '狂欢庆典彩带', icon: '🎊' },
  { id: 'blizzard_snow', label: '乘霄山暴雪', icon: '❄️' },
  { id: 'tethys_data', label: '泰缇斯星海数据流', icon: '🌌' },
  { id: 'crimson_moon', label: '彼岸绯红月幕', icon: '🩸' },
];

export const WORKSHOP_PRESETS: Array<{ id: string; badge: string; config: WorkshopStageConfig }> = [
  {
    id: 'carnival_duet',
    badge: '双周本狂欢',
    config: {
      title: '狂欢夜·海妖与无冠双杀',
      mapId: 'rinascita_carnival',
      weather: 'carnival_confetti',
      waves: 2,
      mobDensity: 'normal',
      bossIds: ['lorelei', 'crownless'],
      crisisIds: ['boss_aggro_up'],
    },
  },
  {
    id: 'snow_red_swarm',
    badge: '暴雪五波红名',
    config: {
      title: '乘霄山·暴雪红名围城',
      mapId: 'mt_firmament_snow',
      weather: 'blizzard_snow',
      waves: 5,
      mobDensity: 'elite',
      bossIds: ['jue'],
      crisisIds: ['arena_fissures', 'red_cuddle_ally'],
    },
  },
  {
    id: 'tethys_twin_dragons',
    badge: '星海双龙终末',
    config: {
      title: '泰缇斯·岁主与叹息双龙',
      mapId: 'black_shores_tethys',
      weather: 'tethys_data',
      waves: 1,
      mobDensity: 'swarm',
      bossIds: ['dragon_of_dirge', 'jue'],
      crisisIds: ['boss_hp_up', 'boss_phase2_start'],
    },
  },
];

const MAP_LIST: SelectableMapId[] = ['classic_auto', 'rinascita_carnival', 'mt_firmament_snow', 'black_shores_tethys'];
const WEATHER_LIST: WorkshopWeatherOverride[] = [
  'auto',
  'sunlit_petals',
  'ember_ash',
  'crimson_moon',
  'carnival_confetti',
  'blizzard_snow',
  'tethys_data',
];
const DENSITY_LIST: WorkshopMobDensity[] = ['normal', 'swarm', 'elite'];
const CRISIS_IDS_ORDER = CRISIS_MODIFIERS.map((m) => m.id);

export function createDefaultWorkshopConfig(): WorkshopStageConfig {
  return {
    title: '拉古那魔鬼协奏试炼',
    mapId: 'rinascita_carnival',
    weather: 'auto',
    waves: 2,
    mobDensity: 'normal',
    bossIds: ['nightmare_hecate', 'crownless'],
    crisisIds: ['boss_aggro_up'],
  };
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Compress a Custom Stage Workshop configuration into a super-short share code (`WW33-...`).
 * Uses integer indices & bitmask for crisis modifiers so codes stay ultra-short for chat sharing!
 */
export function encodeWorkshopCode(cfg: WorkshopStageConfig): string {
  const mapIdx = Math.max(0, MAP_LIST.indexOf(cfg.mapId));
  const weatherIdx = Math.max(0, WEATHER_LIST.indexOf(cfg.weather));
  const waves = Math.max(1, Math.min(5, Math.round(cfg.waves)));
  const densIdx = Math.max(0, DENSITY_LIST.indexOf(cfg.mobDensity));
  const bosses = (cfg.bossIds.length > 0 ? cfg.bossIds.slice(0, 2) : (['nightmare_hecate'] as BossId[]))
    .map((b) => Math.max(0, ALL_BOSS_IDS.indexOf(b)));
  let crisisMask = 0;
  for (const cid of cfg.crisisIds) {
    const idx = CRISIS_IDS_ORDER.indexOf(cid);
    if (idx >= 0 && idx < 30) crisisMask |= 1 << idx;
  }
  const cleanTitle = (cfg.title || '自定义试炼').trim().slice(0, 24);
  // Compact tuple: [version, mapIdx, weatherIdx, waves, densIdx, bossIndices, crisisMask, title]
  const packed = JSON.stringify([1, mapIdx, weatherIdx, waves, densIdx, bosses, crisisMask, cleanTitle]);
  return `WW33-${toBase64Url(packed)}`;
}

export function decodeWorkshopCode(
  raw: string
): { ok: true; config: WorkshopStageConfig } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed.toUpperCase().startsWith('WW33-')) {
    return { ok: false, error: '分享码格式无效（应以 WW33- 开头）' };
  }
  try {
    const payload = trimmed.slice(5).trim();
    const parsed = JSON.parse(fromBase64Url(payload)) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 7 || parsed[0] !== 1) {
      return { ok: false, error: '分享码内容损坏或版本不兼容' };
    }
    const mapId = MAP_LIST[Number(parsed[1])] ?? 'classic_auto';
    const weather = WEATHER_LIST[Number(parsed[2])] ?? 'auto';
    const waves = Math.max(1, Math.min(5, Math.round(Number(parsed[3]) || 2)));
    const mobDensity = DENSITY_LIST[Number(parsed[4])] ?? 'normal';
    const rawBosses = Array.isArray(parsed[5]) ? parsed[5] : [2];
    const bossIds: BossId[] = [];
    for (const bi of rawBosses.slice(0, 2)) {
      const b = ALL_BOSS_IDS[Number(bi)];
      if (b) bossIds.push(b);
    }
    if (bossIds.length === 0) bossIds.push('nightmare_hecate');

    const crisisMask = Number(parsed[6]) || 0;
    const crisisIds: string[] = [];
    for (let i = 0; i < CRISIS_IDS_ORDER.length && i < 30; i++) {
      if ((crisisMask & (1 << i)) !== 0) crisisIds.push(CRISIS_IDS_ORDER[i]);
    }
    const title = typeof parsed[7] === 'string' && parsed[7].trim() ? parsed[7].trim().slice(0, 24) : '导入的自定义试炼';

    return {
      ok: true,
      config: { title, mapId, weather, waves, mobDensity, bossIds, crisisIds },
    };
  } catch {
    return { ok: false, error: '无法解析分享码，请确认完整复制了 WW33-... 字符' };
  }
}
