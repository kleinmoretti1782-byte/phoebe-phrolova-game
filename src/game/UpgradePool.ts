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
  tradeoff: string;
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
    tag: '引燃炭桶 · 破甲',
    maxLevel: 5,
    baseDesc: '环绕飞旋烤串留下灼烧区，可主动引爆地图上的红油炭炉桶！',
    levelDescs: [
      '召唤 2 串回旋烤串（可击碎木箱并引爆红油桶）',
      '增至 3 串，命中叠加易伤并扩大留火范围',
      '每隔 2.4 秒额外掷出穿透烤串，可远程点燃炭桶',
      '增至 4 串，转速显著提升，烤穿盾卫侧翼',
      '【满级】附带圣光爆香，与彼岸花进化超武！',
    ],
    flavor: '“趁热！前面那个红桶好像也能顺便烤着！”',
    partnerWeapon: 'spider_lily',
    evolutionId: 'hell_bbq_symphony',
  },
  picnic_basket: {
    id: 'picnic_basket',
    name: '野餐篮空投',
    owner: 'phoebe',
    icon: '🧺',
    accent: '#10b981',
    tag: '砸晕 · 惊喜补给',
    maxLevel: 5,
    baseDesc: '高空空投砸晕狙击手与盾卫，概率爆出辣椒加速/焦串喷火',
    levelDescs: [
      '每隔 4.5 秒空投 1 枚重砸野餐篮，打断狙击蓄力',
      '冷却缩至 3.8 秒，砸击晕眩范围 +30%',
      '额外提高辣椒冲刺与票券掉落率',
      '一次双投 2 个野餐篮！晕眩时长大幅延长',
      '【满级】焦黑喷火翻倍，与演出票进化超武！',
    ],
    flavor: '“正中头顶！这下看你怎么瞄准！”',
    partnerWeapon: 'ticket_blade',
    evolutionId: 'vip_picnic_seat',
  },
  starlight_hat: {
    id: 'starlight_hat',
    name: '大草帽星光弹幕',
    owner: 'phoebe',
    icon: '👒',
    accent: '#60a5fa',
    tag: '掩体反弹 · 乱射',
    maxLevel: 5,
    baseDesc: '在木栅栏与巨石掩体间疯狂弹跳的星光弹，绕到盾卫背后补刀',
    levelDescs: [
      '发射 3 颗弹跳星星光弹（遇掩体反弹绕盾）',
      '增至 5 颗，可弹射 2 次，伤害小幅提升',
      '命中时溅射星屑标记低血量目标',
      '增至 7 颗，弹射 3 次，掩体窄道内威力倍增',
      '【满级】双倍弹跳次数，与追魂音符进化超武！',
    ],
    flavor: '“只要打到石头再弹到他屁股后面就行啦！”',
    partnerWeapon: 'deadeye_note',
    evolutionId: 'duet_resonator',
  },
  spider_lily: {
    id: 'spider_lily',
    name: '彼岸花印记阵',
    owner: 'phrolova',
    icon: '🌺',
    accent: '#e11d48',
    tag: '弹反联动 · 爆破',
    maxLevel: 5,
    baseDesc: '在敌群脚下种下彼岸花；成功弹反或踩重拍时引发连锁爆破',
    levelDescs: [
      '周期在 3 名敌人脚下种下彼岸花印记',
      '增至 5 朵，弹反/重拍爆破范围 +28%',
      '引爆后附加 1.6s 减速，方便画圈收网',
      '增至 7 朵并自动传染相邻敌人',
      '【满级】Perfect/弹反双倍爆裂，与烤串进化超武！',
    ],
    flavor: '“种在脚下只是铺垫——弹反那一下才是高潮。”',
    partnerWeapon: 'roast_skewer',
    evolutionId: 'hell_bbq_symphony',
  },
  deadeye_note: {
    id: 'deadeye_note',
    name: '死鱼眼追魂音符',
    owner: 'phrolova',
    icon: '🎵',
    accent: '#8b5cf6',
    tag: '索敌指挥 · 易伤',
    maxLevel: 5,
    baseDesc: '自动优先锁定「大号领唱指挥」与狙击手，施加减速易伤',
    levelDescs: [
      '释放 2 枚索敌音符，附加易伤 +25%',
      '增至 3 枚，穿透 +1，优先点杀领唱指挥',
      '强力减速敌人并打断精英冲刺势头',
      '增至 4 枚，发射频率提升 25%',
      '【满级】附带回响冲击，与星光弹幕进化超武！',
    ],
    flavor: '“先把后面吹号加盾的家伙解决掉。”',
    partnerWeapon: 'starlight_hat',
    evolutionId: 'duet_resonator',
  },
  ticket_blade: {
    id: 'ticket_blade',
    name: '过期演出票飞刃',
    owner: 'phrolova',
    icon: '🎫',
    accent: '#f43f5e',
    tag: '光标齐射 · 暴击返冷',
    maxLevel: 5,
    baseDesc: '沿鼠标光标扇形齐射，暴击返冷，配合 SSS 华丽度横扫怪群',
    levelDescs: [
      '向光标方向扇形发射 3 张锋利演出票',
      '齐射增至 5 张，暴击率 +10%',
      '飞刃穿透 +1，高华丽度下几乎无停顿',
      '齐射增至 7 张，暴击返冷效果翻倍',
      '【满级】绽放检票金光，与野餐篮进化超武！',
    ],
    flavor: '“没买票还想蹭舞台？统统退场。”',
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
    description: '每逢第 4 拍召唤巨型火焰彼岸花烤架阵，烤熟敌群并概率掉落急救肉串！',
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
    description: '共鸣弦升级为高能双色激光弦，每拍横扫全屏交叉光束！',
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
    description: '展开巨型移动结界：敌军减速 50%、我方攻速倍增并磁吸全图经验！',
    flavor: '“贵宾席限两位，不请自来的统统买单。”',
  },
};

