import type { CharacterId } from '../game/types';

export type IllusiveRelicRarity = 'gold' | 'purple' | 'curse';

export type IllusiveArchetype =
  | 'signature'
  | 'parry_thunder'
  | 'quickswap'
  | 'crit_vamp'
  | 'bbq_gambler'
  | 'echo_energy'
  | 'curse';

export interface IllusiveRelicDef {
  id: string;
  name: string;
  icon: string;
  rarity: IllusiveRelicRarity;
  archetype: IllusiveArchetype;
  owner?: CharacterId;
  maxLevel: number;
  desc: string;
  flavor: string;
}

export interface OwnedIllusiveRelic {
  id: string;
  level: number;
}

/**
 * 24 Core Illusive Realm Relics / Metaphors (4 Signature Hero Relics + 16 Build-Defining
 * Relics + 4 Removable Curses) — powers high-replayability roguelike synergies!
 */
export const ILLUSIVE_RELICS: IllusiveRelicDef[] = [
  // === 4 Role-Specific Golden Signature Relics ===
  {
    id: 'phoebe_twin_prism',
    name: '双棱镜折射',
    icon: '🪞',
    rarity: 'gold',
    archetype: 'signature',
    owner: 'phoebe',
    maxLevel: 3,
    desc: '菲比专属：镜之环上限 +1/级，哥特圣剑雨额外追加 +2 柄圣剑，折射伤害 +35%/级！',
    flavor: '“一面不够就两面，圣光几何学的尽头是全屏激光网！”',
  },
  {
    id: 'phrolova_eternal_requiem',
    name: '永动安魂曲',
    icon: '🌺',
    rarity: 'gold',
    archetype: 'signature',
    owner: 'phrolova',
    maxLevel: 3,
    desc: '弗洛洛专属：开大指挥期间每秒自动绽放彼岸花，赫卡忒攻击频率 +50% 且追击冷却减半！',
    flavor: '“乐谱没有休止符，谢幕只是下一章的前奏。”',
  },
  {
    id: 'zani_endless_overtime',
    name: '不灭加班魂',
    icon: '🔥',
    rarity: 'gold',
    archetype: 'signature',
    owner: 'zani',
    maxLevel: 3,
    desc: '赞妮专属：大招烈焰大剑持续时间 +6 秒，完美盾反直接触发全屏炽焰冲击波！',
    flavor: '“加到天亮也没关系——只要咖啡够浓、大剑够烫！”',
  },
  {
    id: 'shorekeeper_butterfly_swarm',
    name: '星海蝶群',
    icon: '🦋',
    rarity: 'gold',
    archetype: 'signature',
    owner: 'shorekeeper',
    maxLevel: 3,
    desc: '守岸人专属：化蝶穿梭期间持续释放追踪蓝晶蝴蝶，并每秒为全队回复协奏与共鸣能量！',
    flavor: '“星海中的每一只蓝蝶，都在回应你的归途。”',
  },

  // === 16 Build-Defining Archetype Relics & Metaphors ===
  {
    id: 'parry_thunder_core',
    name: '天雷逆势引',
    icon: '⚡',
    rarity: 'gold',
    archetype: 'parry_thunder',
    maxLevel: 3,
    desc: '弹反核爆流：每次逆势回击成功，立刻在敌群降下 3 道追踪天雷柱（每级 +45% 雷伤）！',
    flavor: '“铛”一声之后，头顶就开始打雷了。',
  },
  {
    id: 'quickswap_phantom_amp',
    name: '幻梦合轴核',
    icon: '👥',
    rarity: 'gold',
    archetype: 'quickswap',
    maxLevel: 3,
    desc: '合轴残影流：脱手合轴残影留场伤害 +60%/级，且切人瞬切冷却归零、每次切人附带加速！',
    flavor: '三个人的残影同时在场上，Boss 根本不知道该打谁。',
  },
  {
    id: 'vamp_crit_fang',
    name: '绯红嗜血獠牙',
    icon: '🩸',
    rarity: 'gold',
    archetype: 'crit_vamp',
    maxLevel: 3,
    desc: '暴击吸血狂战流：暴击率 +18%/级，每次暴击回复全队 3 点生命（冷却 0.25s）！',
    flavor: '越暴越满血，烤串摊主看了直呼失业。',
  },
  {
    id: 'bbq_gambler_skewer',
    name: '烤串神签盲盒',
    icon: '🍢',
    rarity: 'gold',
    archetype: 'bbq_gambler',
    maxLevel: 3,
    desc: '烤串赌狗流：战斗中每 8 秒随机触发神签效果（天降烤串陨石 / 必暴狂欢 / 极速冲刺 / 奇境金币雨）！',
    flavor: '“老板再来一串！赌的就是那 1% 的隐藏孜然！”',
  },
  {
    id: 'echo_resonance_crown',
    name: '声骸共鸣王冠',
    icon: '👑',
    rarity: 'gold',
    archetype: 'echo_energy',
    maxLevel: 3,
    desc: '声骸大核流：主声骸 Q 技伤害 +70%/级、冷却时间 -28%，施放时额外削韧 +40%！',
    flavor: '戴上王冠，4C 周本声骸才是真正的隐藏主 C。',
  },
  {
    id: 'concerto_perpetuum',
    name: '协奏永动机',
    icon: '🔄',
    rarity: 'purple',
    archetype: 'quickswap',
    maxLevel: 3,
    desc: '协奏能量获取 +60%/级，每次变奏切人落地触发大范围金雷震爆！',
    flavor: '切人就像呼吸一样自然。',
  },
  {
    id: 'frazzle_overclock',
    name: '光噪超频透镜',
    icon: '✨',
    rarity: 'purple',
    archetype: 'signature',
    maxLevel: 3,
    desc: '衍射光噪伤害 +65%/级，每次施加光噪额外附加 +2 层，叠满瞬间炸裂！',
    flavor: '赞妮和菲比看了同时露出灿烂笑容。',
  },
  {
    id: 'berserk_low_hp',
    name: '背水狂战契约',
    icon: '⚔️',
    rarity: 'purple',
    archetype: 'crit_vamp',
    maxLevel: 3,
    desc: '生命低于 65% 时攻击力 +45%/级、暴击伤害 +35%，险境反杀必备！',
    flavor: '“血条越短，出刀越狠。”',
  },
  {
    id: 'stagger_executioner',
    name: '破韧处刑铁锤',
    icon: '🔨',
    rarity: 'purple',
    archetype: 'parry_thunder',
    maxLevel: 3,
    desc: '全队削韧效率 +50%/级，对破韧瘫痪目标造成的伤害额外提升 +45%！',
    flavor: '白条归零的那一刻，比赛已经结束了。',
  },
  {
    id: 'dodge_mirage_blade',
    name: '时停星芒刃',
    icon: '💫',
    rarity: 'purple',
    archetype: 'quickswap',
    maxLevel: 3,
    desc: '极限闪避时自动发射 4 枚追踪星刃，并回复全队 12 点生命值！',
    flavor: '擦弹瞬间反手四刀，优雅永不过时。',
  },
  {
    id: 'golden_coin_magnet',
    name: '拉古那招财猫',
    icon: '🐱',
    rarity: 'purple',
    archetype: 'bbq_gambler',
    maxLevel: 3,
    desc: '所有房间获得的奇境币 +40%/级，全队最大生命上限 +25%！',
    flavor: '黑市老板一看到这只猫就知道大客户来了。',
  },
  {
    id: 'aerial_meteor_boots',
    name: '星跃陨落战靴',
    icon: '🥾',
    rarity: 'purple',
    archetype: 'parry_thunder',
    maxLevel: 3,
    desc: '钩锁与跳板滞空后的下落猛击范围 +55%、伤害 +85%/级，冷却减半！',
    flavor: '从天而降的掌法，专治浮空神龙。',
  },
  {
    id: 'prism_counter_mirror',
    name: '折光反伤斗篷',
    icon: '🛡️',
    rarity: 'purple',
    archetype: 'parry_thunder',
    maxLevel: 3,
    desc: '弹反、光盾或盾反格挡成功时，接下来 5 秒全队攻击力 +35%/级！',
    flavor: '打在我盾上的每一发子弹，都会加倍奉还。',
  },
  {
    id: 'rhythm_metronome_heart',
    name: '124BPM 节拍之心',
    icon: '🎵',
    rarity: 'purple',
    archetype: 'echo_energy',
    maxLevel: 3,
    desc: '全队基础攻击力 +24%/级，技能冷却缩减 15%！',
    flavor: '踩准节拍，一切攻击都会化作华丽乐章。',
  },
  {
    id: 'skewer_feast_pack',
    name: '炭烤圣餐补给袋',
    icon: '🍖',
    rarity: 'purple',
    archetype: 'bbq_gambler',
    maxLevel: 3,
    desc: '每次进入战斗房自动恢复 18% 生命，并在开局 15 秒内攻击力 +25%/级！',
    flavor: '吃饱了才有力气拆周本 Boss！',
  },
  {
    id: 'astral_overload_orb',
    name: '星海超载核心',
    icon: '🌌',
    rarity: 'gold',
    archetype: 'echo_energy',
    maxLevel: 3,
    desc: 'G 键合体终结技充能速度 +80%/级、核爆伤害 +55%，开局自带 40% 合体能量！',
    flavor: '双人同按 G 的那一刻，整个星海都在共鸣。',
  },

  // === 4 Removable Negative Curses ===
  {
    id: 'curse_overtime_fatigue',
    name: '诅咒 · 社畜黑眼圈',
    icon: '😵',
    rarity: 'curse',
    archetype: 'curse',
    maxLevel: 1,
    desc: '负面诅咒：全队移动速度降低 12%（可在「调谐黑市」花费奇境币净化）。',
    flavor: '“昨晚到底是谁说再打一把全息就睡的？”',
  },
  {
    id: 'curse_burnt_skewer',
    name: '诅咒 · 焦黑烤串胃',
    icon: '🖤',
    rarity: 'curse',
    archetype: 'curse',
    maxLevel: 1,
    desc: '负面诅咒：最大生命上限降低 15%（可在「调谐黑市」净化）。',
    flavor: '烤焦的肉串虽然香，但胃有点抗议。',
  },
  {
    id: 'curse_out_of_tune',
    name: '诅咒 · 走音五线谱',
    icon: '🎼',
    rarity: 'curse',
    archetype: 'curse',
    maxLevel: 1,
    desc: '负面诅咒：所有技能冷却时间延长 18%（可在「调谐黑市」净化）。',
    flavor: '弗洛洛听完差点把指挥棒折断。',
  },
  {
    id: 'curse_greed_shackle',
    name: '诅咒 · 贪婪重枷',
    icon: '⛓️',
    rarity: 'curse',
    archetype: 'curse',
    maxLevel: 1,
    desc: '负面诅咒：受到的敌方伤害提高 20%（可在「调谐黑市」净化）。',
    flavor: '白嫖的奇境币，暗中早就标好了价格。',
  },
];

