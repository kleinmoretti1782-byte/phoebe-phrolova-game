import { SeededRNG } from '../engine/SeededRNG';
import { ALL_BOSS_IDS } from '../game/BossRegistry';
import type { SelectableMapId } from '../game/MapRegistry';
import type { BossId } from '../game/types';
import type { OwnedIllusiveRelic } from './IllusiveRelics';

export type IllusiveNodeKind =
  | 'combat'
  | 'elite_red120'
  | 'event'
  | 'market'
  | 'camp'
  | 'mid_boss'
  | 'final_boss';

export interface IllusiveNodeMeta {
  kind: IllusiveNodeKind;
  label: string;
  shortLabel: string;
  icon: string;
  bg: string;
  border: string;
  desc: string;
}

export const ILLUSIVE_NODE_META: Record<IllusiveNodeKind, IllusiveNodeMeta> = {
  combat: {
    kind: 'combat',
    label: '声骸战斗房',
    shortLabel: '战斗',
    icon: '⚔️',
    bg: '#dbeafe',
    border: '#2563eb',
    desc: '清剿声骸编队 · 掉落 1 枚【异想隐喻】三选一 + 奇境币',
  },
  elite_red120: {
    kind: 'elite_red120',
    label: '120级红名高危房',
    shortLabel: '红名',
    icon: '☠️',
    bg: '#fee2e2',
    border: '#dc2626',
    desc: '高危 Lv.120 红名精英 · 必掉金色【心象遗物】+ 大量奇境币！',
  },
  event: {
    kind: 'event',
    label: '黎那汐塔相声奇遇',
    shortLabel: '奇遇',
    icon: '🎭',
    bg: '#fce7f3',
    border: '#db2777',
    desc: '25 场表情包二创小剧场 · 三选一风险与奇遇抉择！',
  },
  market: {
    kind: 'market',
    label: '调谐黑市',
    shortLabel: '黑市',
    icon: '🪙',
    bg: '#fef9c3',
    border: '#ca8a04',
    desc: '消耗奇境币购买金色遗物、重铸声骸词条、净化诅咒或购置烤串 Buff',
  },
  camp: {
    kind: 'camp',
    label: '烤串营地',
    shortLabel: '营地',
    icon: '🍢',
    bg: '#dcfce7',
    border: '#16a34a',
    desc: '二选一：全队回血 60% / 将任意 1 枚已有隐喻或遗物强化至满级！',
  },
  mid_boss: {
    kind: 'mid_boss',
    label: '中继周本 Boss',
    shortLabel: '中继Boss',
    icon: '👑',
    bg: '#ffedd5',
    border: '#ea580c',
    desc: '第 8 层强敌守关 · 击败必获金色心象遗物 + 大额奇境币！',
  },
  final_boss: {
    kind: 'final_boss',
    label: '终局关底周本 Boss',
    shortLabel: '关底Boss',
    icon: '🐉',
    bg: '#f3e8ff',
    border: '#9333ea',
    desc: '第 15 层终局决战 · 通关解锁「深坠异想奇境制霸」典藏海报！',
  },
};

export interface IllusiveMapNode {
  id: string;
  floor: number; // 1..15
  lane: number; // 0..3 vertical slot
  laneCount: number;
  kind: IllusiveNodeKind;
  nextIds: string[];
  bossId?: BossId;
  mapId: SelectableMapId;
  eventId?: string;
}

export interface IllusiveMarketItem {
  id: string;
  kind: 'relic' | 'reforge' | 'cleanse' | 'skewer_buff';
  relicId?: string;
  title: string;
  desc: string;
  icon: string;
  price: number;
  bought: boolean;
}

export interface IllusiveRunState {
  seed: string;
  nodes: IllusiveMapNode[];
  currentNodeId: string | null; // null before picking Floor 1
  visitedNodeIds: string[];
  floorCleared: number; // 0..15
  coins: number;
  relics: OwnedIllusiveRelic[];
  bonusAtkPct: number;
  bonusCritRate: number;
  usedEventIds: string[];
  hp: number;
  maxHp: number;
  timeSec: number;
  kills: number;
  parryCount: number;
  perfectDodges: number;
  staggerCount: number;
  defeatedBosses: BossId[];
}

const INTERACTIVE_MAPS: SelectableMapId[] = [
  'rinascita_carnival',
  'mt_firmament_snow',
  'black_shores_tethys',
];

/**
 * Generates a 15-Floor horizontal branching roguelike DAG (Slay-the-Spire style)
 * with guaranteed forward & backward connectivity, Floor 8 Mid-Boss, Floor 14 Camp/Market,
 * and Floor 15 Final Weekly Boss from the 6-boss pool + 3 interactive battlefields!
 */