// v2.0: ALL 16 relics are transformative, high-risk double-edged mechanics — ZERO boring "+10% stats" fillers!
export const RELICS: Record<RelicId, RelicDef> = {
  taut_string: {
    id: 'taut_string',
    name: '焦土绞杀琴弦',
    icon: '🎻',
    accent: '#ec4899',
    owner: 'duo',
    tag: '质变 · 画圈灼烧',
    maxLevel: 3,
    description: '【画圈绞杀】聚拢爆破范围翻倍并留下一整圈灼烧火环！',
    tradeoff: '代价：最大生命值 -20%（每级叠加）',
    flavor: '拉成火环烧烤敌人，代价是自己也会烫手。',
  },
  phrolova_painkiller: {
    id: 'phrolova_painkiller',
    name: '彼岸反击曲谱',
    icon: '💊',
    accent: '#a855f7',
    owner: 'phrolova',
    tag: '质变 · 弹反核爆',
    maxLevel: 3,
    description: '每次成功【节拍弹反】都会引发全屏彼岸花连锁爆炸并延长 40ms 判定窗！',
    tradeoff: '代价：普通踩空重拍波伤害 -20%',
    flavor: '“要么精准弹反华丽爆场，要么吃药。”',
  },
  spicy_cumin: {
    id: 'spicy_cumin',
    name: '炎爆滑铲靴',
    icon: '🌶️',
    accent: '#ef4444',
    owner: 'phoebe',
    tag: '质变 · 火焰冲撞',
    maxLevel: 3,
    description: '菲比【Shift 滑铲】变为火焰冲撞：撞飞小怪、碎木箱并沿途留火线！',
    tradeoff: '代价：滑铲冷却 +0.28s',
    flavor: '撒了特辣孜然的鞋底，滑过去就是一条烤炉！',
  },
  baton_rosin: {
    id: 'baton_rosin',
    name: '孤注一掷指挥棒',
    icon: '🪄',
    accent: '#e11d48',
    owner: 'phrolova',
    tag: '高风险 · 华丽度',
    maxLevel: 3,
    description: '华丽度达到【S / SSS】时，全技能伤害与弹反威力暴增 +55%！',
    tradeoff: '代价：自身受到伤害 +25%',
    flavor: '玻璃大炮的浪漫——只要不挨打就是无敌！',
  },
  red_ribbon: {
    id: 'red_ribbon',
    name: '吸血烤串契约',
    icon: '🎀',
    accent: '#be123c',
    owner: 'duo',
    tag: '质变 · 斩杀回血',
    maxLevel: 3,
    description: '用节拍重击【斩杀】低血目标时回复 +6 HP 并额外爆 +8 演出票！',
    tradeoff: '代价：彻底禁用所有被动回血',
    flavor: '不打架就没肉吃，杀得越快活得越滋润。',
  },
  encore_bell: {
    id: 'encore_bell',
    name: '弹簧弹弓重锤',
    icon: '🔔',
    accent: '#fbbf24',
    owner: 'duo',
    tag: '质变 · 弹弓连击',
    maxLevel: 3,
    description: '【右键弹弓】落地爆发震荡冲击波，且撞死精英/碎盾时立刻重置双人槽充能！',
    tradeoff: '代价：自动挂机武器伤害 -15%',
    flavor: '把自己当炮弹发射才是真动作游戏！',
  },
  giant_sunhat: {
    id: 'giant_sunhat',
    name: '碎盾雷音草帽',
    icon: '⛱️',
    accent: '#3b82f6',
    owner: 'phoebe',
    tag: '质变 · 格挡反震',
    maxLevel: 3,
    description: '每 18 秒挡下致命一击，且任意破盾/碎箱时释放大范围雷音震荡！',
    tradeoff: '代价：所有敌人基础移速 +10%',
    flavor: '帽子越大，怪追得越起劲。',
  },
  sheet_music_stand: {
    id: 'sheet_music_stand',
    name: '狂想曲歪谱架',
    icon: '🎼',
    accent: '#6366f1',
    owner: 'phrolova',
    tag: '质变 · 任意主拍',
    maxLevel: 3,
    description: '解锁【任意主拍】均可发动节拍弹反与斩杀！全主动冷却缩短 12%',
    tradeoff: '代价：敌方弹幕飞行速度 +14%',
    flavor: '节奏越快，弹反起来越像鬼畜打铁！',
  },
  stray_sparkle: {
    id: 'stray_sparkle',
    name: '双生镜影贴纸',
    icon: '✨',
    accent: '#eab308',
    owner: 'phoebe',
    tag: '质变 · 弹弓留花',
    maxLevel: 3,
    description: '【弹弓弹射】飞过路径自动种满燃烧彼岸花，并额外发射 3 颗弹跳星！',
    tradeoff: '代价：琴弦最大拽回距离 -28px',
    flavor: '短绳爆发流，时刻保持贴身刀尖起舞。',
  },
  earplugs: {
    id: 'earplugs',
    name: '铁头反震耳塞',
    icon: '🎧',
    accent: '#14b8a6',
    owner: 'common',
    tag: '质变 · 受击清弹',
    maxLevel: 3,
    description: '受击时震飞贴身敌群并粉碎 160px 内所有普通弹幕，华丽度损失减半！',
    tradeoff: '代价：最大生命上限 -10%',
    flavor: '既然躲不开，那就连耳膜一起震过去。',
  },
  vintage_ticket: {
    id: 'vintage_ticket',
    name: '黑市黄牛券',
    icon: '🎟️',
    accent: '#f59e0b',
    owner: 'common',
    tag: '高风险 · 贪婪',
    maxLevel: 3,
    description: '经验、抢点奖励与演出票产出暴涨 +45%！',
    tradeoff: '代价：精英怪刷新频率 +25%',
    flavor: '高回报总是伴随着更离谱的检票队伍。',
  },
  half_skewer: {
    id: 'half_skewer',
    name: '半块没吃完的肉串',
    icon: '🍖',
    accent: '#d97706',
    owner: 'phoebe',
    tag: '绝境 · 复活',
    maxLevel: 1,
    description: '濒死时触发双人搞笑台词，以 75% 血量复活并清空周围敌方弹幕！',
    tradeoff: '代价：复活前全武器射速 -8%',
    flavor: '“呜哇别死呀，我分你一半……”',
  },
  picnic_thermos: {
    id: 'picnic_thermos',
    name: '滚烫浓咖啡壶',
    icon: '☕',
    accent: '#84cc16',
    owner: 'common',
    tag: '质变 · 极限闪避',
    maxLevel: 3,
    description: '触发【极限贴身闪避】时立刻回 5 HP、爆出 2 颗加速星并加满半格 Hyper！',
    tradeoff: '代价：非抢点来源的普通烤串治疗量 -35%',
    flavor: '苦到清醒，擦着狙击线闪避反而越喝越精神。',
  },
  bbq_apron: {
    id: 'bbq_apron',
    name: '重装铸铁围裙',
    icon: '🛡️',
    accent: '#f97316',
    owner: 'common',
    tag: '坦度 · 慢重',
    maxLevel: 3,
    description: '最大生命 +45，护甲 +3，免疫普通火焰地形 50% 灼伤！',
    tradeoff: '代价：菲比移速 -7%',
    flavor: '硬扛烤架的男人/女生才算真大厨。',
  },
  magnet_fork: {
    id: 'magnet_fork',
    name: '高压电磁叉子',
    icon: '🍴',
    accent: '#0ea5e9',
    owner: 'common',
    tag: '质变 · 聚怪',
    maxLevel: 3,
    description: '拾取磁吸范围 +60%，【画圈绞杀】触发时额外吸取全图 320px 内经验与烤串！',
    tradeoff: '代价：每级敌方弹幕体积略微 +6%',
    flavor: '连经验宝石和弹幕一起往锅里吸。',
  },
  metronome_weight: {
    id: 'metronome_weight',
    name: '铅锤重拍战鼓',
    icon: '⏱️',
    accent: '#7c3aed',
    owner: 'phrolova',
    tag: '质变 · 破盾增幅',
    maxLevel: 3,
    description: '【弹反】转化的金色追踪反击弹威力再 +120% 并贯穿 2 名敌人！',
    tradeoff: '代价：画圈绞杀最小成环面积需求 +20%',
    flavor: '咚——！把合唱团的音符加倍奉还。',
  },
};