export const ILLUSIVE_RELIC_MAP: Record<string, IllusiveRelicDef> = Object.fromEntries(
  ILLUSIVE_RELICS.map((r) => [r.id, r])
);

export const GOLD_ILLUSIVE_RELICS = ILLUSIVE_RELICS.filter((r) => r.rarity === 'gold');
export const PURPLE_ILLUSIVE_RELICS = ILLUSIVE_RELICS.filter((r) => r.rarity === 'purple');
export const CURSE_ILLUSIVE_RELICS = ILLUSIVE_RELICS.filter((r) => r.rarity === 'curse');
export const POSITIVE_ILLUSIVE_RELICS = ILLUSIVE_RELICS.filter((r) => r.rarity !== 'curse');

export interface IllusiveBonusSummary {
  atkPct: number;
  critRate: number; // 0..1
  critDmg: number; // additive
  moveSpeedMult: number;
  maxHpMult: number;
  dmgTakenMult: number;
  cdMult: number;
  coinMult: number;
  concertoMult: number;
  echoDmgMult: number;
  echoCdMult: number;
  vibShredMult: number;
  staggerBonusDmg: number;
  quickSwapDmgMult: number;
  zeroSwapCd: boolean;
  parryThunderLv: number;
  vampCritHeal: number;
  bbqGamblerLv: number;
  phoebeExtraRings: number;
  phoebeExtraSwords: number;
  phrolovaAutoLilyLv: number;
  zaniExtraBerserkSec: number;
  zaniParryWaveLv: number;
  shorekeeperGlideSwarmLv: number;
  dodgeMirageLv: number;
  frazzleOverclockLv: number;
  berserkLowHpLv: number;
  aerialMeteorLv: number;
  prismCounterLv: number;
  skewerFeastLv: number;
  astralOverloadLv: number;
  curseCount: number;
}

