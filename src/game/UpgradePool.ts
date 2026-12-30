import type { BossKind, EvolutionId, RelicId, WeaponId } from './types';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  owner: 'phoebe' | 'phrolova';
  icon: string;
  accent: string;
  tag: string;
  maxLevel: number;
  baseDesc: string;
  levelDescs: [string, string, string, string, string];
  flavor: string;
  partnerWeapon: WeaponId;
  evolutionId: EvolutionId;
}

export interface EvolutionDef {
  id: EvolutionId;
  name: string;
  icon: string;
  accent: string;
  weaponA: WeaponId;
  weaponB: WeaponId;
  subtitle: string;
  description: string;
  flavor: string;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  icon: string;
  accent: string;
  owner: 'phoebe' | 'phrolova' | 'duo' | 'common';
  tag: string;
  maxLevel: number;
  description: string;
  flavor: string;
}

export interface BossDef {
  kind: BossKind;
  name: string;
  subtitle: string;
  spawnSec: number;
  icon: string;
  accent: string;
  mechanic: string;
  phoebeIntro: string;
  phrolovaIntro: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  roast_skewer: {
    id: 'roast_skewer',
    name: '回旋圣光烤串',
    owner: 'phoebe',
    icon: '🍢',
    accent: '#f59e0b',
    tag: '烤串 · 灼烧',
    maxLevel: 5,
    baseDesc: '环绕并飞旋穿刺敌人，命中留下“真香”火焰灼烧区',
    levelDescs: [
      '召唤 2 串回旋圣光烤串环绕飞舞，留灼烧区',
      '烤串增至 3 串，伤害 +30%，灼烧范围扩大',
      '额外每隔 2.4 秒朝近敌甩出穿透火烤串',
      '烤串增至 4 串，转速与伤害 +35%',
      '【满级】烤串附带圣光爆香，与彼岸花进化超武！',
    ],
    flavor: '“趁热吃！顺便帮怪也烤到七分熟！”',
    partnerWeapon: 'spider_lily',
    evolutionId: 'hell_bbq_symphony',
  },
  picnic_basket: {
    id: 'picnic_basket',
    name: '野餐篮空投',
    owner: 'phoebe',
    icon: '🧺',
    accent: '#10b981',
    tag: '空投 · 惊喜',
    maxLevel: 5,
    baseDesc: '周期空投野餐篮砸晕敌人，爆出烤串/辣椒/焦黑彩蛋',
    levelDescs: [
      '每隔 4.2 秒空投野餐篮，砸晕并掉落零食',
      '冷却缩短至 3.5 秒，砸击伤害与范围 +30%',
      '提高回血烤串与辣椒加速掉落率',
      '一次空投 2 个野餐篮！眩晕时间延长',
      '【满级】焦黑烤串喷火威力翻倍，与演出票进化超武！',
    ],
    flavor: '“呀，这篮子好像装了点奇怪的东西？”',
    partnerWeapon: 'ticket_blade',
    evolutionId: 'vip_picnic_seat',
  },
  starlight_hat: {
    id: 'starlight_hat',
    name: '大草帽星光弹幕',
    owner: 'phoebe',
    icon: '👒',
    accent: '#60a5fa',
    tag: '弹跳 · 乱射',
    maxLevel: 5,
    baseDesc: '朝四周胡乱倾泻高弹跳星星光弹，连弹越多越快乐',
    levelDescs: [
      '每隔 1.4 秒乱射 3 颗弹跳星星光弹',
      '光弹增至 5 颗，可弹射 2 次',
      '伤害 +35%，光弹命中时额外爆出星屑',
      '光弹增至 7 颗，弹射 3 次且移速更快',
      '【满级】每发附带双倍弹跳，与追魂音符进化超武！',
    ],
    flavor: '“帽子没飞出去，飞出去的是星星哦！”',
    partnerWeapon: 'deadeye_note',
    evolutionId: 'duet_resonator',
  },
  spider_lily: {
    id: 'spider_lily',
    name: '彼岸花印记阵',
    owner: 'phrolova',
    icon: '🌺',
    accent: '#e11d48',
    tag: '印记 · 踩拍爆破',
    maxLevel: 5,
    baseDesc: '在敌人脚下种下彼岸花，踩拍时全部引爆连锁炸裂',
    levelDescs: [
      '周期在 3 名敌人脚下种下绯红彼岸花印记',
      '同时种植 5 朵，踩拍爆破范围 +28%',
      '引爆伤害 +40%，爆破后短暂减速敌人',
      '种植 7 朵并自动传染相邻敌人',
      '【满级】Perfect 引发双倍连锁，与烤串进化超武！',
    ],
    flavor: '“……别站在花上发呆，第四拍按下去。”',
    partnerWeapon: 'roast_skewer',
    evolutionId: 'hell_bbq_symphony',
  },
  deadeye_note: {
    id: 'deadeye_note',
    name: '死鱼眼追魂音符',
    owner: 'phrolova',
    icon: '🎵',
    accent: '#8b5cf6',
    tag: '索敌 · 易伤',
    maxLevel: 5,
    baseDesc: '自动索敌的高穿透八分音符，附加减速与易伤标记',
    levelDescs: [
      '弗诺诺释放 2 枚追魂音符，附带易伤 +15%',
      '音符增至 3 枚，穿透 +1，伤害 +25%',
      '易伤提升至 +25%，并略微减速敌人',
      '音符增至 4 枚，发射频率提升 25%',
      '【满级】音符自带重击回响，与星光弹幕进化超武！',
    ],
    flavor: '“连音符都懒得转弯，但就是能追上你。”',
    partnerWeapon: 'starlight_hat',
    evolutionId: 'duet_resonator',
  },
  ticket_blade: {
    id: 'ticket_blade',
    name: '过期演出票飞刃',
    owner: 'phrolova',
    icon: '🎫',
    accent: '#f43f5e',
    tag: '扇形 · 暴击返冷',
    maxLevel: 5,
    baseDesc: '朝鼠标光标扇形齐射过期门票，暴击返还冷却时间',
    levelDescs: [
      '向光标方向扇形发射 3 张锋利演出票',
      '齐射增至 5 张，暴击率 +10%',
      '伤害 +35%，飞刃穿透 +1',
      '齐射增至 7 张，暴击返还冷却翻倍',
      '【满级】飞刃绽放金色检票光效，与野餐篮进化超武！',
    ],
    flavor: '“退票窗口早已关闭，请收下这张飞刃。”',
    partnerWeapon: 'picnic_basket',
    evolutionId: 'vip_picnic_seat',
  },
};

