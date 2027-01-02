import type { HeroActionPose } from '../engine/ActionSpriteManager';
import type { CharacterId, ElementType, SkinId, WeaponId } from './types';

/**
 * Full 12-Slot ARPG Action State Standard (v3.3 Engine 2.0).
 * Existing v3.2 6-frame skins map seamlessly via `actionSlotMap`, while upcoming
 * v3.3 12-frame characters plug directly into all 12 slots with zero engine rewrites.
 */
export type CanonicalActionSlot =
  | 'idle'
  | 'run'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'heavy_cast'
  | 'skill'
  | 'tactical'
  | 'dodge'
  | 'parry'
  | 'glide'
  | 'ultimate';

export const CANONICAL_ACTION_SLOTS: readonly CanonicalActionSlot[] = [
  'idle',
  'run',
  'attack1',
  'attack2',
  'attack3',
  'heavy_cast',
  'skill',
  'tactical',
  'dodge',
  'parry',
  'glide',
  'ultimate',
] as const;

export interface CharacterSkillKitMeta {
  basicName: string;
  heavyName: string;
  skillName: string;
  tacticalName: string;
  liberationName: string;
  circuitLabel: string;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  title: string;
  element: ElementType;
  baseHp: number;
  baseSpeed: number;
  baseRadius: number;
  defaultSkin: SkinId;
  skins: SkinId[];
  weapons: WeaponId[];
  accentColor: string;
  /** Supports future 12-frame sheets directly while mapping cleanly onto current 6-frame sheets. */
  actionSlotMap: Record<CanonicalActionSlot, HeroActionPose>;
  skillKit: CharacterSkillKitMeta;
}

/** Squad abstraction ready for v3.3 4-pick-3 Resonator party rosters! */
export interface SquadConfig {
  maxSquadSize: number;
  rosterIds: string[];
  activeIndex: number;
}

const REGISTRY = new Map<string, CharacterDefinition>();

const BUILTIN_CHARACTERS: CharacterDefinition[] = [
  {
    id: 'phoebe',
    name: '菲比啾比',
    title: '隐海修会 · 圣光祈愿使',
    element: 'spectro',
    baseHp: 160,
    baseSpeed: 282,
    baseRadius: 22,
    defaultSkin: 'phoebe_default',
    skins: [
      'phoebe_default',
      'phoebe_sacred_praise',
      'phoebe_starry_concerto',
      'phoebe_woodland_afternoon',
    ],
    weapons: ['luminous_hymn', 'radiant_bbq_skewer', 'oceans_gift'],
    accentColor: '#fde047',
    actionSlotMap: {
      idle: 'idle',
      run: 'idle',
      attack1: 'idle',
      attack2: 'idle',
      attack3: 'heavy_cast',
      heavy_cast: 'heavy_cast',
      skill: 'heavy_cast',
      tactical: 'shield',
      dodge: 'dash',
      parry: 'shield',
      glide: 'glide',
      ultimate: 'ultimate',
    },
    skillKit: {
      basicName: '夏弥尔之星',
      heavyName: '重击 · 星辉',
      skillName: '镜之环',
      tacticalName: '圣祷 · 穹顶棱镜壁垒',
      liberationName: '启明之誓愿',
      circuitLabel: '祈愿 / 福音双形态',
    },
  },
  {
    id: 'phrolova',
    name: '弗洛洛',
    title: '残星会 · 终末彼岸指挥家',
    element: 'havoc',
    baseHp: 160,
    baseSpeed: 278,
    baseRadius: 22,
    defaultSkin: 'phrolova_default',
    skins: [
      'phrolova_default',
      'phrolova_white_symphony',
      'phrolova_night_shadow',
      'phrolova_crimson_ivory',
    ],
    weapons: ['lethean_elegy', 'stringmaster', 'augment'],
    accentColor: '#ff2a55',
    actionSlotMap: {
      idle: 'idle',
      run: 'idle',
      attack1: 'music_slash',
      attack2: 'music_slash',
      attack3: 'music_slash',
      heavy_cast: 'music_slash',
      skill: 'music_slash',
      tactical: 'pierce_dash',
      dodge: 'dodge',
      parry: 'parry',
      glide: 'dodge',
      ultimate: 'ultimate',
    },
    skillKit: {
      basicName: '亡与死的乐章',
      heavyName: '谱曲终末',
      skillName: '永不消逝的梦呓',
      tacticalName: '残响 · 绯红华尔兹',
      liberationName: '终末指挥 · 赫卡忒降临',
      circuitLabel: '6枚乐声 / 余响谱曲',
    },
  },
  {
    id: 'zani',
    name: '赞妮',
    title: '莫塔里银行 · 炽焰盾剑护卫',
    element: 'spectro',
    baseHp: 185,
    baseSpeed: 274,
    baseRadius: 23,
    defaultSkin: 'zani_default',
    skins: ['zani_default', 'zani_formal', 'zani_casual', 'zani_legendary'],
    weapons: ['blazing_justice'],
    accentColor: '#f97316',
    actionSlotMap: {
      idle: 'idle',
      run: 'idle',
      attack1: 'guard_parry',
      attack2: 'greatsword_slash',
      attack3: 'greatsword_slash',
      heavy_cast: 'greatsword_slash',
      skill: 'plunge_slam',
      tactical: 'guard_parry',
      dodge: 'dodge_counter',
      parry: 'guard_parry',
      glide: 'guard_parry',
      ultimate: 'ultimate',
    },
    skillKit: {
      basicName: '重盾三连 / 炽焰大剑',
      heavyName: '炽焰重砸',
      skillName: '过载 · 光噪引爆',
      tacticalName: '坚壁 · 盾反架势',
      liberationName: '终末加班 · 烈焰狂暴',
      circuitLabel: '烈焰值 / 12秒大剑狂暴',
    },
  },
  {
    id: 'shorekeeper',
    name: '守岸人',
    title: '黑海岸 · 终极星域守望者',
    element: 'spectro',
    baseHp: 165,
    baseSpeed: 286,
    baseRadius: 22,
    defaultSkin: 'shorekeeper_default',
    skins: [
      'shorekeeper_default',
      'shorekeeper_formal',
      'shorekeeper_casual',
      'shorekeeper_legendary',
    ],
    weapons: ['stellar_symphony'],
    accentColor: '#38bdf8',
    actionSlotMap: {
      idle: 'idle',
      run: 'idle',
      attack1: 'stellar_wave',
      attack2: 'stellar_wave',
      attack3: 'stellar_wave',
      heavy_cast: 'stellar_wave',
      skill: 'stellar_wave',
      tactical: 'dodge_counter',
      dodge: 'dodge_counter',
      parry: 'dodge_counter',
      glide: 'butterfly_glide',
      ultimate: 'ultimate',
    },
    skillKit: {
      basicName: '星芒音浪',
      heavyName: '星尘聚怪牵引',
      skillName: '星蝶协奏 · 群疗',
      tacticalName: '星穹折射盾',
      liberationName: '终极星域 · 三阶进化',
      circuitLabel: '化蝶穿梭 / 3阶星域免死',
    },
  },
];

