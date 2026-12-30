import type { Vec2 } from './types';
import type { LassoTrailPoint } from './Entities';

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

export function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const cdx = d.x - c.x;
  const cdy = d.y - c.y;
  const denom = cross(abx, aby, cdx, cdy);
  if (Math.abs(denom) < 1e-6) return false;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const t = cross(acx, acy, cdx, cdy) / denom;
  const u = cross(acx, acy, abx, aby) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export function pointInPolygon(px: number, py: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonAreaAndCentroid(poly: Vec2[]): { area: number; cx: number; cy: number } {
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const f = a.x * b.y - b.x * a.y;
    area2 += f;
    cx += (a.x + b.x) * f;
    cy += (a.y + b.y) * f;
  }
  const area = Math.abs(area2) * 0.5;
  if (area < 1) {
    let sx = 0;
    let sy = 0;
    for (const p of poly) {
      sx += p.x;
      sy += p.y;
    }
    return { area: 0, cx: sx / Math.max(1, poly.length), cy: sy / Math.max(1, poly.length) };
  }
  return { area, cx: cx / (3 * area2), cy: cy / (3 * area2) };
}

/**
 * Pure geometry detector for Phoebe's v2.0 Lasso Closure ("画圈绞杀").
 * Maintains a 2.5s ribbon trail and detects self-intersecting closed loops
 * with meaningful enclosed area so tiny idle wiggles never misfire.
 */
export function detectLassoClosure(trail: LassoTrailPoint[], minArea = 5200): {
  polygon: Vec2[];
  cx: number;
  cy: number;
  area: number;
} | null {
  const n = trail.length;
  if (n < 9) return null;
  const pNewA = trail[n - 2];
  const pNewB = trail[n - 1];

  // Skip the most recent 6 segments so adjacent corners don't falsely intersect
  for (let i = n - 9; i >= 0; i--) {
    const pOldA = trail[i];
    const pOldB = trail[i + 1];
    if (segmentsIntersect(pOldA, pOldB, pNewA, pNewB)) {
      const poly: Vec2[] = [];
      for (let k = i + 1; k < n; k++) {
        poly.push({ x: trail[k].x, y: trail[k].y });
      }
      if (poly.length < 5) continue;
      const info = polygonAreaAndCentroid(poly);
      if (info.area >= minArea) {
        return { polygon: poly, cx: info.cx, cy: info.cy, area: info.area };
      }
    }
  }
  return null;
}

/**
 * Circle vs Axis-Aligned Rectangle collision resolution for physical arena fences.
 */
export function resolveCircleRect(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { hit: boolean; pushX: number; pushY: number } {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const closestX = Math.max(rx - halfW, Math.min(cx, rx + halfW));
  const closestY = Math.max(ry - halfH, Math.min(cy, ry + halfH));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= cr * cr) return { hit: false, pushX: 0, pushY: 0 };

  const dist = Math.sqrt(distSq);
  if (dist > 0.001) {
    const overlap = cr - dist;
    return { hit: true, pushX: (dx / dist) * overlap, pushY: (dy / dist) * overlap };
  }
  // Inside rect center fallback: push along shallowest axis
  const penX = halfW + cr - Math.abs(cx - rx);
  const penY = halfH + cr - Math.abs(cy - ry);
  if (penX < penY) {
    return { hit: true, pushX: cx < rx ? -penX : penX, pushY: 0 };
  }
  return { hit: true, pushX: 0, pushY: cy < ry ? -penY : penY };
}

export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const hw = rw * 0.5;
  const hh = rh * 0.5;
  const tl = { x: rx - hw, y: ry - hh };
  const tr = { x: rx + hw, y: ry - hh };
  const br = { x: rx + hw, y: ry + hh };
  const bl = { x: rx - hw, y: ry + hh };
  if (x1 >= tl.x && x1 <= tr.x && y1 >= tl.y && y1 <= bl.y) return true;
  if (x2 >= tl.x && x2 <= tr.x && y2 >= tl.y && y2 <= bl.y) return true;
  const a = { x: x1, y: y1 };
  const b = { x: x2, y: y2 };
  return (
    segmentsIntersect(a, b, tl, tr) ||
    segmentsIntersect(a, b, tr, br) ||
    segmentsIntersect(a, b, br, bl) ||
    segmentsIntersect(a, b, bl, tl)
  );
}
