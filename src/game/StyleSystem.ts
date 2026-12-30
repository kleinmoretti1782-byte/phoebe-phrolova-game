import type { StyleActionKind, StyleRank } from './types';

export interface StyleTier {
  rank: StyleRank;
  threshold: number;
  label: string;
  critBonus: number;
  speedBonus: number;
  color: string;
  decayPerSec: number;
}

export const STYLE_TIERS: StyleTier[] = [
  { rank: 'D', threshold: 0, label: '散步野餐', critBonus: 0, speedBonus: 0, color: '#94a3b8', decayPerSec: 8 },
  { rank: 'C', threshold: 80, label: '初试啼声', critBonus: 0.04, speedBonus: 0.02, color: '#60a5fa', decayPerSec: 12 },
  { rank: 'B', threshold: 175, label: '渐入佳境', critBonus: 0.08, speedBonus: 0.05, color: '#34d399', decayPerSec: 16 },
  { rank: 'A', threshold: 280, label: '全场焦点', critBonus: 0.14, speedBonus: 0.08, color: '#f59e0b', decayPerSec: 22 },
  { rank: 'S', threshold: 400, label: '协奏之星', critBonus: 0.22, speedBonus: 0.13, color: '#f43f5e', decayPerSec: 28 },
  { rank: 'SSS', threshold: 520, label: '没头脑×不高兴传说!', critBonus: 0.34, speedBonus: 0.2, color: '#facc15', decayPerSec: 36 },
];

const RANK_ORDER: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SSS'];

export function compareStyleRank(a: StyleRank, b: StyleRank): number {
  return RANK_ORDER.indexOf(a) - RANK_ORDER.indexOf(b);
}

/**
 * DMC-inspired dynamic Style Rank evaluator.
 * Rewards alternating Lasso Closure, Slingshot Launch, Beat Parry, Execute,
 * and Perfect Dodge; penalizes spamming one source or getting hit (-2 ranks!).
 */
export class StyleSystem {
  public score = 0;
  public rank: StyleRank = 'D';
  public bestRank: StyleRank = 'D';
  public lastFresh = false;
  private recentActions: StyleActionKind[] = [];
  private decayGrace = 0;

  reset(): void {
    this.score = 0;
    this.rank = 'D';
    this.bestRank = 'D';
    this.lastFresh = false;
    this.recentActions = [];
    this.decayGrace = 0;
  }

  addAction(kind: StyleActionKind, basePoints: number): { gained: number; fresh: boolean; rankUp: boolean } {
    // Count how many times `kind` appeared in the last 4 actions
    const repeats = this.recentActions.filter((a) => a === kind).length;
    let mult = 1.0;
    let fresh = false;

    if (kind === 'weapon') {
      // Passive/auto weapons barely tick style so players actively perform combos!
      mult = repeats >= 2 ? 0.12 : 0.32;
    } else if (repeats === 0 && this.recentActions.length > 0) {
      mult = 1.55;
      fresh = true;
    } else if (repeats === 1) {
      mult = 0.85;
    } else if (repeats === 2) {
      mult = 0.45;
    } else {
      mult = 0.22;
    }

    const prevIdx = RANK_ORDER.indexOf(this.rank);
    const gained = Math.round(basePoints * mult);
    this.score = Math.min(640, this.score + gained);
    this.decayGrace = kind === 'weapon' ? Math.max(this.decayGrace, 0.35) : 1.4;
    this.lastFresh = fresh;

    if (kind !== 'weapon' || this.recentActions[this.recentActions.length - 1] !== 'weapon') {
      this.recentActions.push(kind);
      if (this.recentActions.length > 4) this.recentActions.shift();
    }

    this.recomputeRank();
    const newIdx = RANK_ORDER.indexOf(this.rank);
    return { gained, fresh, rankUp: newIdx > prevIdx };
  }

  penalizeHit(): { prevRank: StyleRank; newRank: StyleRank } {
    const prevRank = this.rank;
    const idx = Math.max(0, RANK_ORDER.indexOf(this.rank) - 2);
    this.rank = RANK_ORDER[idx];
    this.score = STYLE_TIERS[idx].threshold;
    this.recentActions = [];
    this.lastFresh = false;
    this.decayGrace = 0;
    return { prevRank, newRank: this.rank };
  }

  update(dt: number): void {
    if (this.decayGrace > 0) {
      this.decayGrace -= dt;
      return;
    }
    const tier = this.getTier();
    this.score = Math.max(0, this.score - tier.decayPerSec * dt);
    this.recomputeRank();
  }

  private recomputeRank(): void {
    let cur: StyleRank = 'D';
    for (const tier of STYLE_TIERS) {
      if (this.score >= tier.threshold) cur = tier.rank;
    }
    this.rank = cur;
    if (compareStyleRank(cur, this.bestRank) > 0) {
      this.bestRank = cur;
    }
  }

  getTier(): StyleTier {
    return STYLE_TIERS.find((t) => t.rank === this.rank) ?? STYLE_TIERS[0];
  }

  getProgressRatio(): number {
    const idx = RANK_ORDER.indexOf(this.rank);
    if (idx === RANK_ORDER.length - 1) return Math.min(1, (this.score - 520) / 120);
    const lo = STYLE_TIERS[idx].threshold;
    const hi = STYLE_TIERS[idx + 1].threshold;
    return Math.max(0, Math.min(1, (this.score - lo) / (hi - lo)));
  }
}
