import type { CharacterId, EmoteIndex } from '../game/types';

export interface IllusiveEventLine {
  char: CharacterId;
  emote: EmoteIndex;
  speaker: string;
  text: string;
}

export interface IllusiveChoiceEffect {
  hpPct?: number; // e.g. +0.35 or -0.2
  coins?: number; // e.g. +80 or -40
  grantGoldRelic?: boolean;
  grantRandomRelic?: boolean;
  grantSpecificRelic?: string;
  grantCurse?: boolean;
  removeCurse?: boolean;
  bonusAtkPct?: number; // e.g. +0.2
  bonusCritRate?: number; // e.g. +0.1
  upgradeRandomRelic?: boolean;
  ambushRed120?: boolean; // triggers immediate Lv.120 Red-Name fight for DOUBLE gold relics!
}

export interface IllusiveEventChoice {
  id: string;
  label: string;
  tag: string;
  riskTone: 'safe' | 'risky' | 'chaotic';
  outcomeText: string;
  effect: IllusiveChoiceEffect;
}

export interface IllusiveEventDef {
  id: string;
  title: string;
  location: string;
  lines: IllusiveEventLine[];
  choices: [IllusiveEventChoice, IllusiveEventChoice, IllusiveEventChoice];
}

/**
 * 25 Unique, Hand-Crafted "Rinascita Emote Banter" Visual-Novel Events!
 * Every speaker strictly uses valid existing Q-version emotes in `public/assets/emotes/`:
 * - phoebe: 0..5, phrolova: 0..5, zani: 0..3, shorekeeper: 0..3 (ZERO broken images!)
 */
