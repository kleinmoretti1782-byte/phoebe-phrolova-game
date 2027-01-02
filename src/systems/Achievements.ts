import { SKIN_CATALOG } from '../game/CosmeticsCatalog';
import type { CharacterId, MetaSave, WeaponId } from '../game/types';

export type AchievementCategory =
  | 'combat_art'
  | 'boss_conquest'
  | 'illusive_explore'
  | 'coop_battle'
  | 'fun_collection';

export const ACHIEVEMENT_CATEGORIES: ReadonlyArray<{
  id: AchievementCategory;
  label: string;
  icon: string;
  accent: string;
}> = [
  { id: 'combat_art', label: '战斗艺术', icon: '⚔️', accent: '#f97316' },
  { id: 'boss_conquest', label: '强敌制霸', icon: '👑', accent: '#dc2626' },
  { id: 'illusive_explore', label: '奇境探索', icon: '🌌', accent: '#7c3aed' },
  { id: 'coop_battle', label: '联机共斗', icon: '🤝', accent: '#db2777' },
  { id: 'fun_collection', label: '整活收集', icon: '🎭', accent: '#0284c7' },
] as const;

export interface DynamicTitleDef {
  id: string;
  name: string;
  gradient: [string, string, string];
  glowColor: string;
  unlockAchievementId: string;
  desc: string;
}

export const DYNAMIC_TITLES: readonly DynamicTitleDef[] = [
  {
    id: 'title_resonance_rookie',
    name: '【拉古那协奏新星】',
    gradient: ['#fde047', '#38bdf8', '#f472b6'],
    glowColor: '#fde047',
    unlockAchievementId: 'c_first_parry',
    desc: '完成首次逆势回击或演练启程解锁',
  },
  {
    id: 'title_sonata_master',
    name: '【五星合鸣使】',
    gradient: ['#fde047', '#38bdf8', '#c084fc'],
    glowColor: '#38bdf8',
    unlockAchievementId: 'i_sonata_5pc',
    desc: '在声骸工作台激活任意一套 5 件套合鸣羁绊解锁',
  },
  {
    id: 'title_crownless_nightmare',
    name: '【无冠者之噩梦】',
    gradient: ['#c084fc', '#ff2a55', '#fde047'],
    glowColor: '#ff2a55',
    unlockAchievementId: 'c_crownless_5parry',
    desc: '达成无冠者 5 连弹反 / 连续 5 次完美弹反解锁',
  },
  {
    id: 'title_quickswap_sage',
    name: '【合轴幻影宗师】',
    gradient: ['#38bdf8', '#818cf8', '#f472b6'],
    glowColor: '#818cf8',
    unlockAchievementId: 'c_quickswap_20',
    desc: '单局触发 20 次真·合轴残影解锁',
  },
  {
    id: 'title_100k_nuke',
    name: '【十万核爆艺术家】',
    gradient: ['#fde047', '#ef4444', '#f97316'],
    glowColor: '#f97316',
    unlockAchievementId: 'c_hit_100k',
    desc: '单次伤害突破 100,000 解锁',
  },
  {
    id: 'title_six_breaker',
    name: '【六王碎韧者】',
    gradient: ['#facc15', '#fb923c', '#ef4444'],
    glowColor: '#fb923c',
    unlockAchievementId: 'b_stagger_all6',
    desc: '累计破韧全部 6 只周本 Boss 解锁',
  },
  {
    id: 'title_hologram_god',
    name: '【全息登神者】',
    gradient: ['#facc15', '#ffffff', '#fb923c'],
    glowColor: '#facc15',
    unlockAchievementId: 'm_holo_18',
    desc: '全息战略六阶满词条 18★ 通关解锁',
  },
  {
    id: 'title_finale_sovereign',
    name: '【终焉车轮主宰】',
    gradient: ['#ef4444', '#f97316', '#fde047'],
    glowColor: '#ef4444',
    unlockAchievementId: 'b_finale_clear',
    desc: '通关 6 Boss 终焉车轮战解锁',
  },
  {
    id: 'title_illusive_conqueror',
    name: '【异想奇境征服者】',
    gradient: ['#a855f7', '#38bdf8', '#fde047'],
    glowColor: '#a855f7',
    unlockAchievementId: 'i_clear_15',
    desc: '通关深坠异想奇境第 15 层解锁',
  },
  {
    id: 'title_comedy_king',
    name: '【黎那汐塔喜剧之王】',
    gradient: ['#fb923c', '#fde047', '#f472b6'],
    glowColor: '#fb923c',
    unlockAchievementId: 'i_events_15',
    desc: '累计触发 15 场不同相声奇遇解锁',
  },
  {
    id: 'title_gold_medic',
    name: '【金牌急救员】',
    gradient: ['#4ade80', '#38bdf8', '#fde047'],
    glowColor: '#4ade80',
    unlockAchievementId: 'co_rescue_10',
    desc: '2P 联机累计救援倒地队友 10 次解锁',
  },
  {
    id: 'title_overload_maestro',
    name: '【超载协奏使】',
    gradient: ['#ec4899', '#fde047', '#38bdf8'],
    glowColor: '#ec4899',
    unlockAchievementId: 'co_overload_5',
    desc: '2P 联机累计触发 5 次双人 G 键超载合体技解锁',
  },
  {
    id: 'title_full_collector',
    name: '【全图鉴典藏家】',
    gradient: ['#f472b6', '#fde047', '#38bdf8'],
    glowColor: '#f472b6',
    unlockAchievementId: 'f_all_16_skins',
    desc: '集齐 4 位角色全部 16 套涂装解锁',
  },
  {
    id: 'title_skewer_bomber',
    name: '【烤串爆破王】',
    gradient: ['#fb923c', '#ef4444', '#fde047'],
    glowColor: '#fb923c',
    unlockAchievementId: 'f_skewer_firework_boss',
    desc: '用圣光烤串神签或烟花桶击杀 Boss 解锁',
  },
  {
    id: 'title_s6_transcendent',
    name: '【S6 满链共鸣者】',
    gradient: ['#fde047', '#f472b6', '#38bdf8'],
    glowColor: '#fde047',
    unlockAchievementId: 'f_any_s6',
    desc: '解锁任意 1 位角色的 S6 满链共鸣解锁',
  },
] as const;

