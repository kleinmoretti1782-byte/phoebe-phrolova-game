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
  { rank: 'D', threshold: 0, label: '散步拉古那', critBonus: 0, speedBonus: 0, color: '#94a3b8', decayPerSec: 8 },
  { rank: 'C', threshold: 80, label: '共鸣初醒', critBonus: 0.05, speedBonus: 0.03, color: '#60a5fa', decayPerSec: 12 },
  { rank: 'B', threshold: 175, label: '流转顺畅', critBonus: 0.1, speedBonus: 0.06, color: '#34d399', decayPerSec: 16 },
  { rank: 'A', threshold: 280, label: '舞台焦点', critBonus: 0.15, speedBonus: 0.09, color: '#f59e0b', decayPerSec: 22 },
  { rank: 'S', threshold: 400, label: '逆势大师', critBonus: 0.22, speedBonus: 0.13, color: '#f43f5e', decayPerSec: 28 },
  { rank: 'SSS', threshold: 520, label: '全息无伤传说!', critBonus: 0.34, speedBonus: 0.2, color: '#facc15', decayPerSec: 36 },
];

const RANK_ORDER: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SSS'];

export function compareStyleRank(a: StyleRank, b: StyleRank): number {
  return RANK_ORDER.indexOf(a) - RANK_ORDER.indexOf(b);
}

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

  addAction(kind: StyleActionKind, basePoints: number): { gained: number; fresh: boolean } {
    const repeats = this.recentActions.filter((a) => a === kind).length;
    const fresh = repeats === 0 && this.recentActions.length > 0;
    const mult = fresh ? 1.55 : repeats === 0 ? 1.0 : repeats === 1 ? 0.78 : 0.4;
    const gained = Math.round(basePoints * mult);
    this.score = Math.min(640, this.score + gained);
    this.decayGrace = 1.6;
    this.lastFresh = fresh;
    this.recentActions.push(kind);
    if (this.recentActions.length > 4) this.recentActions.shift();
    this.recomputeRank();
    return { gained, fresh };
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
    this.score = Math.max(0, this.score - this.getTier().decayPerSec * dt);
    this.recomputeRank();
  }

  private recomputeRank(): void {
    let cur: StyleRank = 'D';
    for (const t of STYLE_TIERS) if (this.score >= t.threshold) cur = t.rank;
    this.rank = cur;
    if (compareStyleRank(cur, this.bestRank) > 0) this.bestRank = cur;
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