export const EVOLUTIONS: Record<EvolutionId, EvolutionDef> = {
  hell_bbq_symphony: {
    id: 'hell_bbq_symphony',
    name: '地狱烧烤交响曲',
    icon: '🔥',
    accent: '#ea580c',
    weaponA: 'roast_skewer',
    weaponB: 'spider_lily',
    subtitle: '超武进化 · 烤串 × 彼岸花',
    description: '每逢重拍召唤巨型火焰彼岸花烤架阵，持续烤熟范围内敌人并概率掉回血肉串！',
    flavor: '“彼岸花开的时候，肉刚好滋滋冒油。”',
  },
  duet_resonator: {
    id: 'duet_resonator',
    name: '没头脑与不高兴二重奏',
    icon: '⚡',
    accent: '#eab308',
    weaponA: 'starlight_hat',
    weaponB: 'deadeye_note',
    subtitle: '超武进化 · 星光弹幕 × 追魂音符',
    description: '共鸣琴弦化为高能双色激光弦！每拍自动发射贯穿全屏的金绯交叉射线！',
    flavor: '“吵死了——不过，合拍的时候还不赖。”',
  },
  vip_picnic_seat: {
    id: 'vip_picnic_seat',
    name: 'VIP 野餐终末席位',
    icon: '👑',
    accent: '#db2777',
    weaponA: 'picnic_basket',
    weaponB: 'ticket_blade',
    subtitle: '超武进化 · 野餐篮 × 演出票飞刃',
    description: '展开巨型移动野餐结界：结界内敌人减速 50%、我方攻速翻倍并自动回收全图经验！',
    flavor: '“贵宾席限两位，不请自来的小怪统统买单。”',
  },
};

