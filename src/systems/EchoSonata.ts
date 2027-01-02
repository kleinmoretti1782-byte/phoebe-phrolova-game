import type { EchoInstance, SonataBonusSummary, SonataId } from '../game/types';

export interface SonataSetDef {
  id: SonataId;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  accentBg: string;
  particleColors: [string, string, string];
  twoTitle: string;
  twoDesc: string;
  fiveTitle: string;
  fiveDesc: string;
  auraLabel: string;
}

export const ALL_SONATA_IDS: readonly SonataId[] = [
  'celestial_light',
  'sun_sinking_eclipse',
  'moonlit_clouds',
  'freezing_frost',
] as const;

export const SONATA_CATALOG: Record<SonataId, SonataSetDef> = {
  celestial_light: {
    id: 'celestial_light',
    name: '浮星祛暗',
    shortName: '浮星',
    icon: '✨',
    color: '#eab308',
    accentBg: '#fef9c3',
    particleColors: ['#fde047', '#fef08a', '#ffffff'],
    twoTitle: '2件：攻击力 +15%',
    twoDesc: '攻击力提升 15%（衍射/光噪全适配）',
    fiveTitle: '5件：流光金星 30% 增伤',
    fiveDesc: '释放重击或引爆光噪后，获得 10 秒 30% 增伤，周身环绕流光金星粒子光环',
    auraLabel: '流光金星光环',
  },
  sun_sinking_eclipse: {
    id: 'sun_sinking_eclipse',
    name: '沉日劫明',
    shortName: '沉日',
    icon: '🌺',
    color: '#e11d48',
    accentBg: '#ffe4e6',
    particleColors: ['#ff2a55', '#a855f7', '#fda4af'],
    twoTitle: '2件：暴击率 +10%',
    twoDesc: '暴击率永久提升 10%',
    fiveTitle: '5件：绯红暗焰叠层 40% 增伤',
    fiveDesc: '普攻与共鸣解放叠层增伤（每层 +8%，最高 5 层 40%），周身环绕绯红暗焰星环',
    auraLabel: '绯红暗焰星环',
  },
  moonlit_clouds: {
    id: 'moonlit_clouds',
    name: '轻云出月',
    shortName: '轻云',
    icon: '☁️',
    color: '#0284c7',
    accentBg: '#e0f2fe',
    particleColors: ['#e0f2fe', '#7dd3fc', '#ffffff'],
    twoTitle: '2件：共鸣效率 +20%',
    twoDesc: '共鸣效率永久提升 20%',
    fiveTitle: '5件：合轴流云 25% 攻 + 减冷却',
    fiveDesc: '触发变奏入场或合轴残影留场时，下位登场角色攻击 +25% 且冷却缩短 20%，周身环绕银白流云光带',
    auraLabel: '银白流云光带',
  },
  freezing_frost: {
    id: 'freezing_frost',
    name: '凝夜白霜',
    shortName: '白霜',
    icon: '❄️',
    color: '#06b6d4',
    accentBg: '#cffafe',
    particleColors: ['#67e8f9', '#bae6fd', '#ffffff'],
    twoTitle: '2件：生命 & 护盾 +20%',
    twoDesc: '最大生命值与护盾强效提升 20%',
    fiveTitle: '5件：寒霜脉冲控场减速',
    fiveDesc: '释放战术技/护盾时向四周爆发寒霜脉冲，减速并霜冻周围敌人，周身环绕冰晶雪花光环',
    auraLabel: '冰晶雪花光环',
  },
};

/**
 * Lossless legacy Sonata ID migration for older saves/echoes:
 * - 'eternal_radiance' -> 'celestial_light' (浮星祛暗)
 * - 'midnight_veil'    -> 'sun_sinking_eclipse' (沉日劫明)
 * - missing/unknown    -> deterministic hash pick across the 4 Sonata sets
 */
