import type { CharacterId, SkinId, WeaponId } from './types';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  char: CharacterId;
  rarity: 4 | 5;
  image: string;
  icon: string;
  accent: string;
  passiveTitle: string;
  passiveDesc: string;
}

export const WEAPON_CATALOG: Record<WeaponId, WeaponDef> = {
  luminous_hymn: {
    id: 'luminous_hymn',
    name: '和光回唱',
    char: 'phoebe',
    rarity: 5,
    image: './assets/weapons/luminous_hymn.png',
    icon: '🪄',
    accent: '#fde047',
    passiveTitle: '七彩琉璃折射',
    passiveDesc: '衍射与光噪伤害大幅提升（R1 +22% → R5 +54%），镜之环折射伤害翻倍，局内圣光变为七彩琉璃色！',
  },
  radiant_bbq_skewer: {
    id: 'radiant_bbq_skewer',
    name: '圣光烤串神签',
    char: 'phoebe',
    rarity: 5,
    image: './assets/weapons/radiant_bbq_skewer.png',
    icon: '🍢',
    accent: '#fb923c',
    passiveTitle: '神圣孜然轰炸',
    passiveDesc: '暴击率与攻速提升（R1 +10% → R5 +22%），释放【重击·星辉】在目标区降下火焰烤串雨砸晕敌人！',
  },
  oceans_gift: {
    id: 'oceans_gift',
    name: '大海的馈赠',
    char: 'phoebe',
    rarity: 4,
    image: './assets/weapons/oceans_gift.png',
    icon: '🫧',
    accent: '#38bdf8',
    passiveTitle: '潮汐祈愿',
    passiveDesc: '共鸣效率提升（R1 +18% → R5 +38%），菲比【祈愿】自然回复大幅加速！',
  },
  lethean_elegy: {
    id: 'lethean_elegy',
    name: '幽冥的忘忧章',
    char: 'phrolova',
    rarity: 5,
    image: './assets/weapons/lethean_elegy.png',
    icon: '🎻',
    accent: '#ff2a55',
    passiveTitle: '终幕金红裂痕',
    passiveDesc: '赫卡忒攻速 +35% 且暴伤提升（R1 +28% → R5 +64%），刀光丝带附带金红音符裂纹！',
  },
  stringmaster: {
    id: 'stringmaster',
    name: '掣傀之手',
    char: 'phrolova',
    rarity: 5,
    image: './assets/weapons/stringmaster.png',
    icon: '🧵',
    accent: '#c084fc',
    passiveTitle: '彼岸二重余震',
    passiveDesc: '湮灭伤害提升（R1 +20% → R5 +50%），彼岸花引爆触发二次范围余震！',
  },
  augment: {
    id: 'augment',
    name: '清音',
    char: 'phrolova',
    rarity: 4,
    image: './assets/weapons/augment.png',
    icon: '🔱',
    accent: '#94a3b8',
    passiveTitle: '精准起拍',
    passiveDesc: '逆势回击判定窗口放宽（R1 +35ms → R5 +75ms），【乐声】充能加快！',
  },
  blazing_justice: {
    id: 'blazing_justice',
    name: '焰光重盾',
    char: 'zani',
    rarity: 5,
    image: './assets/weapons/blazing_justice.png',
    icon: '🛡️',
    accent: '#f97316',
    passiveTitle: '裁决炽焰',
    passiveDesc: '衍射暴伤大幅提升（R1 +26% → R5 +62%），大剑狂暴期间每斩附加穿透烈焰裂波，完美盾反额外回满烈焰！',
  },
  stellar_symphony: {
    id: 'stellar_symphony',
    name: '星序协响',
    char: 'shorekeeper',
    rarity: 5,
    image: './assets/weapons/stellar_symphony.png',
    icon: '🦋',
    accent: '#38bdf8',
    passiveTitle: '星穹共鸣曲',
    passiveDesc: '共鸣效率与治疗量大幅提升（R1 +24% → R5 +56%），终极星域全队暴击/暴伤加成额外提高！',
  },
};

export const ALL_WEAPON_IDS = Object.keys(WEAPON_CATALOG) as WeaponId[];

export interface SkinDef {
  id: SkinId;
  name: string;
  tag: string;
  char: CharacterId;
  isDefault: boolean;
  rarity: 4 | 5;
  image: string;
  haloColor: string;
  trailColor: string;
  accentColor: string;
  particleShape: 'star' | 'petal' | 'note' | 'spark';
  desc: string;
}