export const DYNAMIC_TITLE_MAP: Record<string, DynamicTitleDef> = Object.fromEntries(
  DYNAMIC_TITLES.map((t) => [t.id, t])
);

export interface AchievementDef {
  id: string;
  name: string;
  category: AchievementCategory;
  icon: string;
  desc: string;
  rewardAstrite: number;
  titleId?: string;
  check: (s: MetaSave) => boolean;
}

const FIVE_STAR_WEAPONS: readonly WeaponId[] = [
  'luminous_hymn',
  'radiant_bbq_skewer',
  'lethean_elegy',
  'stringmaster',
  'blazing_justice',
  'stellar_symphony',
];

const ALL_CHARS: readonly CharacterId[] = ['phoebe', 'phrolova', 'zani', 'shorekeeper'];

/**
 * 50 Curated Achievements across 5 Categories (10 per category).
 * Event-driven evaluation only — NEVER polled per animation frame!
 */
export const ACHIEVEMENTS_50: readonly AchievementDef[] = [
  // ================= 1. 战斗艺术 (10) =================
  {
    id: 'c_first_parry',
    name: '听见铛的一声了吗',
    category: 'combat_art',
    icon: '🛡️',
    desc: '累计成功触发 1 次逆势回击（或开启共鸣演练场特训）',
    rewardAstrite: 160,
    titleId: 'title_resonance_rookie',
    check: (s) => s.cumulativeStats.parries >= 1 || (s.cumulativeStats.trainingVisits ?? 0) >= 1,
  },
  {
    id: 'c_parry_20',
    name: '铁匠铺首席学徒',
    category: 'combat_art',
    icon: '🔨',
    desc: '累计成功逆势回击 20 次',
    rewardAstrite: 240,
    check: (s) => s.cumulativeStats.parries >= 20,
  },
  {
    id: 'c_parry_100',
    name: '黄金双圈支配者',
    category: 'combat_art',
    icon: '👑',
    desc: '累计成功逆势回击 100 次',
    rewardAstrite: 480,
    check: (s) => s.cumulativeStats.parries >= 100,
  },
  {
    id: 'c_crownless_5parry',
    name: '无冠者之噩梦',
    category: 'combat_art',
    icon: '⚔️',
    desc: '无伤连续弹反无冠者五连枪舞（或连续完美弹反 ≥5 次）',
    rewardAstrite: 480,
    titleId: 'title_crownless_nightmare',
    check: (s) =>
      (s.cumulativeStats.crownlessFiveParry ?? false) ||
      s.cumulativeStats.fourParryStreak >= 5,
  },
  {
    id: 'c_dodge_10',
    name: '极限时停大师',
    category: 'combat_art',
    icon: '⏳',
    desc: '累计触发 10 次极限闪避时停',
    rewardAstrite: 240,
    check: (s) => s.cumulativeStats.dodges >= 10,
  },
  {
    id: 'c_quickswap_20',
    name: '影分身合轴宗师',
    category: 'combat_art',
    icon: '🌀',
    desc: '单局触发 20 次真·合轴残影留场协同',
    rewardAstrite: 320,
    titleId: 'title_quickswap_sage',
    check: (s) => (s.cumulativeStats.maxRunQuickSwaps ?? 0) >= 20,
  },
  {
    id: 'c_hit_100k',
    name: '十万核爆瞬间',
    category: 'combat_art',
    icon: '☄️',
    desc: '单次攻击伤害突破 100,000（或累计单次暴击破万 ×10）',
    rewardAstrite: 480,
    titleId: 'title_100k_nuke',
    check: (s) => (s.cumulativeStats.maxSingleHit ?? 0) >= 100000,
  },
  {
    id: 'c_style_s',
    name: '华丽度 S 阶演出',
    category: 'combat_art',
    icon: '✨',
    desc: '任一对局达到 S 或 SSS 华丽度评级',
    rewardAstrite: 240,
    check: (s) => s.cumulativeStats.maxStyleS,
  },
  {
    id: 'c_stagger_10',
    name: '跪下！给爷输出！',
    category: 'combat_art',
    icon: '💥',
    desc: '累计将敌人破韧瘫痪 10 次',
    rewardAstrite: 240,
    check: (s) => s.cumulativeStats.staggers >= 10,
  },
  {
    id: 'c_kills_500',
    name: '拉古那环保清洁工',
    category: 'combat_art',
    icon: '🧹',
    desc: '累计击败 500 只声骸',
    rewardAstrite: 320,
    check: (s) => s.totalKills >= 500,
  },

  // ================= 2. 强敌制霸 (10) =================
  {
    id: 'm_first_run',
    name: '初入拉古那野餐',
    category: 'boss_conquest',
    icon: '🧺',
    desc: '完成 1 局任意战斗模式结算',
    rewardAstrite: 160,
    check: (s) => s.totalRuns >= 1,
  },
  {
    id: 'm_clear_1',
    name: '拉古那协奏冠军',
    category: 'boss_conquest',
    icon: '🏆',
    desc: '通关 1 次声骸潮、全息或终焉车轮战',
    rewardAstrite: 320,
    check: (s) => s.cumulativeStats.clears >= 1,
  },
  {
    id: 'm_red_1',
    name: '屠红名战神',
    category: 'boss_conquest',
    icon: '☠️',
    desc: '斩杀 1 只 120 级红名高危精英',
    rewardAstrite: 320,
    check: (s) => s.redMobKills >= 1,
  },
  {
    id: 'm_red_5',
    name: '红名收割机',
    category: 'boss_conquest',
    icon: '🩸',
    desc: '累计斩杀 5 只 120 级红名高危怪',
    rewardAstrite: 480,
    check: (s) => s.redMobKills >= 5,
  },
  {
    id: 'm_hecate',
    name: '梦魇终曲',
    category: 'boss_conquest',
    icon: '🎭',
    desc: '击败周本 Boss 梦魇·赫卡忒',
    rewardAstrite: 320,
    check: (s) => s.cumulativeStats.hecateKills >= 1 || s.defeatedBosses.includes('nightmare_hecate'),
  },
  {
    id: 'b_stagger_all6',
    name: '六大周本膝盖粉碎机',
    category: 'boss_conquest',
    icon: '⚡',
    desc: '累计破韧全部 6 只周本 Boss（异构/古龙/赫卡忒/洛蕾莱/无冠者/岁主·角）',
    rewardAstrite: 640,
    titleId: 'title_six_breaker',
    check: (s) => (s.cumulativeStats.staggeredBossIds?.length ?? 0) >= 6,
  },
  {
    id: 'm_holo_6',
    name: '全息六阶挑战者',
    category: 'boss_conquest',
    icon: '🌟',
    desc: '全息战略六阶通关 ≥6 星',
    rewardAstrite: 320,
    check: (s) => s.hologramBestStars >= 6,
  },
  {
    id: 'm_holo_18',
    name: '全息 18 星登神',
    category: 'boss_conquest',
    icon: '🔱',
    desc: '全息战略六阶满词条 ≥18★ 通关',
    rewardAstrite: 800,
    titleId: 'title_hologram_god',
    check: (s) => s.hologramBestStars >= 18,
  },
  {
    id: 'b_finale_clear',
    name: '终焉车轮主宰',
    category: 'boss_conquest',
    icon: '🔥',
    desc: '通关 6 Boss 终焉车轮战',
    rewardAstrite: 640,
    titleId: 'title_finale_sovereign',
    check: (s) => (s.finaleRushClears ?? 0) >= 1,
  },
  {
    id: 'b_finale_sub5',
    name: '五分钟速通传说',
    category: 'boss_conquest',
    icon: '⏱️',
    desc: '6 Boss 终焉车轮战在 5 分钟（300 秒）内通关',
    rewardAstrite: 800,
    check: (s) => (s.finaleRushBestTimeSec ?? 0) > 0 && (s.finaleRushBestTimeSec ?? 9999) <= 300,
  },

  // ================= 3. 奇境探索 (10) =================
  {
    id: 'i_first_step',
    name: '初探深坠奇境',
    category: 'illusive_explore',
    icon: '🧭',
    desc: '踏入深坠异想奇境并推进至第 3 层',
    rewardAstrite: 160,
    check: (s) => (s.illusiveBestFloor ?? 0) >= 3,
  },
  {
    id: 'i_floor_8',
    name: '中继试炼突破',
    category: 'illusive_explore',
    icon: '🏛️',
    desc: '抵达深坠异想奇境第 8 层中继 Boss',
    rewardAstrite: 320,
    check: (s) => (s.illusiveBestFloor ?? 0) >= 8,
  },
  {
    id: 'i_clear_15',
    name: '异想奇境征服者',
    category: 'illusive_explore',
    icon: '🌌',
    desc: '通关深坠异想奇境第 15 层关底 Boss',
    rewardAstrite: 640,
    titleId: 'title_illusive_conqueror',
    check: (s) => (s.illusiveClears ?? 0) >= 1,
  },
  {
    id: 'i_events_5',
    name: '拉古那听书人',
    category: 'illusive_explore',
    icon: '📖',
    desc: '累计触发 5 场不同的黎那汐塔相声奇遇',
    rewardAstrite: 240,
    check: (s) => (s.cumulativeStats.seenIllusiveEventIds?.length ?? 0) >= 5,
  },
  {
    id: 'i_events_15',
    name: '黎那汐塔喜剧之王',
    category: 'illusive_explore',
    icon: '🤡',
    desc: '累计触发 15 场不同的黎那汐塔相声奇遇',
    rewardAstrite: 640,
    titleId: 'title_comedy_king',
    check: (s) => (s.cumulativeStats.seenIllusiveEventIds?.length ?? 0) >= 15,
  },
  {
    id: 'i_gold_relics_8',
    name: '金遗物大亨',
    category: 'illusive_explore',
    icon: '💰',
    desc: '单局深坠异想奇境同时持有 ≥8 枚金色遗物',
    rewardAstrite: 480,
    check: (s) => (s.cumulativeStats.maxIllusiveGoldRelics ?? 0) >= 8,
  },
  {
    id: 'i_tower_5',
    name: '深塔新秀',
    category: 'illusive_explore',
    icon: '🪜',
    desc: '逆境深塔抵达第 5 层',
    rewardAstrite: 240,
    check: (s) => s.towerBestFloor >= 5,
  },
  {
    id: 'm_tower_10',
    name: '深塔 10 层突破',
    category: 'illusive_explore',
    icon: '🗼',
    desc: '逆境深塔抵达第 10 层',
    rewardAstrite: 480,
    check: (s) => s.towerBestFloor >= 10,
  },
  {
    id: 'i_maps_all3',
    name: '三界巡演游客',
    category: 'illusive_explore',
    icon: '🗺️',
    desc: '分别在浮空狂欢城、雪落古刹、泰缇斯星海各战斗过至少 1 场',
    rewardAstrite: 320,
    check: (s) => (s.cumulativeStats.visitedMapIds?.length ?? 0) >= 3,
  },
  {
    id: 'i_sonata_5pc',
    name: '合鸣共振完全体',
    category: 'illusive_explore',
    icon: '💠',
    desc: '在声骸工作台激活任意一套 5 件套合鸣羁绊',
    rewardAstrite: 320,
    titleId: 'title_sonata_master',
    check: (s) => (s.cumulativeStats.activatedSonata5Ids?.length ?? 0) >= 1,
  },

  // ================= 4. 联机共斗 (10) =================
  {
    id: 'co_first_match',
    name: '并肩共斗第一战',
    category: 'coop_battle',
    icon: '🤝',
    desc: '进入并完成 1 场 2P 联机共斗',
    rewardAstrite: 240,
    check: (s) => (s.cumulativeStats.coopMatches ?? 0) >= 1,
  },
  {
    id: 'co_rescue_1',
    name: '拉你一把！',
    category: 'coop_battle',
    icon: '🩹',
    desc: '2P 联机中成功救援倒地队友 1 次',
    rewardAstrite: 240,
    check: (s) => (s.cumulativeStats.coopRescues ?? 0) >= 1,
  },
  {
    id: 'co_rescue_10',
    name: '金牌急救员',
    category: 'coop_battle',
    icon: '🚑',
    desc: '2P 联机累计救援倒地队友 10 次',
    rewardAstrite: 640,
    titleId: 'title_gold_medic',
    check: (s) => (s.cumulativeStats.coopRescues ?? 0) >= 10,
  },
  {
    id: 'co_overload_1',
    name: '双人超载初鸣',
    category: 'coop_battle',
    icon: '⚡',
    desc: '2P 联机触发 1 次双人 G 键超载合体技',
    rewardAstrite: 240,
    check: (s) => (s.cumulativeStats.coopOverloads ?? 0) >= 1,
  },
  {
    id: 'co_overload_5',
    name: '超载协奏大师',
    category: 'coop_battle',
    icon: '🌟',
    desc: '2P 联机累计触发 5 次双人 G 键超载合体技',
    rewardAstrite: 480,
    titleId: 'title_overload_maestro',
    check: (s) => (s.cumulativeStats.coopOverloads ?? 0) >= 5,
  },
  {
    id: 'co_holo_clear',
    name: '双人速通全息',
    category: 'coop_battle',
    icon: '👑',
    desc: '2P 联机通关全息战略六阶',
    rewardAstrite: 480,
    check: (s) => (s.coopHologramBestStars ?? 0) > 0 || (s.coopHologramBestTimeSec ?? 0) > 0,
  },
  {
    id: 'co_finale_clear',
    name: '双人终焉制霸',
    category: 'coop_battle',
    icon: '🔥',
    desc: '2P 联机通关 6 Boss 终焉车轮战',
    rewardAstrite: 640,
    check: (s) => (s.coopFinaleRushBestTimeSec ?? 0) > 0,
  },
  {
    id: 'co_illusive_clear',
    name: '双人奇境同行',
    category: 'coop_battle',
    icon: '🌌',
    desc: '2P 联机完成一场深坠异想奇境合作探索',
    rewardAstrite: 480,
    check: (s) => (s.cumulativeStats.coopIllusiveRuns ?? 0) >= 1,
  },
  {
    id: 'co_twin_heroes',
    name: '双生镜像舞台',
    category: 'coop_battle',
    icon: '👯',
    desc: '在 2P 联机中与队友选用同一名角色并肩作战',
    rewardAstrite: 240,
    check: (s) => Boolean(s.cumulativeStats.coopTwinHeroes),
  },
  {
    id: 'co_emote_spam',
    name: '联机表情包大战',
    category: 'coop_battle',
    icon: '😜',
    desc: '在 2P 联机中累计发送 10 次表情包互怼',
    rewardAstrite: 240,
    check: (s) => (s.cumulativeStats.coopEmotesSent ?? 0) >= 10,
  },

  // ================= 5. 整活收集 (10) =================
  {
    id: 'e_first_absorb',
    name: 'F 键按冒烟了',
    category: 'fun_collection',
    icon: '🔮',
    desc: '累计吸收 1 枚声骸',
    rewardAstrite: 160,
    check: (s) => s.cumulativeStats.echoesAbsorbed >= 1,
  },
  {
    id: 'e_all_9',
    name: '全声骸图鉴制霸',
    category: 'fun_collection',
    icon: '📘',
    desc: '发现全部 12 种声骸（含洛蕾莱/无冠者/岁主·角）',
    rewardAstrite: 480,
    check: (s) => s.discoveredEchoes.length >= 12,
  },
  {
    id: 'e_double_crit',
    name: '双暴毕业欧皇',
    category: 'fun_collection',
    icon: '🎰',
    desc: '调谐开出 1 枚暴击+爆伤双暴声骸',
    rewardAstrite: 320,
    check: (s) => s.cumulativeStats.doubleCrits >= 1,
  },
  {
    id: 'e_bad_roll',
    name: '三条小防御：留着过年？',
    category: 'fun_collection',
    icon: '💀',
    desc: '调谐歪出 1 次双小防/小生命词条',
    rewardAstrite: 160,
    check: (s) => s.cumulativeStats.badRolls >= 1,
  },
  {
    id: 'e_fuse_5',
    name: '废胚粉碎机',
    category: 'fun_collection',
    icon: '♻️',
    desc: '累计完成 5 次 5 合 1 声骸融合',
    rewardAstrite: 320,
    check: (s) => s.cumulativeStats.fusions >= 5,
  },
  {
    id: 'f_ten_pull',
    name: '十连出金玄学',
    category: 'fun_collection',
    icon: '🎉',
    desc: '累计星声唤取达到 10 抽（或持有任意 1 把五星专武）',
    rewardAstrite: 240,
    check: (s) =>
      s.totalPulls >= 10 || FIVE_STAR_WEAPONS.some((w) => (s.weapons[w] ?? 0) >= 1),
  },
  {
    id: 'f_all_16_skins',
    name: '全图鉴典藏家',
    category: 'fun_collection',
    icon: '👗',
    desc: '集齐 4 位角色全部 16 套涂装',
    rewardAstrite: 800,
    titleId: 'title_full_collector',
    check: (s) => s.unlockedSkins.length >= Object.keys(SKIN_CATALOG).length,
  },
  {
    id: 'f_skewer_firework_boss',
    name: '整活爆破艺术家',
    category: 'fun_collection',
    icon: '🍢',
    desc: '使用【圣光烤串神签】或战场【烟花桶】击杀 1 只 Boss',
    rewardAstrite: 480,
    titleId: 'title_skewer_bomber',
    check: (s) => Boolean(s.cumulativeStats.skewerOrFireworkBossKill),
  },
  {
    id: 'f_any_s6',
    name: '满命共鸣巅峰',
    category: 'fun_collection',
    icon: '💎',
    desc: '解锁任意 1 位角色的 S6 满链共鸣',
    rewardAstrite: 800,
    titleId: 'title_s6_transcendent',
    check: (s) => ALL_CHARS.some((c) => (s.resonanceChains?.[c] ?? 0) >= 6),
  },
  {
    id: 'f_skewer',
    name: '菲比烤串大胃王',
    category: 'fun_collection',
    icon: '🍖',
    desc: '累计捡起 10 份烤串（或点亮任意 1 阶角色共鸣链）',
    rewardAstrite: 160,
    check: (s) =>
      s.cumulativeStats.skewers >= 10 ||
      ALL_CHARS.some((c) => (s.resonanceChains?.[c] ?? 0) >= 1),
  },
] as const;

export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS_50.map((a) => [a.id, a])
);

export function evaluateNewAchievements50(save: MetaSave): string[] {
  const newly: string[] = [];
  for (const a of ACHIEVEMENTS_50) {
    if (!save.unlockedAchievements.includes(a.id) && a.check(save)) {
      newly.push(a.id);
    }
  }
  return newly;
}

export function getUnlockedTitleIds(save: MetaSave): string[] {
  const set = new Set<string>(save.unlockedTitles ?? []);
  for (const t of DYNAMIC_TITLES) {
    if (save.unlockedAchievements.includes(t.unlockAchievementId)) {
      set.add(t.id);
    }
  }
  return Array.from(set);
}