export function normalizeSonataId(raw: unknown, fallbackSeed = ''): SonataId {
  if (raw === 'celestial_light' || raw === 'eternal_radiance') return 'celestial_light';
  if (raw === 'sun_sinking_eclipse' || raw === 'midnight_veil') return 'sun_sinking_eclipse';
  if (raw === 'moonlit_clouds') return 'moonlit_clouds';
  if (raw === 'freezing_frost') return 'freezing_frost';
  let h = 0;
  for (let i = 0; i < fallbackSeed.length; i++) h = (h * 31 + fallbackSeed.charCodeAt(i)) >>> 0;
  return ALL_SONATA_IDS[h % ALL_SONATA_IDS.length];
}

export function migrateEchoListSonatas(list: EchoInstance[]): EchoInstance[] {
  return list.map((e) => {
    const fixed = normalizeSonataId(e.sonata, e.uid || e.id);
    return fixed === e.sonata ? e : { ...e, sonata: fixed };
  });
}

export function computeSonataSetSummaries(equipped: EchoInstance[]): SonataBonusSummary[] {
  const counts: Record<SonataId, number> = {
    celestial_light: 0,
    sun_sinking_eclipse: 0,
    moonlit_clouds: 0,
    freezing_frost: 0,
  };
  for (const e of equipped) {
    const sid = normalizeSonataId(e.sonata, e.uid);
    counts[sid]++;
  }
  return ALL_SONATA_IDS.map((id) => ({
    id,
    name: SONATA_CATALOG[id].name,
    count: counts[id],
    twoPc: counts[id] >= 2,
    fivePc: counts[id] >= 5,
    color: SONATA_CATALOG[id].color,
  })).filter((s) => s.count > 0);
}

export function getActiveFivePieceSonata(equipped: EchoInstance[]): SonataId | null {
  const counts: Record<SonataId, number> = {
    celestial_light: 0,
    sun_sinking_eclipse: 0,
    moonlit_clouds: 0,
    freezing_frost: 0,
  };
  for (const e of equipped) {
    const sid = normalizeSonataId(e.sonata, e.uid);
    counts[sid]++;
    if (counts[sid] >= 5) return sid;
  }
  return null;
}

/**
 * Smart 5-piece equip helper: tries to fit 5 echoes of `targetSonata` within <= 12 COST!
 */
export function smartAutoEquipSonata(inventory: EchoInstance[], targetSonata: SonataId, maxCost = 12): EchoInstance[] {
  const matching = inventory
    .filter((e) => normalizeSonataId(e.sonata, e.uid) === targetSonata)
    .sort((a, b) => a.cost - b.cost || b.mainVal - a.mainVal);
  if (matching.length === 0) return [];
  // Pick lowest-cost first so 5 pieces easily fit inside 12 COST, then upgrade slots with higher-cost pieces if budget permits!
  const picked: EchoInstance[] = [];
  let used = 0;
  for (const e of matching) {
    if (picked.length >= 5) break;
    if (used + e.cost <= maxCost) {
      picked.push(e);
      used += e.cost;
    }
  }
  // Upgrade any picked slot with a higher-rarity/cost unused echo of same Sonata while staying <= maxCost
  const usedUids = new Set(picked.map((p) => p.uid));
  const leftovers = matching.filter((e) => !usedUids.has(e.uid)).sort((a, b) => b.cost - a.cost || b.mainVal - a.mainVal);
  for (const cand of leftovers) {
    for (let i = 0; i < picked.length; i++) {
      const cur = picked[i];
      if (cand.cost > cur.cost && used - cur.cost + cand.cost <= maxCost) {
        used = used - cur.cost + cand.cost;
        picked[i] = cand;
        break;
      }
    }
  }
  // Sort so highest-cost echo sits in Main Slot 0 (Q active skill)
  return picked.sort((a, b) => b.cost - a.cost || b.mainVal - a.mainVal);
}
