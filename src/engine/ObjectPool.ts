/**
 * Zero-GC Generic Object Pool + In-Place Swap-and-Pop Utilities (Engine 2.0).
 * Eliminates transient allocation spikes and GC micro-stutters across particles,
 * floating damage numbers, projectiles, ground decals, ribbon trails, and hit sparks.
 */

export interface PoolSnapshot {
  name: string;
  active: number;
  capacity: number;
  acquired: number;
  reused: number;
  created: number;
}

export interface AggregatePoolStats {
  totalActive: number;
  totalCapacity: number;
  totalAcquired: number;
  totalReused: number;
  reuseRatePct: number;
}

/** O(1) in-place removal without preserving order (zero array allocation). */
export function swapAndPop<T>(arr: T[], index: number): void {
  const last = arr.length - 1;
  if (index < 0 || index > last) return;
  if (index !== last) {
    arr[index] = arr[last];
  }
  arr.length = last;
}

/** In-place two-pointer compaction (zero temporary array allocation, preserves order). */
export function compactInPlace<T>(arr: T[], keep: (item: T) => boolean): void {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    const item = arr[read];
    if (keep(item)) {
      if (write !== read) arr[write] = item;
      write++;
    }
  }
  arr.length = write;
}

/**
 * Generic pre-allocated ObjectPool<T> supporting:
 * - Zero-allocation acquire() from pre-warmed free stack
 * - O(1) Swap-and-Pop releaseAt(activeIndex)
 * - Optional cap enforcement (recycles oldest slot cleanly when saturated)
 * - Live reuse telemetry for Engine Performance Monitor
 */
export class ObjectPool<T> {
  public readonly active: T[] = [];
  private readonly free: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn?: (item: T) => void;
  private readonly name: string;

  private maxActiveCap: number;
  private acquiredCount = 0;
  private reusedCount = 0;
  private createdCount = 0;

  constructor(
    name: string,
    initialCapacity: number,
    factory: () => T,
    resetFn?: (item: T) => void,
    maxActiveCap?: number
  ) {
    this.name = name;
    this.factory = factory;
    this.resetFn = resetFn;
    this.maxActiveCap = maxActiveCap ?? initialCapacity;
    for (let i = 0; i < initialCapacity; i++) {
      this.free.push(this.factory());
      this.createdCount++;
    }
  }

  public setMaxCap(cap: number): void {
    this.maxActiveCap = Math.max(4, cap);
    while (this.active.length > this.maxActiveCap) {
      this.releaseAt(this.active.length - 1);
    }
  }

  public getMaxCap(): number {
    return this.maxActiveCap;
  }

  /** Acquire a pooled instance without heap allocation when free slots exist. */
  public acquire(): T {
    this.acquiredCount++;
    let item: T;
    if (this.active.length >= this.maxActiveCap && this.active.length > 0) {
      // Recycle slot 0 via swap-and-pop style overwrite to keep hard cap bounded
      item = this.active[0];
      if (this.active.length > 1) {
        this.active[0] = this.active[this.active.length - 1];
        this.active[this.active.length - 1] = item;
      }
      this.reusedCount++;
      this.resetFn?.(item);
      return item;
    }

    if (this.free.length > 0) {
      item = this.free.pop()!;
      this.reusedCount++;
    } else {
      item = this.factory();
      this.createdCount++;
    }
    this.resetFn?.(item);
    this.active.push(item);
    return item;
  }

  /** Release the active item at `index` in O(1) via Swap-and-Pop. */
  public releaseAt(index: number): void {
    const last = this.active.length - 1;
    if (index < 0 || index > last) return;
    const item = this.active[index];
    if (index !== last) {
      this.active[index] = this.active[last];
    }
    this.active.length = last;
    this.resetFn?.(item);
    this.free.push(item);
  }

  /** Release a specific item reference if currently active. */
  public releaseItem(item: T): void {
    const idx = this.active.indexOf(item);
    if (idx >= 0) this.releaseAt(idx);
  }

  /** Recycle all active objects back to the free stack (zero allocation). */
  public releaseAll(): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i];
      this.resetFn?.(item);
      this.free.push(item);
    }
    this.active.length = 0;
  }

  public getSnapshot(): PoolSnapshot {
    return {
      name: this.name,
      active: this.active.length,
      capacity: this.active.length + this.free.length,
      acquired: this.acquiredCount,
      reused: this.reusedCount,
      created: this.createdCount,
    };
  }
}

export function aggregatePoolStats(pools: Array<PoolSnapshot>): AggregatePoolStats {
  let totalActive = 0;
  let totalCapacity = 0;
  let totalAcquired = 0;
  let totalReused = 0;
  for (let i = 0; i < pools.length; i++) {
    const p = pools[i];
    totalActive += p.active;
    totalCapacity += p.capacity;
    totalAcquired += p.acquired;
    totalReused += p.reused;
  }
  const reuseRatePct = totalAcquired > 0 ? Math.min(100, Math.round((totalReused / totalAcquired) * 1000) / 10) : 100;
  return { totalActive, totalCapacity, totalAcquired, totalReused, reuseRatePct };
}
