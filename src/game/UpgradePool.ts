import type { UpgradeMetaphorId } from './types';

export interface MetaphorDef {
  id: UpgradeMetaphorId;
  name: string;
  owner: 'phoebe' | 'phrolova' | 'echo' | 'common';
  icon: string;
  tag: string;
  maxLevel: number;
  description: string;
  tradeoff?: string;
  flavor: string;
}

/**
 * v3.0 *Depths of Illusive Realm* (深坠异想奇境) style transformative metaphor upgrades!
 * Every card genuinely alters Phoebe, Phrolova, Echoes, Parry, or Dodge Time-Stop mechanics.
 */
export const METAPHOR_DEFS: Record<UpgradeMetaphorId, MetaphorDef> = {
  twin_mirror: {
    id: 'twin_mirror',
    name: '双生镜之折射',
    owner: 'phoebe',
    icon: '🪞',
    tag: '菲比 · 镜之环',
    maxLevel: 3,
    description: '【镜之环】半径 +45px，且每秒自动向环内折射 2 道圣光束聚怪！',
    flavor: '“每一面镜子都在悄悄帮你瞄准呢。”',
  },
  confession_surge: {
    id: 'confession_surge',
    name: '告解祈祷诗篇',
    owner: 'phoebe',
    icon: '💠',
    tag: '菲比 · 光噪爆发',
    maxLevel: 3,
    description: '【告解】重击额外叠加 +3 层光噪，且光噪每秒伤害提升 45%！',
    flavor: '光噪满 10 层时连红名怪也要低头认错。',
  },
  absolution_nova: {
    id: 'absolution_nova',
    name: '赦罪炽金终响',
    owner: 'phoebe',
    icon: '☀️',
    tag: '菲比 · 星辉核爆',
    maxLevel: 3,
    description: '【赦罪】下【重击·星辉】爆炸范围 +50%，对瘫痪目标暴伤 +65%！',
    tradeoff: '代价：赦罪时祈愿回复速度 -15%',
    flavor: '金色审判从不讲情面。',
  },
  scarlet_parry: {
    id: 'scarlet_parry',
    name: '绯红逆势谱章',
    owner: 'phrolova',
    icon: '🎵',
    tag: '弗洛洛 · 弹反乐声',
    maxLevel: 3,
    description: '每次成功【逆势回击（弹反）】直接填满弗洛洛 2 枚【乐声】并 +1 余响！',
    flavor: '“铛——”的声音就是最完美的起拍。',
  },
  aftersound_echo: {
    id: 'aftersound_echo',
    name: '无尽余响回声',
    owner: 'phrolova',
    icon: '🎼',
    tag: '弗洛洛 · 余响成长',
    maxLevel: 3,
    description: '【余响】叠层效率翻倍，【谱曲终末】牵引范围扩大并降低敌人白条 25%！',
    flavor: '余音绕梁，越打越疼。',
  },
  hecate_encore: {
    id: 'hecate_encore',
    name: '赫卡忒安可协奏',
    owner: 'phrolova',
    icon: '🎭',
    tag: '弗洛洛 · 幻影连携',
    maxLevel: 3,
    description: '【指挥状态】延长 6 秒，且 Q 键触发赫卡忒强化斩击追加双倍彼岸花爆破！',
    tradeoff: '代价：释放后弗洛洛暂时失去自身护盾',
    flavor: '即使切走领队，她的指挥棒仍在舞台中央。',
  },
  shiny_luck: {
    id: 'shiny_luck',
    name: '异相共鸣罗盘',
    owner: 'echo',
    icon: '🌈',
    tag: '奇遇 · 异相概率',
    maxLevel: 3,
    description: '稀有【异相（闪光）声骸】刷新率翻倍，吸收后额外回 25 HP 与 30 演出票！',
    flavor: '彩虹星光闪过的时候，千万别放它跑掉！',
  },
  long_witchtime: {
    id: 'long_witchtime',
    name: '滞留时之砂',
    owner: 'common',
    icon: '⏳',
    tag: '极限闪避 · 时停',
    maxLevel: 3,
    description: '【极限闪避】时停延长至 1.2 秒，且触发时自动免费施放一次主声骸 Q 技！',
    flavor: '世界变慢的那一秒，足够改写整场战局。',
  },
  echo_overdrive: {
    id: 'echo_overdrive',
    name: '无垢声骸调律',
    owner: 'echo',
    icon: '🔮',
    tag: '声骸 · 冷却伤害',
    maxLevel: 3,
    description: 'Q 键声骸技能冷却 -22%，伤害与削韧能力 +45%！',
    flavor: '主声骸才是隐藏的第三位队友。',
  },
  concerto_rush: {
    id: 'concerto_rush',
    name: '变奏协鸣加速',
    owner: 'common',
    icon: '🔄',
    tag: '切人 · 协奏循环',
    maxLevel: 3,
    description: '协奏能量获取速度 +40%，每次【变奏切人】回复全队 14 HP！',
    flavor: '切人越丝滑，伤害越高。',
  },
  counter_quake: {
    id: 'counter_quake',
    name: '破韧惊雷回响',
    owner: 'common',
    icon: '⚡',
    tag: '弹反 · 全场震荡',
    maxLevel: 3,
    description: '【逆势回击】额外触发半径 260px 破韧冲击波，削韧翻倍！',
    tradeoff: '代价：受击伤害 +15%',
    flavor: '把 Boss 按在地上跪着输出！',
  },
  frazzle_spread: {
    id: 'frazzle_spread',
    name: '光噪连锁传染',
    owner: 'phoebe',
    icon: '✨',
    tag: '衍射 · 扩散',
    maxLevel: 3,
    description: '带有【光噪效应】的敌人阵亡时，将 3 层光噪传染给周围 200px 敌群！',
    flavor: '一点圣光，燎原整个草原。',
  },
  moonlit_blessing: {
    id: 'moonlit_blessing',
    name: '月照无瑕之誓',
    owner: 'common',
    icon: '🌙',
    tag: '高风险 · 全能',
    maxLevel: 3,
    description: '华丽度【S / SSS】时全伤害 +45%、共鸣解放充能 +35%！',
    tradeoff: '代价：最大生命上限 -15%',
    flavor: '只要不挨打，你就是全息6战神。',
  },
  mimic_fortune: {
    id: 'mimic_fortune',
    name: '奇藏贪婪骰子',
    owner: 'echo',
    icon: '🎁',
    tag: '奇遇 · 掉宝',
    maxLevel: 3,
    description: '欺诈奇藏与精英声骸 100% 额外掉落回血烤串与双倍紫色/金色声骸！',
    tradeoff: '代价：欺诈奇藏咬人伤害 +35%',
    flavor: '高风险宝箱里装的都是好东西！',
  },
  red_hunter: {
    id: 'red_hunter',
    name: '屠红名悬赏令',
    owner: 'common',
    icon: '☠️',
    tag: '高危 · 破甲',
    maxLevel: 3,
    description: '对【120 级红名怪】与 4C Boss 的伤害 +35%、削韧 +30%！',
    flavor: '主动去踢馆红名精英吧！',
  },
  golden_ring: {
    id: 'golden_ring',
    name: '黄金双圈宽容',
    owner: 'common',
    icon: '🛡️',
    tag: '弹反 · 窗口',
    maxLevel: 3,
    description: '黄白双圈逆势回击判定窗口 +90ms，成功时回复 10% 协奏与 20% 祈愿！',
    flavor: '手感好到连续四声「铛铛铛铛」！',
  },
};

export const ALL_METAPHOR_IDS = Object.keys(METAPHOR_DEFS) as UpgradeMetaphorId[];

export const BOSS_ECHO_META: Record<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate', { name: string; subtitle: string; spawnSec: number }> = {
  sentry_construct: {
    name: '异构武装',
    subtitle: '2:00 怒涛级 (4C) · 击败进入「焚炎悲恸荒原」',
    spawnSec: 120,
  },
  dragon_of_dirge: {
    name: '叹息古龙',
    subtitle: '4:00 怒涛级 (4C) · 击败进入「彼岸终末歌剧院」',
    spawnSec: 240,
  },
  nightmare_hecate: {
    name: '梦魇·赫卡忒',
    subtitle: '6:00 周本级 (4C) · 四连甩鞭终极死斗！',
    spawnSec: 360,
  },
};