export const RELICS: Record<RelicId, RelicDef> = {
  vintage_ticket: {
    id: 'vintage_ticket',
    name: '绝版演出票',
    icon: '🎟️',
    accent: '#f59e0b',
    owner: 'common',
    tag: '成长 · 掉落',
    maxLevel: 4,
    description: '经验值与演出票掉落 +30% / 级',
    flavor: '听说集齐一百张就能请弗诺诺笑一次。',
  },
  giant_sunhat: {
    id: 'giant_sunhat',
    name: '超大防晒草帽',
    icon: '⛱️',
    accent: '#3b82f6',
    owner: 'phoebe',
    tag: '护盾 · 免伤',
    maxLevel: 4,
    description: '每 15 秒（每级 -2s）抵挡一次任意伤害并反弹光环',
    flavor: '挡紫外线，顺便挡一下大号音波。',
  },
  spicy_cumin: {
    id: 'spicy_cumin',
    name: '特辣孜然粉',
    icon: '🌶️',
    accent: '#ef4444',
    owner: 'phoebe',
    tag: '火焰 · 移速',
    maxLevel: 4,
    description: '烤串与灼烧伤害 +25%，菲比移速 +8% / 级',
    flavor: '哈——好辣好香好想再跑快一点！',
  },
  phrolova_painkiller: {
    id: 'phrolova_painkiller',
    name: '弗诺诺的止痛药',
    icon: '💊',
    accent: '#a855f7',
    owner: 'phrolova',
    tag: '节拍 · 容错',
    maxLevel: 3,
    description: '踩拍 Perfect 与 Good 判定窗口 +40ms / 级',
    flavor: '“看你按错拍子我太阳穴都要炸了，吃一颗。”',
  },
  taut_string: {
    id: 'taut_string',
    name: '拉紧的琴弦',
    icon: '🎻',
    accent: '#ec4899',
    owner: 'duo',
    tag: '琴弦 · 强化',
    maxLevel: 4,
    description: '共鸣琴弦宽度 +40%，切割与拽回伤害 +55% / 级',
    flavor: '再拉紧一点，弹起来的声音更清脆。',
  },
  half_skewer: {
    id: 'half_skewer',
    name: '半块没吃完的肉串',
    icon: '🍖',
    accent: '#d97706',
    owner: 'phoebe',
    tag: '保命 · 复活',
    maxLevel: 1,
    description: '濒死时触发双人彩蛋台词，满血复活并震飞周围敌人！',
    flavor: '“呜哇别死呀，我分你一半……”',
  },
  sheet_music_stand: {
    id: 'sheet_music_stand',
    name: '歪掉的谱架',
    icon: '🎼',
    accent: '#6366f1',
    owner: 'phrolova',
    tag: '任意主拍 · 节奏',
    maxLevel: 3,
    description: '解锁【任意主拍】均可触发指挥重击！全武器冷却 -12% / 级',
    flavor: '虽然歪了，但节奏反而更自由了。',
  },
  picnic_thermos: {
    id: 'picnic_thermos',
    name: '冰镇柠檬茶壶',
    icon: '🍋',
    accent: '#84cc16',
    owner: 'common',
    tag: '回复 · 续航',
    maxLevel: 3,
    description: '每秒回复 1.5 HP，拾取烤串治疗量 +30% / 级',
    flavor: '烤串配柠檬茶，幸福感加倍！',
  },
  baton_rosin: {
    id: 'baton_rosin',
    name: '指挥棒松香',
    icon: '🪄',
    accent: '#e11d48',
    owner: 'phrolova',
    tag: '攻速 · 暴击',
    maxLevel: 4,
    description: '弗诺诺攻速 +18%，全队暴击率 +8% / 级',
    flavor: '一丝不苟的指挥家必备保养品。',
  },
  stray_sparkle: {
    id: 'stray_sparkle',
    name: '笨蛋星光贴纸',
    icon: '✨',
    accent: '#eab308',
    owner: 'phoebe',
    tag: '充能 · 弹射',
    maxLevel: 3,
    description: '没头脑槽获取 +35%，菲比弹幕伤害 +18% / 级',
    flavor: '贴在额头上好像会变聪明一点……大概吧。',
  },
  earplugs: {
    id: 'earplugs',
    name: '走音专用耳塞',
    icon: '🎧',
    accent: '#14b8a6',
    owner: 'common',
    tag: '减伤 · 击退',
    maxLevel: 3,
    description: '受到伤害 -14%，被击中时释放声波击退周围敌人',
    flavor: '哪怕全世界都在走音，也能保持优雅。',
  },
  bbq_apron: {
    id: 'bbq_apron',
    name: '防油小围裙',
    icon: '🧣',
    accent: '#f97316',
    owner: 'common',
    tag: '生命 · 护甲',
    maxLevel: 4,
    description: '最大生命值 +28，护甲值 +2 / 级，并立即回复 28 HP',
    flavor: '可爱图案能挡住八成油渍和九成攻击。',
  },
  magnet_fork: {
    id: 'magnet_fork',
    name: '磁力叉子',
    icon: '🍴',
    accent: '#0ea5e9',
    owner: 'common',
    tag: '磁吸 · 拾取',
    maxLevel: 3,
    description: '经验宝石与零食磁吸范围 +45% / 级',
    flavor: '别问为什么叉子能吸音符，总之很好用！',
  },
  metronome_weight: {
    id: 'metronome_weight',
    name: '铅锤节拍器',
    icon: '⏱️',
    accent: '#7c3aed',
    owner: 'phrolova',
    tag: '重拍 · 爆伤',
    maxLevel: 4,
    description: '指挥重拍音浪范围 +25%，伤害 +30% / 级',
    flavor: '咚——！这下全场都听见拍子了。',
  },
  red_ribbon: {
    id: 'red_ribbon',
    name: '绯红蝴蝶结',
    icon: '🎀',
    accent: '#be123c',
    owner: 'duo',
    tag: '指挥 · 暴伤',
    maxLevel: 3,
    description: '嫌弃/指挥槽获取 +38%，暴击伤害 +25% / 级',
    flavor: '和弗诺诺麻花辫上的款式一模一样。',
  },
  encore_bell: {
    id: 'encore_bell',
    name: '安可摇铃',
    icon: '🔔',
    accent: '#fbbf24',
    owner: 'duo',
    tag: '协奏 · 大招',
    maxLevel: 3,
    description: '双人协奏过载持续时间 +3 秒，双槽充能速度 +18% / 级',
    flavor: '再来一首！再来一首！观众不肯散场！',
  },
};