for (const def of BUILTIN_CHARACTERS) {
  REGISTRY.set(def.id, def);
}

export function registerCharacter(def: CharacterDefinition): void {
  REGISTRY.set(def.id, def);
}

export function getCharacterDef(id: string): CharacterDefinition | undefined {
  return REGISTRY.get(id);
}

export function listRegisteredCharacters(): CharacterDefinition[] {
  return Array.from(REGISTRY.values());
}

export function resolveHeroPoseFromSlot(charId: CharacterId, slot: CanonicalActionSlot): HeroActionPose {
  const def = REGISTRY.get(charId);
  return def ? def.actionSlotMap[slot] : 'idle';
}

export interface SquadPreset {
  id: string;
  name: string;
  desc: string;
  roster: [CharacterId, CharacterId, CharacterId];
}

export const SQUAD_PRESETS: SquadPreset[] = [
  {
    id: 'frazzle_meta',
    name: '光噪国家队',
    desc: '菲比挂光噪 → 赞妮 E 引爆开大 → 守岸人三阶星域双暴免死',
    roster: ['phoebe', 'zani', 'shorekeeper'],
  },
  {
    id: 'comedy_trio',
    name: '喜剧三人组',
    desc: '菲比 + 弗洛洛 + 赞妮 · 经典欢喜冤家加个靠谱保镖',
    roster: ['phoebe', 'phrolova', 'zani'],
  },
  {
    id: 'classic_star',
    name: '双核星域队',
    desc: '菲比 + 弗洛洛 + 守岸人 · 经典双女主配终极星域保命',
    roster: ['phoebe', 'phrolova', 'shorekeeper'],
  },
  {
    id: 'blaze_opera',
    name: '终末星焰队',
    desc: '弗洛洛 + 赞妮 + 守岸人 · 赫卡忒与烈焰大剑双重爆发',
    roster: ['phrolova', 'zani', 'shorekeeper'],
  },
];

export function createDefaultSquad(): SquadConfig {
  return {
    maxSquadSize: 3,
    rosterIds: ['phoebe', 'zani', 'shorekeeper'],
    activeIndex: 0,
  };
}
