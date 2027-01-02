import type { CharacterId } from '../game/types';

export interface ResonanceNodeDef {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  tag: '质变' | '强化' | '终极质变';
  summary: string;
  detail: string;
  wavebandCost: number;
}

export interface CharacterResonanceTree {
  char: CharacterId;
  title: string;
  accent: string;
  nodes: readonly [
    ResonanceNodeDef,
    ResonanceNodeDef,
    ResonanceNodeDef,
    ResonanceNodeDef,
    ResonanceNodeDef,
    ResonanceNodeDef,
  ];
}

export const WAVEBAND_EXCHANGE_ASTRITE = 640;

export const RESONANCE_CHAINS: Record<CharacterId, CharacterResonanceTree> = {
  phoebe: {
    char: 'phoebe',
    title: '菲比 · 圣光共鸣链',
    accent: '#eab308',
    nodes: [
      {
        level: 1,
        name: 'S1 · 晨曦祈愿涌流',
        tag: '质变',
        summary: '变奏入场直接回满 +50%【祈愿】值',
        detail: '菲比通过变奏切入战场瞬间立即回复 50% 祈愿能量与 1 格福音，开局秒切告解/赦罪形态！',
        wavebandCost: 1,
      },
      {
        level: 2,
        name: 'S2 · 琉璃折射增幅',
        tag: '强化',
        summary: '衍射与光噪伤害 +18%',
        detail: '圣光普攻、镜之环折射与光噪持续伤害全面提升 18%。',
        wavebandCost: 1,
      },
      {
        level: 3,
        name: 'S3 · 哥特圣剑齐鸣',
        tag: '质变',
        summary: '圣剑雨额外追加 +2 柄琉璃圣剑',
        detail: '【星辉审判 · 哥特圣剑雨】额外落下 2 柄高光琉璃圣剑，且光噪引爆伤害 +35%！',
        wavebandCost: 1,
      },
      {
        level: 4,
        name: 'S4 · 圣殿炽金颂歌',
        tag: '强化',
        summary: '攻击力 +16% · 暴击率 +8%',
        detail: '提升菲比基础暴击与攻击倍率，使赦罪星辉核爆更加稳定。',
        wavebandCost: 1,
      },
      {
        level: 5,
        name: 'S5 · 启明琉璃天穹',
        tag: '强化',
        summary: '共鸣解放伤害 +40% · 冷却 -3s',
        detail: '【启明之誓愿】全屏彩窗击碎倍率提升 40%，并缩短解放冷却 3 秒。',
        wavebandCost: 1,
      },
      {
        level: 6,
        name: 'S6 · 双镜圣光几何学',
        tag: '终极质变',
        summary: '【镜之环】上限提升至 2 个，双环星辉折射伤害翻倍',
        detail: '场上可同时展开 2 座【镜之环】；当双环共存时释放【重击·星辉】，圣光将在双环之间高速连环折射，造成 2.0× 双倍核爆伤害并绽放双环棱镜光束！',
        wavebandCost: 1,
      },
    ],
  },
  phrolova: {
    char: 'phrolova',
    title: '弗洛洛 · 彼岸共鸣链',
    accent: '#e11d48',
    nodes: [
      {
        level: 1,
        name: 'S1 · 乐声永动序曲',
        tag: '质变',
        summary: '乐声获取翻倍加速 · 进场自带 2 枚乐声',
        detail: '进入战场初始即携带 2 枚【乐声】，每次普攻终段/技能额外 +1 枚乐声与余响层数，极速凑齐谱曲终末！',
        wavebandCost: 1,
      },
      {
        level: 2,
        name: 'S2 · 绯红彼岸蔓延',
        tag: '强化',
        summary: '湮灭伤害 +18% · 彼岸花范围 +20%',
        detail: '强化弗洛洛湮灭倍率与彼岸花绽放半径。',
        wavebandCost: 1,
      },
      {
        level: 3,
        name: 'S3 · 绝响逆势校音',
        tag: '质变',
        summary: '弹反判定窗放宽 +25% · 暴伤 +40%',
        detail: '黄白双圈逆势回击判定窗口大幅放宽 25%，同时获得常驻 +40% 暴击伤害，拼刀手感拉满！',
        wavebandCost: 1,
      },
      {
        level: 4,
        name: 'S4 · 重世悲怆协奏',
        tag: '强化',
        summary: '攻击力 +16% · 谱曲终末削韧 +35%',
        detail: '提升【谱曲终末】黑洞坍缩的共振度白条削减与基础攻击。',
        wavebandCost: 1,
      },
      {
        level: 5,
        name: 'S5 · 猩红歌剧狂潮',
        tag: '强化',
        summary: '赫卡忒攻速 +20% · 谢幕伤害 +45%',
        detail: '指挥状态下的赫卡忒挥鞭更快，终局【谢幕】爆炸倍率提升 45%。',
        wavebandCost: 1,
      },
      {
        level: 6,
        name: 'S6 · 双生赫卡忒终末降临',
        tag: '终极质变',
        summary: '释放 R 同时召唤双赫卡忒左右夹击，交叉斩伤害大幅提升',
        detail: '开启【指挥状态】同时具现左、右双生赫卡忒幻影同步夹击挥斩！释放【安魂交叉斩】时双影合鸣，伤害额外 +65% 且斩裂全屏！',
        wavebandCost: 1,
      },
    ],
  },
  zani: {
    char: 'zani',
    title: '赞妮 · 炽焰共鸣链',
    accent: '#f97316',
    nodes: [
      {
        level: 1,
        name: 'S1 · 绝壁炽焰瞬满',
        tag: '质变',
        summary: '完美盾反直接回满 100%【烈焰值】',
        detail: '触发【坚壁】完美盾反瞬间将烈焰值直接拉满至 100%，并立即缩减 1.5 秒盾反冷却！',
        wavebandCost: 1,
      },
      {
        level: 2,
        name: 'S2 · 重盾锻造强化',
        tag: '强化',
        summary: '攻击力 +18% · 举盾减伤提升',
        detail: '机械塔盾全面加固，常驻攻击 +18%，持盾抗击打能力进一步增强。',
        wavebandCost: 1,
      },
      {
        level: 3,
        name: 'S3 · 过载爆燃扩张',
        tag: '质变',
        summary: 'E 技能引爆光噪范围扩大 +50%',
        detail: '【过载 · 光噪引爆】的冲击波覆盖半径扩大 50%，光噪引爆伤害倍率再 +30%！',
        wavebandCost: 1,
      },
      {
        level: 4,
        name: 'S4 · 熔火薪资翻倍',
        tag: '强化',
        summary: '暴击率 +10% · 暴击伤害 +25%',
        detail: '大幅提升烈焰大剑与光噪爆破的双暴期望。',
        wavebandCost: 1,
      },
      {
        level: 5,
        name: 'S5 · 加班怒焰轰鸣',
        tag: '强化',
        summary: '烈焰大剑倍率 +30% · 削韧 +25%',
        detail: '狂暴大剑每一段劈斩获得更高倍率与白条破坏力。',
        wavebandCost: 1,
      },
      {
        level: 6,
        name: 'S6 · 无限加班 · 贯日剑气',
        tag: '终极质变',
        summary: 'R 烈焰大剑延长 +6 秒，每段斩击额外迸发穿透烈焰剑气',
        detail: '【终末加班 · 烈焰大剑狂暴】持续时间延长至 18 秒，且狂暴期间每一段大剑挥砍都会向前发射一道高速穿透烈焰剑气波，清屏手感炸裂！',
        wavebandCost: 1,
      },
    ],
  },
  shorekeeper: {
    char: 'shorekeeper',
    title: '守岸人 · 星域共鸣链',
    accent: '#0284c7',
    nodes: [
      {
        level: 1,
        name: 'S1 · 广袤星海展开',
        tag: '质变',
        summary: '星域范围扩大 +35% · 持续时间 +6 秒',
        detail: '【终极星域】法阵覆盖半径扩大 35%，存在时间由 18 秒延长至 24 秒，全图覆盖无死角！',
        wavebandCost: 1,
      },
      {
        level: 2,
        name: 'S2 · 泰缇斯回响增效',
        tag: '强化',
        summary: '共鸣效率 +22% · 治疗效果 +25%',
        detail: '加速星域循环回转，星蝶与解放的群体治疗量显著提升。',
        wavebandCost: 1,
      },
      {
        level: 3,
        name: 'S3 · 蓝蝶星尘愈合',
        tag: '质变',
        summary: '化蝶穿梭期间自动回复全队生命与能量',
        detail: '长按 Shift 进入【化蝶穿梭】期间，每秒持续为全队恢复 6% 最大生命值并充能协奏与合体能量！',
        wavebandCost: 1,
      },
      {
        level: 4,
        name: 'S4 · 星穹协奏光辉',
        tag: '强化',
        summary: '星域期间全队攻击额外 +18%',
        detail: '站在星域内的全部己方角色额外享受 18% 攻击加成。',
        wavebandCost: 1,
      },
      {
        level: 5,
        name: 'S5 · 群蝶折跃齐射',
        tag: '强化',
        summary: '星蝶协奏追加 +2 只星蝶 · 伤害 +35%',
        detail: '释放 E 技能额外召唤 2 只追踪蓝晶星蝶，强化牵引与爆发。',
        wavebandCost: 1,
      },
      {
        level: 6,
        name: 'S6 · 终极星域 · 双重救赎',
        tag: '终极质变',
        summary: '开 R 直接二阶星域起步，三阶暴伤再 +50% 并获第 2 次免死',
        detail: '释放【终极星域】直接从二阶【解构星域】起步（仅需 1 次变奏即登顶三阶！）；进化至三阶【终极星域】时，全队暴伤再追加 +50%，并赋予第 2 次免死保命机会！',
        wavebandCost: 1,
      },
    ],
  },
};