export function computeIllusiveBonuses(owned: OwnedIllusiveRelic[]): IllusiveBonusSummary {
  const lv = (id: string) => owned.find((r) => r.id === id)?.level ?? 0;
  const has = (id: string) => lv(id) > 0;

  let atkPct = lv('rhythm_metronome_heart') * 0.24;
  const critRate = lv('vamp_crit_fang') * 0.18;
  const critDmg = lv('berserk_low_hp') > 0 ? 0.35 : 0;
  let moveSpeedMult = 1;
  let maxHpMult = 1 + lv('golden_coin_magnet') * 0.25;
  let dmgTakenMult = 1;
  let cdMult = Math.pow(0.85, lv('rhythm_metronome_heart'));
  let curseCount = 0;

  if (has('curse_overtime_fatigue')) { moveSpeedMult *= 0.88; curseCount++; }
  if (has('curse_burnt_skewer')) { maxHpMult *= 0.85; curseCount++; }
  if (has('curse_out_of_tune')) { cdMult *= 1.18; curseCount++; }
  if (has('curse_greed_shackle')) { dmgTakenMult *= 1.2; curseCount++; }

  // Small extra ATK boost per signature relic for immediate crisp scaling
  atkPct += (lv('phoebe_twin_prism') + lv('phrolova_eternal_requiem') + lv('zani_endless_overtime') + lv('shorekeeper_butterfly_swarm')) * 0.08;

  return {
    atkPct,
    critRate,
    critDmg,
    moveSpeedMult,
    maxHpMult,
    dmgTakenMult,
    cdMult,
    coinMult: 1 + lv('golden_coin_magnet') * 0.4,
    concertoMult: 1 + lv('concerto_perpetuum') * 0.6,
    echoDmgMult: 1 + lv('echo_resonance_crown') * 0.7,
    echoCdMult: Math.pow(0.72, lv('echo_resonance_crown')),
    vibShredMult: 1 + lv('stagger_executioner') * 0.5,
    staggerBonusDmg: lv('stagger_executioner') * 0.45,
    quickSwapDmgMult: 1 + lv('quickswap_phantom_amp') * 0.6,
    zeroSwapCd: has('quickswap_phantom_amp'),
    parryThunderLv: lv('parry_thunder_core'),
    vampCritHeal: lv('vamp_crit_fang') * 3,
    bbqGamblerLv: lv('bbq_gambler_skewer'),
    phoebeExtraRings: lv('phoebe_twin_prism'),
    phoebeExtraSwords: lv('phoebe_twin_prism') * 2,
    phrolovaAutoLilyLv: lv('phrolova_eternal_requiem'),
    zaniExtraBerserkSec: lv('zani_endless_overtime') * 6,
    zaniParryWaveLv: lv('zani_endless_overtime'),
    shorekeeperGlideSwarmLv: lv('shorekeeper_butterfly_swarm'),
    dodgeMirageLv: lv('dodge_mirage_blade'),
    frazzleOverclockLv: lv('frazzle_overclock'),
    berserkLowHpLv: lv('berserk_low_hp'),
    aerialMeteorLv: lv('aerial_meteor_boots'),
    prismCounterLv: lv('prism_counter_mirror'),
    skewerFeastLv: lv('skewer_feast_pack'),
    astralOverloadLv: lv('astral_overload_orb'),
    curseCount,
  };
}
