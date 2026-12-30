/**
 * Uniform spatial hash grid for fast O(1) broad-phase neighbor queries.
 * Comfortably supports 300+ active enemies & projectiles at 60fps.
 */
export interface SpatialItem {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export class SpatialHash<T extends SpatialItem> {
  private readonly cellSize: number;
  private readonly invCell: number;
  private readonly buckets = new Map<number, T[]>();
  private readonly usedKeys: number[] = [];

  constructor(cellSize = 96) {
    this.cellSize = cellSize;
    this.invCell = 1 / cellSize;
  }

  private key(cx: number, cy: number): number {
    // Pack signed 16-bit cell coords cleanly into one JS safe integer
    return ((cx + 32768) << 16) ^ (cy + 32768);
  }

  clear(): void {
    for (let i = 0; i < this.usedKeys.length; i++) {
      const bucket = this.buckets.get(this.usedKeys[i]);
      if (bucket) bucket.length = 0;
    }
    this.usedKeys.length = 0;
  }

  insert(item: T): void {
    const r = item.radius;
    const minX = Math.floor((item.x - r) * this.invCell);
    const maxX = Math.floor((item.x + r) * this.invCell);
    const minY = Math.floor((item.y - r) * this.invCell);
    const maxY = Math.floor((item.y + r) * this.invCell);

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const k = this.key(cx, cy);
        let bucket = this.buckets.get(k);
        if (!bucket) {
          bucket = [];
          this.buckets.set(k, bucket);
        }
        if (bucket.length === 0) {
          this.usedKeys.push(k);
        }
        bucket.push(item);
      }
    }
  }

  queryCircle(x: number, y: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const minX = Math.floor((x - radius) * this.invCell);
    const maxX = Math.floor((x + radius) * this.invCell);
    const minY = Math.floor((y - radius) * this.invCell);
    const maxY = Math.floor((y + radius) * this.invCell);
    const seen = this._seen;
    seen.clear();

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.buckets.get(this.key(cx, cy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (seen.has(item.id)) continue;
          const dx = item.x - x;
          const dy = item.y - y;
          const rad = radius + item.radius;
          if (dx * dx + dy * dy <= rad * rad) {
            seen.add(item.id);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  querySegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    padRadius: number,
    out: T[] = []
  ): T[] {
    out.length = 0;
    const minX = Math.floor((Math.min(x1, x2) - padRadius) * this.invCell);
    const maxX = Math.floor((Math.max(x1, x2) + padRadius) * this.invCell);
    const minY = Math.floor((Math.min(y1, y2) - padRadius) * this.invCell);
    const maxY = Math.floor((Math.max(y1, y2) + padRadius) * this.invCell);
    const abx = x2 - x1;
    const aby = y2 - y1;
    const abLenSq = abx * abx + aby * aby || 1;
    const seen = this._seen;
    seen.clear();

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.buckets.get(this.key(cx, cy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (seen.has(item.id)) continue;
          const t = Math.max(0, Math.min(1, ((item.x - x1) * abx + (item.y - y1) * aby) / abLenSq));
          const px = x1 + abx * t;
          const py = y1 + aby * t;
          const dx = item.x - px;
          const dy = item.y - py;
          const r = padRadius + item.radius;
          if (dx * dx + dy * dy <= r * r) {
            seen.add(item.id);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  private readonly _seen = new Set<number>();

  getCellSize(): number {
    return this.cellSize;
  }
}