export const BOSS_DEFS: Record<BossKind, BossDef> = {
  tuba_giant: {
    kind: 'tuba_giant',
    name: '走调大号巨怪',
    subtitle: '2:00 守关头目 · 击败开启「黄昏烧烤街」',
    spawnSec: 120,
    icon: '📯',
    accent: '#d97706',
    mechanic: '释放环形可弹反紫红音波与护盾：用 Space 弹反或画圈绞杀破盾！',
    phoebeIntro: '哇！好大一只会吹泡泡的大喇叭！',
    phrolovaIntro: '用紫红弹幕练练弹反，击败它就能进烧烤街了。',
  },
  charcoal_knight: {
    kind: 'charcoal_knight',
    name: '烧烤摊城管·焦炭骑士',
    subtitle: '4:00 守关头目 · 击败开启「终末歌剧院」',
    spawnSec: 240,
    icon: '🛡️',
    accent: '#b91c1c',
    mechanic: '高速冲锋 + 封路火线！引它撞向红油炭炉桶或用弹弓绕后撞击！',
    phoebeIntro: '救命！烤架怎么开始自己喷火了啊啊！',
    phrolovaIntro: '把城管引到红油桶旁边——右键蓄力弹弓点爆它！',
  },
  finale_maestro: {
    kind: 'finale_maestro',
    name: '终末交响指挥官·失控节拍王',
    subtitle: '6:00 终极头目 · 收缩结界二阶段死斗',
    spawnSec: 360,
    icon: '👑',
    accent: '#9333ea',
    mechanic: '彼岸花舞台结界逐步收缩！二阶段旋转激光 + 弹幕墙 + 节拍安全区！',
    phoebeIntro: '结界烧起来啦！弗诺诺站进聚光灯里！',
    phrolovaIntro: '聚光灯增伤 60%——弹反、画圈、弹弓，全乐章谢幕！',
  },
};

export const ALL_WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const ALL_RELIC_IDS = Object.keys(RELICS) as RelicId[];
export const ALL_EVOLUTION_IDS = Object.keys(EVOLUTIONS) as EvolutionId[];
export const ALL_BOSS_KINDS: BossKind[] = ['tuba_giant', 'charcoal_knight', 'finale_maestro'];