export interface ResonancePassiveStats {
  atkPct: number;
  critRate: number;
  critDmg: number;
  spectroDmg: number;
  havocDmg: number;
  energyRegen: number;
  parryWindowBonusPct: number;
}

export function computeResonancePassiveStats(char: CharacterId, lv: number): ResonancePassiveStats {
  const s: ResonancePassiveStats = {
    atkPct: 0,
    critRate: 0,
    critDmg: 0,
    spectroDmg: 0,
    havocDmg: 0,
    energyRegen: 0,
    parryWindowBonusPct: 0,
  };
  if (lv <= 0) return s;
  if (char === 'phoebe') {
    if (lv >= 2) s.spectroDmg += 0.18;
    if (lv >= 4) { s.atkPct += 0.16; s.critRate += 0.08; }
  } else if (char === 'phrolova') {
    if (lv >= 2) s.havocDmg += 0.18;
    if (lv >= 3) { s.parryWindowBonusPct += 0.25; s.critDmg += 0.40; }
    if (lv >= 4) s.atkPct += 0.16;
  } else if (char === 'zani') {
    if (lv >= 2) s.atkPct += 0.18;
    if (lv >= 4) { s.critRate += 0.10; s.critDmg += 0.25; }
  } else if (char === 'shorekeeper') {
    if (lv >= 2) s.energyRegen += 0.22;
  }
  return s;
}