export const ILLUSIVE_EVENTS: IllusiveEventDef[] = [
  {
    id: 'ev_01_ticket_skewer',
    title: '菲比把演出票卷进烤串吃了',
    location: '黎那汐塔 · 夜市烤摊',
    lines: [
      { char: 'phoebe', emote: 0, speaker: '菲比', text: '唔姆唔姆！老板今天这串纸包肉脆脆的，好有嚼劲呀！' },
      { char: 'phrolova', emote: 1, speaker: '弗洛洛', text: '……你嚼的是全队攒了三层的 VIP 金色演出票。' },
      { char: 'zani', emote: 2, speaker: '赞妮', text: '等一下，那里面是不是还夹着我的报销单？！' },
    ],
    choices: [
      { id: 'a', label: '强行撬开菲比的嘴抢回残片', tag: '扣 18% 血 · 必得 1 枚金色遗物', riskTone: 'risky', outcomeText: '被菲比反手挠了一顿，但成功抢出带圣光的金色遗物！', effect: { hpPct: -0.18, grantGoldRelic: true } },
      { id: 'b', label: '再买一串豪华肉串贿赂她吐出来', tag: '-45 奇境币 · 全队暴击率 +10% & 回血 20%', riskTone: 'safe', outcomeText: '菲比眼冒金星乖乖交出备票，全队士气大涨！', effect: { coins: -45, bonusCritRate: 0.1, hpPct: 0.2 } },
      { id: 'c', label: '当场开摆！跟着一起炫十串', tag: '+140 奇境币 · 获得 1 枚随机诅咒', riskTone: 'chaotic', outcomeText: '摊主感动到送了免单红包，但全队吃撑了！', effect: { coins: 140, grantCurse: true } },
    ],
  },
  {
    id: 'ev_02_zani_overtime',
    title: '赞妮的深夜强制加班令',
    location: '莫塔里家族 · 凌晨档案室',
    lines: [
      { char: 'zani', emote: 0, speaker: '赞妮', text: '呼……刚泡好的三倍浓缩冰美式，谁今晚陪我把这叠巡逻单清了？' },
      { char: 'shorekeeper', emote: 1, speaker: '守岸人', text: '根据泰缇斯作息推演，熬夜会导致明日战斗专注度下降 23% 哦。' },
      { char: 'phoebe', emote: 3, speaker: '菲比', text: '呜哇！窗外怎么有只 120 级红名怪也在看加班表！' },
    ],
    choices: [
      { id: 'a', label: '痛饮赞妮的三倍浓缩美式', tag: '攻击力永久 +28% · 损失 15% 生命', riskTone: 'risky', outcomeText: '心率直飙 180！感觉现在一刀能劈开黑海岸！', effect: { bonusAtkPct: 0.28, hpPct: -0.15 } },
      { id: 'b', label: '帮她顶班！当场单挑门外 120 级红名', tag: '触发红名伏击战 · 胜后双倍金遗物！', riskTone: 'chaotic', outcomeText: '赞妮竖起大拇指：“打完这只立刻准点下班！”', effect: { ambushRed120: true } },
      { id: 'c', label: '拉着守岸人带赞妮一起摸鱼喝下午茶', tag: '全队回复 45% 生命 · +35 奇境币', riskTone: 'safe', outcomeText: '四个人围炉喝茶睡了香甜一觉，状态回满！', effect: { hpPct: 0.45, coins: 35 } },
    ],
  },
  {
    id: 'ev_03_phrolova_cello',
    title: '弗洛洛的走音大提琴',
    location: '终末歌剧院 · 后台排练厅',
    lines: [
      { char: 'phrolova', emote: 3, speaker: '弗洛洛', text: '……弦断了？不对，是谁在我的琴弓上涂了烧烤孜然油？' },
      { char: 'phoebe', emote: 2, speaker: '菲比', text: '欸？我以为那是松香……刚才拿来给烤茄子刷油了！' },
      { char: 'phrolova', emote: 2, speaker: '弗洛洛', text: '很好，今晚的《安魂曲》决定加演一段重金属锯木头。' },
    ],
    choices: [
      { id: 'a', label: '硬着头皮听完重金属安魂曲', tag: '随机获得 1 枚金色遗物 · 扣 12% 血', riskTone: 'risky', outcomeText: '耳膜嗡嗡作响，但魔音居然震出了一枚共鸣金遗物！', effect: { grantGoldRelic: true, hpPct: -0.12 } },
      { id: 'b', label: '立刻用圣光帮她换上星辉新琴弦', tag: '强化随机 1 枚已有隐喻 +1 级', riskTone: 'safe', outcomeText: '弗洛洛微红着脸：“……音色比以前更亮了，勉强原谅你。”', effect: { upgradeRandomRelic: true } },
      { id: 'c', label: '把走音曲录下来卖给黑市当闹铃', tag: '+120 奇境币 · 随机 1 枚诅咒', riskTone: 'chaotic', outcomeText: '黑市抢购一空！只是弗洛洛看你的眼神变得很危险……', effect: { coins: 120, grantCurse: true } },
    ],
  },
  {
    id: 'ev_04_tethys_bsod',
    title: '守岸人的泰缇斯蓝屏事故',
    location: '黑海岸 · 核心算力星环',
    lines: [
      { char: 'shorekeeper', emote: 3, speaker: '守岸人', text: '呜哇……星图怎么突然弹出一个「ERR_TOO_MANY_SKEWERS」蓝屏弹窗……' },
      { char: 'zani', emote: 1, speaker: '赞妮', text: '别慌，老办法——让我用重盾从侧面轻轻拍两下主机箱。' },
      { char: 'shorekeeper', emote: 2, speaker: '守岸人', text: '唔！不可以物理超度泰缇斯系统啦！' },
    ],
    choices: [
      { id: 'a', label: '让赞妮温柔地“物理重启”一盾', tag: '随机强化 1 枚遗物 + 攻击 +15%', riskTone: 'risky', outcomeText: '“砰”的一声，不仅开机了，超频算力还暴涨了！', effect: { upgradeRandomRelic: true, bonusAtkPct: 0.15 } },
      { id: 'b', label: '帮守岸人耐心清理缓存垃圾', tag: '净化 1 枚负面诅咒 · 回复 25% 血', riskTone: 'safe', outcomeText: '蓝屏瞬间消失，连队伍里的负面诅咒也被一并清除了！', effect: { removeCurse: true, hpPct: 0.25 } },
      { id: 'c', label: '趁蓝屏偷偷给奇境币余额多敲两个零', tag: '+155 奇境币 · 获得 1 枚随机诅咒', riskTone: 'chaotic', outcomeText: '余额真的涨了！但系统顺手给队伍下了个防作弊诅咒。', effect: { coins: 155, grantCurse: true } },
    ],
  },
  {
    id: 'ev_05_mystery_bbq_box',
    title: '神秘烤串摊主的隐藏盲盒',
    location: '拉古那 · 雾中流动摊车',
    lines: [
      { char: 'phoebe', emote: 1, speaker: '菲比', text: '星星眼！老板说这个发光大铁盒里装着“传说中的黄金签子”！' },
      { char: 'phrolova', emote: 0, speaker: '弗洛洛', text: '十有八九是昨天没卖完的焦炭蘑菇。' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '不过闻起来确实挺香，要不抽一发试试手气？' },
    ],
    choices: [
      { id: 'a', label: '豪掷奇境币开启至尊黄金盲盒', tag: '-55 奇境币 · 必得 1 枚金色遗物', riskTone: 'safe', outcomeText: '金光冲天！盒子里果然藏着失传的金色心象遗物！', effect: { coins: -55, grantGoldRelic: true } },
      { id: 'b', label: '买一发经济实惠盲盒试试水', tag: '+30 奇境币 · 获得 1 枚随机遗物', riskTone: 'safe', outcomeText: '开出一串热腾腾的秘制烤串，还附赠了一枚实用遗物！', effect: { coins: 30, grantRandomRelic: true } },
      { id: 'c', label: '掀开摊位幕布看看老板是谁', tag: '触发 120 级红名欺诈奇藏伏击！', riskTone: 'chaotic', outcomeText: '摊主居然是伪装成厨师的 Lv.120 巨型奇藏！准备迎战！', effect: { ambushRed120: true } },
    ],
  },
  {
    id: 'ev_06_mirror_chest',
    title: '镜之环里掉出的奇怪宝箱',
    location: '教团广场 · 圣光残影区',
    lines: [
      { char: 'phoebe', emote: 2, speaker: '菲比', text: '奇怪，我只是放了个镜之环，怎么从折射光里掉出来一口会打嗝的宝箱？' },
      { char: 'phrolova', emote: 1, speaker: '弗洛洛', text: '离它远点，它的锁孔刚才眨了一下左眼。' },
      { char: 'shorekeeper', emote: 0, speaker: '守岸人', text: '不过它肚子里确实回响着非常纯净的金色声骸频率。' },
    ],
    choices: [
      { id: 'a', label: '用大草帽盖住宝箱嘴强行掏宝', tag: '扣 15% 血 · 必得 1 枚金色遗物 + 50 币', riskTone: 'risky', outcomeText: '宝箱咬了个空，吐出一枚闪闪发光的金色遗物跑路了！', effect: { hpPct: -0.15, grantGoldRelic: true, coins: 50 } },
      { id: 'b', label: '用赞妮的铁盾先敲晕再开箱', tag: '获得 1 枚随机遗物 · 暴击 +6%', riskTone: 'safe', outcomeText: '“咣当”一声宝箱当场乖巧吐出战利品！', effect: { grantRandomRelic: true, bonusCritRate: 0.06 } },
      { id: 'c', label: '往宝箱里塞一块烤焦的炭饼', tag: '+95 奇境币 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '宝箱吃得眼泪汪汪，把队伍的晦气连同金币一起吐了出来！', effect: { coins: 95, removeCurse: true } },
    ],
  },
  {
    id: 'ev_07_strawhat_wind',
    title: '菲比大草帽被妖风吹上天',
    location: '乘霄山 · 悬崖石阶',
    lines: [
      { char: 'phoebe', emote: 5, speaker: '菲比', text: '呜呜呜——我的大草帽飞到古刹塔尖上啦！没有帽子我会变笨的！' },
      { char: 'phrolova', emote: 0, speaker: '弗洛洛', text: '……放心，戴着的时候也没聪明多少。' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '哈哈别哭了，我把你抛上去用钩锁勾回来就行！' },
    ],
    choices: [
      { id: 'a', label: '使用立体钩锁飞跃塔尖拿回帽子', tag: '获得「星跃陨落战靴」或强化遗物', riskTone: 'safe', outcomeText: '凌空一个帅气翻身，连带塔尖的宝物一起抱了下来！', effect: { grantSpecificRelic: 'aerial_meteor_boots', coins: 35 } },
      { id: 'b', label: '让守岸人化蝶直接优雅叼回', tag: '全队回血 35% · 暴击率 +8%', riskTone: 'safe', outcomeText: '蓝蝶轻轻托着大草帽落回菲比头顶，还撒了一身星尘祝福！', effect: { hpPct: 0.35, bonusCritRate: 0.08 } },
      { id: 'c', label: '顺便把塔尖那只发光咕咕河豚也抓了', tag: '+110 奇境币 · 损失 10% 血', riskTone: 'risky', outcomeText: '被河豚喷了一脸冰泡，但卖给收藏家赚翻了！', effect: { coins: 110, hpPct: -0.1 } },
    ],
  },
  {
    id: 'ev_08_hecate_tea_party',
    title: '赫卡忒幻影偷偷开茶话会',
    location: '彼岸幕后 · 猩红包厢',
    lines: [
      { char: 'phrolova', emote: 4, speaker: '弗洛洛', text: '……咳，赫卡忒只是待机太久了，绝对不是我教它泡红茶的。' },
      { char: 'shorekeeper', emote: 1, speaker: '守岸人', text: '茶温刚好 82℃，看来赫卡忒的指挥技巧在茶道上也很出色呢。' },
      { char: 'phoebe', emote: 4, speaker: '菲比', text: '哼哼！抓到弗洛洛傲娇现场！快请我们吃司康饼！' },
    ],
    choices: [
      { id: 'a', label: '坐下来和赫卡忒共享红茶司康', tag: '全队回复 40% 血 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '红茶带着温暖的共鸣余韵，疲惫与诅咒一扫而空！', effect: { hpPct: 0.4, removeCurse: true } },
      { id: 'b', label: '请赫卡忒现场教学一招旋鞭连斩', tag: '攻击力永久 +20% · +1 枚随机遗物', riskTone: 'safe', outcomeText: '赫卡忒优雅行礼，全队领悟了更犀利的收割节奏！', effect: { bonusAtkPct: 0.2, grantRandomRelic: true } },
      { id: 'c', label: '顺走桌上的绯红银茶匙当纪念', tag: '+130 奇境币 · 扣 12% 血', riskTone: 'risky', outcomeText: '刚揣进兜就被赫卡忒轻抽了一下手背，但茶匙真值钱！', effect: { coins: 130, hpPct: -0.12 } },
    ],
  },
  {
    id: 'ev_09_zani_shield_sled',
    title: '把赞妮的大盾当雪橇滑下山',
    location: '乘霄山 · 冰瀑陡坡',
    lines: [
      { char: 'phoebe', emote: 1, speaker: '菲比', text: '哇！赞妮姐你的机械大盾又宽又平，坐上去滑雪一定超快！' },
      { char: 'zani', emote: 2, speaker: '赞妮', text: '喂！这可是莫塔里定制的高压热能重盾——哎哎别推我啊！！' },
      { char: 'phrolova', emote: 5, speaker: '弗洛洛', text: '……下个路口记得转弯，前面是声骸营地。' },
    ],
    choices: [
      { id: 'a', label: '全员挤上大盾以 120 码冲穿雪坡', tag: '扣 12% 血 · 获得 1 枚金色遗物', riskTone: 'risky', outcomeText: '一路撞飞三排寒霜陆龟，直接铲出一枚埋在雪底的金遗物！', effect: { hpPct: -0.12, grantGoldRelic: true } },
      { id: 'b', label: '在半山腰安全刹车顺手搜刮物资', tag: '+85 奇境币 · 强化 1 枚已有遗物', riskTone: 'safe', outcomeText: '稳稳停在宝藏雪堆旁，赞妮松了口气擦了擦盾面。', effect: { coins: 85, upgradeRandomRelic: true } },
      { id: 'c', label: '直接滑进 120 级红名怪的午睡窝', tag: '触发红名伏击战 · 胜后双倍金遗物！', riskTone: 'chaotic', outcomeText: '一只起床气拉满的 120 级巨布偶怒吼着站了起来！', effect: { ambushRed120: true } },
    ],
  },
  {
    id: 'ev_10_shorekeeper_piano',
    title: '星海深处的无名钢琴',
    location: '黑海岸 · 镜面回廊',
    lines: [
      { char: 'shorekeeper', emote: 0, speaker: '守岸人', text: '这架水晶钢琴曾记录过千万次星潮的共振，要一起合奏一曲吗？' },
      { char: 'phrolova', emote: 4, speaker: '弗洛洛', text: '既然有钢琴伴奏……那我就勉为其难来担任指挥吧。' },
      { char: 'phoebe', emote: 0, speaker: '菲比', text: '那我负责用烤串签子打 124 BPM 的拍子！叮叮当！' },
    ],
    choices: [
      { id: 'a', label: '四手联弹一曲完美协奏乐章', tag: '必得 1 枚金色遗物 · 暴击率 +8%', riskTone: 'safe', outcomeText: '琴声化作流光漫天，一枚耀眼的金色遗物在琴盖上凝结！', effect: { grantGoldRelic: true, bonusCritRate: 0.08 } },
      { id: 'b', label: '弹奏宁静摇篮曲治愈全队', tag: '回复 55% 生命 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '蔚蓝星光包裹着每一个人，伤痛与厄运悄悄融化。', effect: { hpPct: 0.55, removeCurse: true } },
      { id: 'c', label: '狂砸琴键奏出狂暴进行曲', tag: '攻击力永久 +26% · 扣 10% 血', riskTone: 'risky', outcomeText: '琴弦震得火花四溅，全队进入了不可阻挡的狂热节奏！', effect: { bonusAtkPct: 0.26, hpPct: -0.1 } },
    ],
  },
  {
    id: 'ev_11_gacha_shrine',
    title: '发光的野生唤取许愿碑',
    location: '黎那汐塔 · 命运喷泉',
    lines: [
      { char: 'phoebe', emote: 1, speaker: '菲比', text: '快看！往喷泉里扔奇境币就会冒紫光或者金光耶！' },
      { char: 'zani', emote: 0, speaker: '赞妮', text: '我上个月工资就是这么没的……先说好，这次只投一发！' },
      { char: 'shorekeeper', emote: 2, speaker: '守岸人', text: '概率学显示十连玄学并不存在，但如果你开心的话……' },
    ],
    choices: [
      { id: 'a', label: '大保底投入 60 奇境币祈愿金光', tag: '-60 奇境币 · 必得金色遗物 + 强化 1 遗物', riskTone: 'safe', outcomeText: '炽金流星划过喷泉！双喜临门欧皇附体！', effect: { coins: -60, grantGoldRelic: true, upgradeRandomRelic: true } },
      { id: 'b', label: '只丢 1 枚硬币蹭个免费保佑', tag: '获得 1 枚随机遗物 · +25 奇境币', riskTone: 'safe', outcomeText: '白嫖真香！喷泉吐出一枚紫色遗物还找了零！', effect: { grantRandomRelic: true, coins: 25 } },
      { id: 'c', label: '反手捞走喷泉池底的许愿金币', tag: '+150 奇境币 · 获得 1 枚随机诅咒', riskTone: 'chaotic', outcomeText: '荷包瞬间鼓囊囊！不过头顶隐约飘来一朵倒霉乌云……', effect: { coins: 150, grantCurse: true } },
    ],
  },
  {
    id: 'ev_12_echo_tuning_gamble',
    title: '野生赌狗调谐大师',
    location: '地下走廊 · 霓虹骰子桌',
    lines: [
      { char: 'phrolova', emote: 1, speaker: '弗洛洛', text: '又是一个声称能百分百调出双暴词条的骗子。' },
      { char: 'phoebe', emote: 4, speaker: '菲比', text: '可是他说只要喊三声“我是欧皇”就能出货诶！' },
      { char: 'zani', emote: 2, speaker: '赞妮', text: '嘘，别让他把我的声骸调成三条小防御！' },
    ],
    choices: [
      { id: 'a', label: '相信玄学！把全队最强遗物放上去超频', tag: '随机 1 枚已有遗物升级 + 暴击 +10%', riskTone: 'safe', outcomeText: '七彩金光爆开！居然真的超频出双暴极品属性！', effect: { upgradeRandomRelic: true, bonusCritRate: 0.1 } },
      { id: 'b', label: '付 40 币让他帮全队洗掉霉运诅咒', tag: '-40 奇境币 · 净化诅咒 & 攻击 +15%', riskTone: 'safe', outcomeText: '大师摇了摇调音叉，一条讨厌的诅咒烟消云散！', effect: { coins: -40, removeCurse: true, bonusAtkPct: 0.15 } },
      { id: 'c', label: '拆穿他的老千骰子顺走筹码箱', tag: '+135 奇境币 · 扣 14% 血', riskTone: 'risky', outcomeText: '追逃三条街被扔了一堆防御词条石，但筹码全归我们了！', effect: { coins: 135, hpPct: -0.14 } },
    ],
  },
  {
    id: 'ev_13_lorelei_shell',
    title: '海边拾获洛蕾莱的留声海螺',
    location: '拉古那港 · 月光栈桥',
    lines: [
      { char: 'shorekeeper', emote: 0, speaker: '守岸人', text: '把海螺贴近耳边，能听到洛蕾莱留在潮汐里的低语歌声。' },
      { char: 'phoebe', emote: 0, speaker: '菲比', text: '哇！里面唱的好像是……“晚上十点以后半价海鲜烤串”？' },
      { char: 'phrolova', emote: 3, speaker: '弗洛洛', text: '那是你自己肚子叫的回音吧！' },
    ],
    choices: [
      { id: 'a', label: '静心聆听海妖的深海韵律', tag: '回复 45% 血 · 暴击率 +8%', riskTone: 'safe', outcomeText: '温柔的潮声舒缓了身心，共鸣节奏越发清澈。', effect: { hpPct: 0.45, bonusCritRate: 0.08 } },
      { id: 'b', label: '将海螺共鸣能量直接灌注进武器', tag: '攻击力永久 +22% · +45 奇境币', riskTone: 'safe', outcomeText: '刀锋与权杖泛起碧蓝微光，挥击更具威势！', effect: { bonusAtkPct: 0.22, coins: 45 } },
      { id: 'c', label: '吹响海螺挑衅深海红名守卫', tag: '触发红名伏击战 · 胜后双倍金遗物！', riskTone: 'chaotic', outcomeText: '海面轰然炸开，一只 Lv.120 红名声骸踏浪而来！', effect: { ambushRed120: true } },
    ],
  },
  {
    id: 'ev_14_crownless_blade_rack',
    title: '无冠者遗落的暗雷兵器架',
    location: '荒原遗迹 · 断矛祭坛',
    lines: [
      { char: 'zani', emote: 1, speaker: '赞妮', text: '好沉的暗雷残枪……上面还留着五连劈砍的焦痕。' },
      { char: 'phrolova', emote: 2, speaker: '弗洛洛', text: '触碰它可能会惊动附近的残响，但里面蕴含极高的破韧战意。' },
      { char: 'phoebe', emote: 3, speaker: '菲比', text: '感觉摸一下头发都会竖起来变成爆炸头呀！' },
    ],
    choices: [
      { id: 'a', label: '吸收枪尖残留的逆势拼刀雷意', tag: '扣 16% 血 · 获得「天雷逆势引」或金遗物', riskTone: 'risky', outcomeText: '雷弧窜过全身！现在每一次弹反都将引动九天神雷！', effect: { hpPct: -0.16, grantSpecificRelic: 'parry_thunder_core' } },
      { id: 'b', label: '安全拆解祭坛上的共鸣晶体', tag: '+90 奇境币 · 攻击力 +14%', riskTone: 'safe', outcomeText: '稳妥拆出一大袋高纯度晶体，零风险满载而归。', effect: { coins: 90, bonusAtkPct: 0.14 } },
      { id: 'c', label: '对着祭坛比个赞妮招牌点赞后离开', tag: '回复 30% 血 · 获得 1 枚随机遗物', riskTone: 'safe', outcomeText: '战魂似乎被你的礼貌打动，慷慨馈赠了一枚遗物！', effect: { hpPct: 0.3, grantRandomRelic: true } },
    ],
  },
  {
    id: 'ev_15_jue_clock_shard',
    title: '岁主·角掉落的时序金齿轮',
    location: '乘霄山 · 云海虹桥',
    lines: [
      { char: 'shorekeeper', emote: 0, speaker: '守岸人', text: '这是岁主·角流转时空时遗落的一枚黄金齿轮，周围的雪花都在静止呢。' },
      { char: 'phoebe', emote: 2, speaker: '菲比', text: '那是不是意味着我咬了一半的烤串永远不会变凉？！' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '或者让我的周末时间多卡住 48 小时！' },
    ],
    choices: [
      { id: 'a', label: '让时间倒流回全队巅峰状态', tag: '回满 70% 生命 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '金色指针逆转，伤势与厄运仿佛从未发生！', effect: { hpPct: 0.7, removeCurse: true } },
      { id: 'b', label: '把齿轮嵌入合轴共鸣核心', tag: '获得「幻梦合轴核」或金遗物', riskTone: 'safe', outcomeText: '时间差让队友残影留在场上更久，合轴手感登峰造极！', effect: { grantSpecificRelic: 'quickswap_phantom_amp' } },
      { id: 'c', label: '把齿轮拿去黑市当古董拍卖', tag: '+160 奇境币 · 扣 10% 血', riskTone: 'risky', outcomeText: '刚成交就被一道微弱天雷劈黑了刘海，但钱实在太多了！', effect: { coins: 160, hpPct: -0.1 } },
    ],
  },
  {
    id: 'ev_16_carnival_firework',
    title: '狂欢城失控的烟花推车',
    location: '黎那汐塔 · 庆典主街',
    lines: [
      { char: 'phoebe', emote: 3, speaker: '菲比', text: '不好啦！引信自己着起来了，车上装的全是特大号圣光礼花！' },
      { char: 'zani', emote: 1, speaker: '赞妮', text: '所有人躲到我盾后面——三、二、一！' },
      { char: 'phrolova', emote: 0, speaker: '弗洛洛', text: '……其实把车踢进前面怪堆里不是更省事？' },
    ],
    choices: [
      { id: 'a', label: '一脚把烟花车踹向远处怪窝', tag: '+100 奇境币 · 暴击率 +9%', riskTone: 'safe', outcomeText: '半空炸出漫天金红烟花，怪群吓得连战利品都没拿就跑了！', effect: { coins: 100, bonusCritRate: 0.09 } },
      { id: 'b', label: '用赞妮重盾硬顶爆炸保住庆典彩蛋', tag: '扣 15% 血 · 必得 1 枚金色遗物', riskTone: 'risky', outcomeText: '浓烟散去，烟花核心露出一枚完好无损的金色遗物！', effect: { hpPct: -0.15, grantGoldRelic: true } },
      { id: 'c', label: '趁烟花绽放赶紧拍一张全员合影', tag: '回复 35% 血 · 强化 1 枚遗物', riskTone: 'safe', outcomeText: '绝美夜景合影留念！全队心情大好，构筑共鸣升温！', effect: { hpPct: 0.35, upgradeRandomRelic: true } },
    ],
  },
  {
    id: 'ev_17_coffee_vs_tea',
    title: '冰美式与星海红茶的世纪辩论',
    location: '移动休整营地 · 餐桌前',
    lines: [
      { char: 'zani', emote: 0, speaker: '赞妮', text: '打高难本前必须来一杯零糖冰美式，提神醒脑才能完美盾反。' },
      { char: 'shorekeeper', emote: 1, speaker: '守岸人', text: '可是温热的星海花茶更能稳定心率，让变奏衔接丝毫不乱呢。' },
      { char: 'phoebe', emote: 0, speaker: '菲比', text: '小孩才做选择，我把两杯倒在一起加冰块喝！' },
    ],
    choices: [
      { id: 'a', label: '力挺赞妮！全员干杯冰美式', tag: '攻击力永久 +24% · +30 奇境币', riskTone: 'safe', outcomeText: '精神百倍！全队输出欲望直线飙升！', effect: { bonusAtkPct: 0.24, coins: 30 } },
      { id: 'b', label: '力挺守岸人！静享星海下午茶', tag: '全队回复 50% 血 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '身心俱净，状态稳如泰山！', effect: { hpPct: 0.5, removeCurse: true } },
      { id: 'c', label: '喝下菲比发明的「鸳鸯美式花茶」', tag: '必得 1 枚金色遗物 · 扣 12% 血', riskTone: 'chaotic', outcomeText: '味蕾遭受重击，但诡异的灵感竟然催生了一枚金遗物！', effect: { grantGoldRelic: true, hpPct: -0.12 } },
    ],
  },
  {
    id: 'ev_18_shiny_gulpuff',
    title: '迷路的彩虹异相咕咕河豚',
    location: '阳光草坪 · 喷水池边',
    lines: [
      { char: 'phoebe', emote: 1, speaker: '菲比', text: '快看快看！那只七彩闪光河豚正抱着一颗大金球打瞌睡！' },
      { char: 'phrolova', emote: 0, speaker: '弗洛洛', text: '脚步放轻点，吓跑它我们就只能吃草了。' },
      { char: 'shorekeeper', emote: 2, speaker: '守岸人', text: '它睡得这么香，直接拿走会不会有点不好意思呀……' },
    ],
    choices: [
      { id: 'a', label: '用一根热烤串温柔交换它的金球', tag: '-35 奇境币 · 必得 1 枚金色遗物', riskTone: 'safe', outcomeText: '河豚高兴地吐出一枚金色遗物，抱着烤串滚走了！', effect: { coins: -35, grantGoldRelic: true } },
      { id: 'b', label: '轻轻摸摸它的彩虹肚皮再告别', tag: '全队回复 35% 血 · 暴击率 +9%', riskTone: 'safe', outcomeText: '彩虹星粉洒了大家一身，幸运值瞬间拉满！', effect: { hpPct: 0.35, bonusCritRate: 0.09 } },
      { id: 'c', label: '直接大喊一声把它吓醒抢宝', tag: '+130 奇境币 · 获得 1 枚随机遗物 · 扣 15% 血', riskTone: 'risky', outcomeText: '河豚气鼓鼓喷了十个冰泡才跑，但战利品全留下啦！', effect: { coins: 130, grantRandomRelic: true, hpPct: -0.15 } },
    ],
  },
  {
    id: 'ev_19_portal_prank',
    title: '泰缇斯传送门掉出陌生快递',
    location: '黑海岸 · 双向数据门',
    lines: [
      { char: 'shorekeeper', emote: 3, speaker: '守岸人', text: '咦？数据传送门刚才闪了一下，掉出来一个写着「加急送达」的紫光包裹！' },
      { char: 'zani', emote: 2, speaker: '赞妮', text: '收件人写着“没头脑与不高兴联合小队”……谁起的队名啊！' },
      { char: 'phoebe', emote: 4, speaker: '菲比', text: '是我报的名！快拆开看看里面是什么！' },
    ],
    choices: [
      { id: 'a', label: '当场拆开紫光神秘包裹', tag: '获得 1 枚金色遗物 · 随机 1 枚诅咒', riskTone: 'chaotic', outcomeText: '里面装着超强金色遗物，但防拆封条炸出了一丝诅咒黑烟！', effect: { grantGoldRelic: true, grantCurse: true } },
      { id: 'b', label: '先让守岸人扫描安全后再拆', tag: '获得 1 枚随机遗物 · +55 奇境币', riskTone: 'safe', outcomeText: '完美拆除机关，稳稳拿下实用遗物和运费补贴！', effect: { grantRandomRelic: true, coins: 55 } },
      { id: 'c', label: '写上“拒收退件”原路塞回传送门', tag: '回复 30% 血 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '顺手把身上的负面诅咒一块打包寄走了！真机智！', effect: { hpPct: 0.3, removeCurse: true } },
    ],
  },
  {
    id: 'ev_20_phrolova_conductor_test',
    title: '弗洛洛的魔鬼节拍随堂考',
    location: '歌剧院 · 指挥台中央',
    lines: [
      { char: 'phrolova', emote: 2, speaker: '弗洛洛', text: '全员立正。现在考 124 BPM 重拍弹反，漏一拍今晚加练两小时。' },
      { char: 'phoebe', emote: 5, speaker: '菲比', text: '呜呜我手抖按早了半拍怎么办呀——' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '别怕，我拿盾牌帮你卡节拍，咚、哒、咚、哒！' },
    ],
    choices: [
      { id: 'a', label: '咬牙通过魔鬼 100% 完美拍点考核', tag: '获得「124BPM 节拍之心」或升级遗物', riskTone: 'safe', outcomeText: '弗洛洛难得露出满意微笑：“不错，总算有点协奏的样子了。”', effect: { grantSpecificRelic: 'rhythm_metronome_heart', bonusAtkPct: 0.1 } },
      { id: 'b', label: '交 45 奇境币给指挥家买润喉糖免考', tag: '-45 奇境币 · 全队强化 1 遗物 + 回血 30%', riskTone: 'safe', outcomeText: '弗洛洛收下润喉糖，顺手给全队调校了一番共鸣回路！', effect: { coins: -45, upgradeRandomRelic: true, hpPct: 0.3 } },
      { id: 'c', label: '大喊“我就要乱拍子自由爵士！”', tag: '+115 奇境币 · 暴击率 +11% · 扣 10% 血', riskTone: 'risky', outcomeText: '被指挥棒敲了脑门，但乱拳打死老师傅的灵感意外好用！', effect: { coins: 115, bonusCritRate: 0.11, hpPct: -0.1 } },
    ],
  },
  {
    id: 'ev_21_snow_hot_spring',
    title: '古刹后山的隐秘雪地温泉',
    location: '乘霄山 · 雾凇灵泉',
    lines: [
      { char: 'shorekeeper', emote: 1, speaker: '守岸人', text: '漫天大雪里竟然有一池冒着热气的共鸣灵泉，水温非常舒服哦。' },
      { char: 'zani', emote: 0, speaker: '赞妮', text: '太好了……再不泡一下，我这副老腰都要和机械盾焊在一起了。' },
      { char: 'phoebe', emote: 0, speaker: '菲比', text: '我把温泉蛋和烤玉米一起放进泉眼煮啦！' },
    ],
    choices: [
      { id: 'a', label: '舒舒服服泡满半小时温泉', tag: '全队回复 65% 生命 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '浑身暖洋洋的，所有疲劳和负面状态统统消散！', effect: { hpPct: 0.65, removeCurse: true } },
      { id: 'b', label: '潜入泉底摸索发光的共鸣泉眼', tag: '必得 1 枚金色遗物 · 扣 10% 血', riskTone: 'risky', outcomeText: '差点被热泉呛了一口，但摸出一枚滚烫的金色遗物！', effect: { grantGoldRelic: true, hpPct: -0.1 } },
      { id: 'c', label: '品尝菲比秘制的灵泉烤玉米', tag: '攻击力永久 +18% · 回复 25% 血', riskTone: 'safe', outcomeText: '清甜弹牙！全队干劲十足地踏上下一层！', effect: { bonusAtkPct: 0.18, hpPct: 0.25 } },
    ],
  },
  {
    id: 'ev_22_red120_bounty',
    title: '贴在公告栏上的红名悬赏令',
    location: '拉古那广场 · 佣兵告示板',
    lines: [
      { char: 'zani', emote: 1, speaker: '赞妮', text: '有人出双倍赏金通缉附近那只 120 级红名精英——奖金够吃一个月烤肉。' },
      { char: 'phrolova', emote: 2, speaker: '弗洛洛', text: '正好缺一枚高阶遗物，接下这张悬赏令吧。' },
      { char: 'phoebe', emote: 3, speaker: '菲比', text: '可是它头顶的 120 级红字都在冒闪电欸……' },
    ],
    choices: [
      { id: 'a', label: '撕下悬赏令！立刻开打 120 级红名怪', tag: '触发红名伏击战 · 胜后双倍金遗物！', riskTone: 'chaotic', outcomeText: '全队武器出鞘，红名高危强敌已现身战场！', effect: { ambushRed120: true } },
      { id: 'b', label: '只领一份侦查预付款稳健推进', tag: '+95 奇境币 · 暴击率 +6%', riskTone: 'safe', outcomeText: '先落袋为安，留得青山在！', effect: { coins: 95, bonusCritRate: 0.06 } },
      { id: 'c', label: '在悬赏令旁边贴上菲比的可爱涂鸦', tag: '获得 1 枚随机遗物 · 回复 20% 血', riskTone: 'safe', outcomeText: '路过的粉丝笑翻了，顺手打赏了一枚精致遗物！', effect: { grantRandomRelic: true, hpPct: 0.2 } },
    ],
  },
  {
    id: 'ev_23_black_market_coupon',
    title: '黑市老板掉在地上的打折券',
    location: '回廊拐角 · 暗影灯柱下',
    lines: [
      { char: 'phoebe', emote: 2, speaker: '菲比', text: '咦？地上有张亮晶晶的“黑市一折神券”，上面还沾着一点红油！' },
      { char: 'shorekeeper', emote: 2, speaker: '守岸人', text: '失主现在应该很着急吧，如果还给他，也许会有意想不到的回报。' },
      { char: 'phrolova', emote: 1, speaker: '弗洛洛', text: '或者直接换成现钱，在奇境里可别太天真。' },
    ],
    choices: [
      { id: 'a', label: '拾金不昧还给黑市老板', tag: '必得 1 枚金色遗物 · +40 奇境币', riskTone: 'safe', outcomeText: '老板感动得热泪盈眶，直接塞给你压箱底的镇店金遗物！', effect: { grantGoldRelic: true, coins: 40 } },
      { id: 'b', label: '当场兑现成巨额奇境币', tag: '+145 奇境币 · 获得 1 枚随机诅咒', riskTone: 'chaotic', outcomeText: '金币到手！不过被黑市老板远程念了两句碎碎念诅咒。', effect: { coins: 145, grantCurse: true } },
      { id: 'c', label: '拿打折券换全队装备全面保养', tag: '随机 1 枚遗物升级 · 攻击 +14%', riskTone: 'safe', outcomeText: '打磨得锃亮如新，战斗力立竿见影！', effect: { upgradeRandomRelic: true, bonusAtkPct: 0.14 } },
    ],
  },
  {
    id: 'ev_24_mirror_photo_booth',
    title: '能照出理想形态的奇境魔镜',
    location: '深坠回廊 · 星尘大厅',
    lines: [
      { char: 'phoebe', emote: 4, speaker: '菲比', text: '哇！镜子里的我举着一根比人还高的黄金神圣烤串！' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '镜子里的我居然在海边躺椅上休带薪年假……这镜子太懂我了！' },
      { char: 'shorekeeper', emote: 0, speaker: '守岸人', text: '它正在将大家的心象具现为真实的共鸣力量呢。' },
    ],
    choices: [
      { id: 'a', label: '触碰镜面具现专属角色心象之力', tag: '必得 1 枚金色遗物 · 暴击 +6%', riskTone: 'safe', outcomeText: '镜面涟漪荡开，一枚闪耀着心象光辉的金遗物落入掌心！', effect: { grantGoldRelic: true, bonusCritRate: 0.06 } },
      { id: 'b', label: '让魔镜把全队最强构筑镜像强化', tag: '强化随机 1 枚已有遗物 + 攻击 +16%', riskTone: 'safe', outcomeText: '重影重合，你最得手的流派组件威力暴涨！', effect: { upgradeRandomRelic: true, bonusAtkPct: 0.16 } },
      { id: 'c', label: '把所有负面诅咒扔进魔镜封印', tag: '净化 1 枚诅咒 · 回复 35% 血 · +40 币', riskTone: 'safe', outcomeText: '魔镜一口吞下黑气，吐出一捧闪亮金币作为谢礼！', effect: { removeCurse: true, hpPct: 0.35, coins: 40 } },
    ],
  },
  {
    id: 'ev_25_final_banquet',
    title: '决战前的四人深夜烧烤誓师',
    location: '第 14 层前哨 · 星空露台',
    lines: [
      { char: 'phoebe', emote: 1, speaker: '菲比', text: '大家举起烤串！不管是洛蕾莱、无冠者还是岁主·角，今天全都要拿下！' },
      { char: 'phrolova', emote: 4, speaker: '弗洛洛', text: '……难得同意你一次。走吧，去奏响最终乐章。' },
      { char: 'zani', emote: 3, speaker: '赞妮', text: '盾牌热好了，守岸人星域就位——全员出发！' },
    ],
    choices: [
      { id: 'a', label: '豪迈干杯！全员火力全开冲刺关底', tag: '攻击力永久 +30% · 暴击率 +10%', riskTone: 'safe', outcomeText: '热血沸腾！全队带着巅峰杀意直奔终局周本 Boss！', effect: { bonusAtkPct: 0.3, bonusCritRate: 0.1 } },
      { id: 'b', label: '饱餐一顿并彻底净化所有隐患', tag: '全队回复 60% 血 · 净化 1 枚诅咒', riskTone: 'safe', outcomeText: '满状态轻装上阵，稳操胜券！', effect: { hpPct: 0.6, removeCurse: true } },
      { id: 'c', label: '触发压轴「烤串神签盲盒」加持', tag: '获得「烤串神签盲盒」或金遗物 + 75 币', riskTone: 'chaotic', outcomeText: '神圣孜然的香气环绕全身，奇境终点就在眼前！', effect: { grantSpecificRelic: 'bbq_gambler_skewer', coins: 75 } },
    ],
  },
];

export const ILLUSIVE_EVENT_MAP: Record<string, IllusiveEventDef> = Object.fromEntries(
  ILLUSIVE_EVENTS.map((e) => [e.id, e])
);