export function generateIllusiveMap(seed: string): IllusiveMapNode[] {
  const rng = new SeededRNG(`${seed}_ILLUSIVE_V33`);
  const bosses = [...ALL_BOSS_IDS];
  const midBossId = rng.pick(bosses);
  const remainingBosses = bosses.filter((b) => b !== midBossId);
  const finalBossId = rng.pick(remainingBosses);

  const columns: IllusiveMapNode[][] = [];

  for (let floor = 1; floor <= 15; floor++) {
    let laneCount = 3;
    if (floor === 8 || floor === 15) laneCount = 1;
    else if (floor === 1 || floor === 14) laneCount = 3;
    else laneCount = rng.chance(0.42) ? 4 : 3;

    const col: IllusiveMapNode[] = [];
    for (let lane = 0; lane < laneCount; lane++) {
      let kind: IllusiveNodeKind = 'combat';
      let bossId: BossId | undefined;
      const mapId: SelectableMapId = rng.pick(INTERACTIVE_MAPS);

      if (floor === 1) {
        kind = 'combat';
      } else if (floor === 8) {
        kind = 'mid_boss';
        bossId = midBossId;
      } else if (floor === 15) {
        kind = 'final_boss';
        bossId = finalBossId;
      } else if (floor === 14) {
        kind = lane === 1 ? 'market' : 'camp';
      } else if (floor === 2) {
        // Guarantee immediate event/combat variety right on Floor 2!
        kind = lane === 1 ? 'event' : lane === 2 ? 'combat' : 'event';
      } else if (floor === 4 || floor === 10) {
        kind = lane === 0 ? 'market' : lane === 1 ? 'event' : lane === 2 ? 'elite_red120' : 'combat';
      } else if (floor === 6 || floor === 12) {
        kind = lane === 0 ? 'camp' : lane === 1 ? 'elite_red120' : lane === 2 ? 'event' : 'market';
      } else {
        const roll = rng.next();
        if (roll < 0.34) kind = 'combat';
        else if (roll < 0.62) kind = 'event';
        else if (roll < 0.78) kind = 'elite_red120';
        else if (roll < 0.9) kind = 'camp';
        else kind = 'market';
      }

      col.push({
        id: `f${floor}_l${lane}`,
        floor,
        lane,
        laneCount,
        kind,
        nextIds: [],
        bossId,
        mapId,
      });
    }
    columns.push(col);
  }

  // Wire DAG edges cleanly so EVERY node has >=1 outgoing and >=1 incoming edge without ugly crossings
  for (let c = 0; c < columns.length - 1; c++) {
    const cur = columns[c];
    const nxt = columns[c + 1];
    const incoming = new Set<string>();

    for (let i = 0; i < cur.length; i++) {
      const norm = cur.length === 1 ? 0.5 : i / (cur.length - 1);
      const targetIdx = nxt.length === 1 ? 0 : Math.round(norm * (nxt.length - 1));
      const primary = nxt[targetIdx];
      cur[i].nextIds.push(primary.id);
      incoming.add(primary.id);

      // Add a second branching diagonal edge for rich route planning
      if (nxt.length > 1 && rng.chance(0.62)) {
        const delta = targetIdx === 0 ? 1 : targetIdx === nxt.length - 1 ? -1 : (rng.chance(0.5) ? 1 : -1);
        const alt = nxt[targetIdx + delta];
        if (alt && !cur[i].nextIds.includes(alt.id)) {
          cur[i].nextIds.push(alt.id);
          incoming.add(alt.id);
        }
      }
    }

    // Ensure every node in nxt has at least one parent
    for (let j = 0; j < nxt.length; j++) {
      if (!incoming.has(nxt[j].id)) {
        const norm = nxt.length === 1 ? 0.5 : j / (nxt.length - 1);
        const parentIdx = cur.length === 1 ? 0 : Math.round(norm * (cur.length - 1));
        cur[parentIdx].nextIds.push(nxt[j].id);
      }
    }
  }

  return columns.flat();
}

export function getReachableNodeIds(state: IllusiveRunState): string[] {
  if (!state.currentNodeId) {
    return state.nodes.filter((n) => n.floor === 1).map((n) => n.id);
  }
  const cur = state.nodes.find((n) => n.id === state.currentNodeId);
  return cur ? [...cur.nextIds] : [];
}

// === Solo Mid-Run Suspend / Resume Persistence ===
const ILLUSIVE_SUSPEND_KEY = 'phoebe_phrolova_illusive_suspend_v33';

export function saveIllusiveSuspendedRun(state: IllusiveRunState): void {
  try {
    localStorage.setItem(ILLUSIVE_SUSPEND_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadIllusiveSuspendedRun(): IllusiveRunState | null {
  try {
    const raw = localStorage.getItem(ILLUSIVE_SUSPEND_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IllusiveRunState>;
    if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) return null;
    return parsed as IllusiveRunState;
  } catch {
    return null;
  }
}

export function clearIllusiveSuspendedRun(): void {
  try {
    localStorage.removeItem(ILLUSIVE_SUSPEND_KEY);
  } catch {
    // ignore
  }
}