export const SKIN_CATALOG: Record<SkinId, SkinDef> = {
  phoebe_default: {
    id: 'phoebe_default',
    name: '流光秘语',
    tag: '默认',
    char: 'phoebe',
    isDefault: true,
    rarity: 4,
    image: './assets/skins/phoebe_default.png',
    haloColor: '#facc15',
    trailColor: '#fef08a',
    accentColor: '#38bdf8',
    particleShape: 'star',
    desc: '经典菲比三视图与衍射圣光配色',
  },
  phoebe_sacred_praise: {
    id: 'phoebe_sacred_praise',
    name: '圣乐颂赞',
    tag: '特典',
    char: 'phoebe',
    isDefault: false,
    rarity: 5,
    image: './assets/skins/phoebe_sacred_praise.png',
    haloColor: '#fde68a',
    trailColor: '#fef9c3',
    accentColor: '#f59e0b',
    particleShape: 'spark',
    desc: '圣白金羽圣袍，周身萦绕圣洁金光羽毛',
  },
  phoebe_starry_concerto: {
    id: 'phoebe_starry_concerto',
    name: '星海协奏',
    tag: '礼服',
    char: 'phoebe',
    isDefault: false,
    rarity: 5,
    image: './assets/skins/phoebe_starry_concerto.png',
    haloColor: '#38bdf8',
    trailColor: '#818cf8',
    accentColor: '#e0f2fe',
    particleShape: 'star',
    desc: '深蓝星辰礼服，挥洒星河碎钻尾迹',
  },
  phoebe_woodland_afternoon: {
    id: 'phoebe_woodland_afternoon',
    name: '林间午后',
    tag: '便装',
    char: 'phoebe',
    isDefault: false,
    rarity: 4,
    image: './assets/skins/phoebe_woodland_afternoon.png',
    haloColor: '#fbbf24',
    trailColor: '#bef264',
    accentColor: '#fef08a',
    particleShape: 'petal',
    desc: '暖阳草帽便装，飘散清新午后花瓣',
  },
  phrolova_default: {
    id: 'phrolova_default',
    name: '重世终焉',
    tag: '默认',
    char: 'phrolova',
    isDefault: true,
    rarity: 4,
    image: './assets/skins/phrolova_default.png',
    haloColor: '#c084fc',
    trailColor: '#ff2a55',
    accentColor: '#fda4af',
    particleShape: 'note',
    desc: '经典弗洛洛三视图与绯红彼岸配色',
  },
  phrolova_white_symphony: {
    id: 'phrolova_white_symphony',
    name: '纯白礼歌',
    tag: '礼服',
    char: 'phrolova',
    isDefault: false,
    rarity: 5,
    image: './assets/skins/phrolova_white_symphony.png',
    haloColor: '#e0f2fe',
    trailColor: '#cbd5e1',
    accentColor: '#f8fafc',
    particleShape: 'spark',
    desc: '银白礼裙配冰晶音符，清冷绝美',
  },
  phrolova_night_shadow: {
    id: 'phrolova_night_shadow',
    name: '夜影终曲',
    tag: '典藏',
    char: 'phrolova',
    isDefault: false,
    rarity: 5,
    image: './assets/skins/phrolova_night_shadow.png',
    haloColor: '#ff2a55',
    trailColor: '#4c0519',
    accentColor: '#fda4af',
    particleShape: 'petal',
    desc: '暗黑猩红玫瑰蕾丝，绽放暗夜花瓣',
  },
  phrolova_crimson_ivory: {
    id: 'phrolova_crimson_ivory',
    name: '红白交响',
    tag: '协奏',
    char: 'phrolova',
    isDefault: false,
    rarity: 4,
    image: './assets/skins/phrolova_crimson_ivory.png',
    haloColor: '#facc15',
    trailColor: '#e11d48',
    accentColor: '#fef9c3',
    particleShape: 'note',
    desc: '金穗红绸指挥礼服，激昂音浪拖尾',
  },
  // === v3.3 Milestone 3: Zani (4 skins) & Shorekeeper (4 skins) ===
  zani_default: {
    id: 'zani_default',
    name: '白昼加班',
    tag: '默认',
    char: 'zani',
    isDefault: true,
    rarity: 4,
    image: './assets/portraits/zani_default.png',
    haloColor: '#f59e0b',
    trailColor: '#fb923c',
    accentColor: '#fef08a',
    particleShape: 'spark',
    desc: '莫塔里银行白衬衫配金焰重盾，冷静可靠的护卫专家',
  },
  zani_formal: {
    id: 'zani_formal',
    name: '黑红礼服 · 暮夜契约',
    tag: '礼服',
    char: 'zani',
    isDefault: false,
    rarity: 5,
    image: './assets/portraits/zani_formal.png',
    haloColor: '#dc2626',
    trailColor: '#991b1b',
    accentColor: '#fca5a5',
    particleShape: 'spark',
    desc: '黑红暗金晚宴礼服，挥舞黑红烈焰重剑斩裂暗夜',
  },
  zani_casual: {
    id: 'zani_casual',
    name: '休假毛衣 · 偷闲午后',
    tag: '便装',
    char: 'zani',
    isDefault: false,
    rarity: 4,
    image: './assets/portraits/zani_casual.png',
    haloColor: '#fbbf24',
    trailColor: '#fde68a',
    accentColor: '#fed7aa',
    particleShape: 'star',
    desc: '难得休假的针织毛衣与围巾，暖琥珀炽焰盾光',
  },
  zani_legendary: {
    id: 'zani_legendary',
    name: '圣焰金甲 · 炽阳誓盾',
    tag: '典藏',
    char: 'zani',
    isDefault: false,
    rarity: 5,
    image: './assets/portraits/zani_legendary.png',
    haloColor: '#fde047',
    trailColor: '#f97316',
    accentColor: '#ffffff',
    particleShape: 'spark',
    desc: '圣白金甲与炽阳大剑，满屏圣焰羽翼与烈阳裂地',
  },
  shorekeeper_default: {
    id: 'shorekeeper_default',
    name: '星域守望',
    tag: '默认',
    char: 'shorekeeper',
    isDefault: true,
    rarity: 4,
    image: './assets/portraits/shorekeeper_default.png',
    haloColor: '#38bdf8',
    trailColor: '#818cf8',
    accentColor: '#e0f2fe',
    particleShape: 'star',
    desc: '黑海岸星纱长裙，蓝晶蝴蝶环绕的守望星体',
  },
  shorekeeper_formal: {
    id: 'shorekeeper_formal',
    name: '午夜星河 · 苍穹礼歌',
    tag: '礼服',
    char: 'shorekeeper',
    isDefault: false,
    rarity: 5,
    image: './assets/portraits/shorekeeper_formal.png',
    haloColor: '#818cf8',
    trailColor: '#312e81',
    accentColor: '#c7d2fe',
    particleShape: 'star',
    desc: '深蓝午夜星河长裙，穿梭如银河蝶影倾泻星尘',
  },
  shorekeeper_casual: {
    id: 'shorekeeper_casual',
    name: '海滨针织 · 浪沫星语',
    tag: '便装',
    char: 'shorekeeper',
    isDefault: false,
    rarity: 4,
    image: './assets/portraits/shorekeeper_casual.png',
    haloColor: '#2dd4bf',
    trailColor: '#7dd3fc',
    accentColor: '#ccfbf1',
    particleShape: 'petal',
    desc: '柔白海滨针织便装，轻盈海风蓝蝶与碧波星光',
  },
  shorekeeper_legendary: {
    id: 'shorekeeper_legendary',
    name: '炽白星翼 · 终末天使',
    tag: '典藏',
    char: 'shorekeeper',
    isDefault: false,
    rarity: 5,
    image: './assets/portraits/shorekeeper_legendary.png',
    haloColor: '#f8fafc',
    trailColor: '#7dd3fc',
    accentColor: '#fde68a',
    particleShape: 'spark',
    desc: '展开炽白光翼的星海神明，终极星域绽放神圣光羽',
  },
};