export const BOSS_DEFS: Record<BossKind, BossDef> = {
  tuba_giant: {
    kind: 'tuba_giant',
    name: '走调大号巨怪',
    subtitle: '2:00 精英头目 · 破音铜管系',
    spawnSec: 120,
    icon: '📯',
    accent: '#d97706',
    mechanic: '释放环形音波弹幕；自带声波护盾，须靠精准踩拍音浪震碎！',
    phoebeIntro: '哇！好大一只会吹泡泡的大喇叭！',
    phrolovaIntro: '那是走调大号……趁第四拍踩响，震碎它的破盾。',
  },
  charcoal_knight: {
    kind: 'charcoal_knight',
    name: '烧烤摊城管·焦炭骑士',
    subtitle: '4:00 精英头目 · 无证执法系',
    spawnSec: 240,
    icon: '🛡️',
    accent: '#b91c1c',
    mechanic: '红圈预告后高速冲锋并封锁地面火线，善用 Shift 滑铲与琴弦反切！',
    phoebeIntro: '救命！我的烤串摊没办证啊啊啊！',
    phrolovaIntro: '早让你别在花丛里生火。躲开火线，用琴弦拉住它。',
  },
  finale_maestro: {
    kind: 'finale_maestro',
    name: '终末交响指挥官·失控节拍王',
    subtitle: '6:00 终极头目 · 二阶段交响战',
    spawnSec: 360,
    icon: '👑',
    accent: '#9333ea',
    mechanic: '二阶段狂暴变身：召唤节拍安全区与旋转绯红激光，合奏击败它！',
    phoebeIntro: '弗诺诺！最后一首啦，把星星和烤串全砸上去！',
    phrolovaIntro: '……真拿你没办法。跟紧我的指挥棒，绝不许乱跑！',
  },
};

export const ALL_WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const ALL_RELIC_IDS = Object.keys(RELICS) as RelicId[];
export const ALL_EVOLUTION_IDS = Object.keys(EVOLUTIONS) as EvolutionId[];
export const ALL_BOSS_KINDS: BossKind[] = ['tuba_giant', 'charcoal_knight', 'finale_maestro'];