export const ALL_SKIN_IDS = Object.keys(SKIN_CATALOG) as SkinId[];
export const UNLOCKABLE_SKINS: SkinId[] = ALL_SKIN_IDS.filter((id) => !SKIN_CATALOG[id].isDefault);

// Backward-compatibility migration maps for earlier Milestone 5 local saves
export const LEGACY_WEAPON_MAP: Record<string, WeaponId> = {
  luminous_hymn: 'luminous_hymn',
  holy_skewer_spear: 'radiant_bbq_skewer',
  radiant_bbq_skewer: 'radiant_bbq_skewer',
  dawn_codex: 'oceans_gift',
  oceans_gift: 'oceans_gift',
  scarlet_baton: 'lethean_elegy',
  lethean_elegy: 'lethean_elegy',
  styx_resonator: 'stringmaster',
  stringmaster: 'stringmaster',
  night_metronome: 'augment',
  augment: 'augment',
  blazing_justice: 'blazing_justice',
  stellar_symphony: 'stellar_symphony',
};

export const LEGACY_SKIN_MAP: Record<string, SkinId> = {
  phoebe_default: 'phoebe_default',
  phoebe_gold: 'phoebe_sacred_praise',
  phoebe_sacred_praise: 'phoebe_sacred_praise',
  phoebe_starlight: 'phoebe_starry_concerto',
  phoebe_starry_concerto: 'phoebe_starry_concerto',
  phoebe_woodland_afternoon: 'phoebe_woodland_afternoon',
  phrolova_default: 'phrolova_default',
  phrolova_opera: 'phrolova_crimson_ivory',
  phrolova_crimson_ivory: 'phrolova_crimson_ivory',
  phrolova_violet: 'phrolova_night_shadow',
  phrolova_night_shadow: 'phrolova_night_shadow',
  phrolova_white_symphony: 'phrolova_white_symphony',
  zani_default: 'zani_default',
  zani_formal: 'zani_formal',
  zani_casual: 'zani_casual',
  zani_legendary: 'zani_legendary',
  shorekeeper_default: 'shorekeeper_default',
  shorekeeper_formal: 'shorekeeper_formal',
  shorekeeper_casual: 'shorekeeper_casual',
  shorekeeper_legendary: 'shorekeeper_legendary',
};

export function mapWeaponId(id: string | null | undefined): WeaponId | null {
  if (!id) return null;
  return LEGACY_WEAPON_MAP[id] ?? null;
}

export function mapSkinId(id: string | null | undefined, fallback: SkinId): SkinId {
  if (!id) return fallback;
  return LEGACY_SKIN_MAP[id] ?? fallback;
}
