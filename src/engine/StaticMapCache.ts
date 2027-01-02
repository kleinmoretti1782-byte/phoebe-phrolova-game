import type { MapThemeDefinition, MapThemeId } from '../game/MapRegistry';

/**
 * Engine 2.0 Static Map Chunk Cache (`512×512` Offscreen Canvas Chunks + Viewport Frustum Culling).
 *
 * Pre-bakes rich meadow foliage, stone flagstones, charred cracks, velvet opera carpet tiles,
 * and arena floor emblems into `512×512` offscreen chunks. During rendering, only the 4~9 chunks
 * intersecting the active camera frustum issue `drawImage`, dramatically slashing Canvas draw calls.
 * Strictly ZERO `ctx.filter = 'blur'`!
 */

function chunkHash(seed: number, cx: number, cy: number, salt: number): number {
  let h = (seed ^ (cx * 374761393) ^ (cy * 668265263) ^ (salt * 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class StaticMapCache {
  private activeMapId: MapThemeId | null = null;
  private chunkSize = 512;
  private cols = 0;
  private rows = 0;
  private chunks: Array<HTMLCanvasElement | null> = [];
  private bakedCount = 0;
  public lastVisibleChunks = 0;

  /**
   * Prepare chunk grid for `theme` and pre-bake the central viewport neighborhood immediately
   * so the very first combat frame has zero chunk-bake hitch.
   */
  public prepareTheme(theme: MapThemeDefinition, centerX?: number, centerY?: number): void {
    if (this.activeMapId === theme.id && this.chunks.length > 0) return;
    this.activeMapId = theme.id;
    this.chunkSize = theme.chunkSize || 512;
    this.cols = Math.ceil(theme.worldWidth / this.chunkSize);
    this.rows = Math.ceil(theme.worldHeight / this.chunkSize);
    this.chunks = new Array<HTMLCanvasElement | null>(this.cols * this.rows).fill(null);
    this.bakedCount = 0;

    // Pre-bake 3×3 central chunks around spawn/camera immediately (< 6ms total)
    const cx0 = Math.floor((centerX ?? theme.worldWidth * 0.5) / this.chunkSize);
    const cy0 = Math.floor((centerY ?? theme.worldHeight * 0.5) / this.chunkSize);
    for (let cy = Math.max(0, cy0 - 1); cy <= Math.min(this.rows - 1, cy0 + 1); cy++) {
      for (let cx = Math.max(0, cx0 - 1); cx <= Math.min(this.cols - 1, cx0 + 1); cx++) {
        this.getOrBakeChunk(theme, cx, cy);
      }
    }
  }

  /**
   * Frustum-culled chunk blitter: only draws chunks overlapping the visible zoomed camera rect!
   */
  public renderVisibleChunks(
    ctx: CanvasRenderingContext2D,
    theme: MapThemeDefinition,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    zoom = 1
  ): number {
    if (this.activeMapId !== theme.id) {
      this.prepareTheme(theme, camX + viewW * 0.5, camY + viewH * 0.5);
    }

    const safeZoom = Math.max(0.5, zoom);
    const halfW = (viewW * 0.5) / safeZoom + 96;
    const halfH = (viewH * 0.5) / safeZoom + 96;
    const centerX = camX + viewW * 0.5;
    const centerY = camY + viewH * 0.5;

    const minCx = Math.max(0, Math.floor((centerX - halfW) / this.chunkSize));
    const maxCx = Math.min(this.cols - 1, Math.floor((centerX + halfW) / this.chunkSize));
    const minCy = Math.max(0, Math.floor((centerY - halfH) / this.chunkSize));
    const maxCy = Math.min(this.rows - 1, Math.floor((centerY + halfH) / this.chunkSize));

    let drawn = 0;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const wy = cy * this.chunkSize;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = this.getOrBakeChunk(theme, cx, cy);
        ctx.drawImage(chunk, cx * this.chunkSize, wy);
        drawn++;
      }
    }
    this.lastVisibleChunks = drawn;
    return drawn;
  }

  public getBakedChunkCount(): number {
    return this.bakedCount;
  }

  public clear(): void {
    this.activeMapId = null;
    this.chunks = [];
    this.bakedCount = 0;
    this.lastVisibleChunks = 0;
  }

  private getOrBakeChunk(theme: MapThemeDefinition, cx: number, cy: number): HTMLCanvasElement {
    const idx = cy * this.cols + cx;
    const existing = this.chunks[idx];
    if (existing) return existing;

    const size = this.chunkSize;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext('2d')!;

    if (theme.painterStyle === 'meadow') {
      this.paintMeadowChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    } else if (theme.painterStyle === 'wasteland') {
      this.paintWastelandChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    } else if (theme.painterStyle === 'carnival') {
      this.paintCarnivalChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    } else if (theme.painterStyle === 'snow_temple') {
      this.paintSnowTempleChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    } else if (theme.painterStyle === 'tethys_starfield') {
      this.paintTethysChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    } else {
      this.paintOperaChunk(g, size, cx, cy, theme.worldWidth, theme.worldHeight);
    }

    this.chunks[idx] = canvas;
    this.bakedCount++;
    return canvas;
  }

  private paintMeadowChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#a6d482';
    g.fillRect(0, 0, size, size);

    // Soft dappled meadow patches (deterministic per chunk, seamless across edges)
    for (let i = 0; i < 28; i++) {
      const px = chunkHash(101, cx, cy, i * 3) * size;
      const py = chunkHash(101, cx, cy, i * 3 + 1) * size;
      const pr = 26 + chunkHash(101, cx, cy, i * 3 + 2) * 44;
      g.fillStyle = i % 3 === 0 ? 'rgba(204,238,156,0.42)' : 'rgba(134,189,104,0.32)';
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle cobblestone garden paths near arena axes
    const worldX0 = cx * size;
    const worldY0 = cy * size;
    const midX = worldW * 0.5;
    const midY = worldH * 0.5;
    for (let i = 0; i < 18; i++) {
      const sx = chunkHash(211, cx, cy, i * 2) * size;
      const sy = chunkHash(211, cx, cy, i * 2 + 1) * size;
      const wx = worldX0 + sx;
      const wy = worldY0 + sy;
      if (Math.abs(wx - midX) < 110 || Math.abs(wy - midY) < 110) {
        g.fillStyle = 'rgba(236, 224, 196, 0.45)';
        g.beginPath();
        g.ellipse(sx, sy, 14, 9, chunkHash(211, cx, cy, i + 99) * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Tiny clover tufts & pastel picnic wildflowers
    for (let i = 0; i < 36; i++) {
      const fx = chunkHash(307, cx, cy, i * 4) * size;
      const fy = chunkHash(307, cx, cy, i * 4 + 1) * size;
      if (i % 2 === 0) {
        g.strokeStyle = 'rgba(84, 140, 62, 0.46)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(fx - 4, fy - 7);
        g.moveTo(fx, fy);
        g.lineTo(fx + 4, fy - 6);
        g.stroke();
      } else {
        g.fillStyle = i % 6 === 1 ? '#fff5c8' : i % 6 === 3 ? '#ffd7e2' : '#dbeafe';
        g.beginPath();
        g.arc(fx, fy, 3.2, 0, Math.PI * 2);
        g.fill();
      }
    }

    this.paintCenterMedallion(g, worldX0, worldY0, midX, midY, 'rgba(254, 240, 138, 0.35)', 'rgba(255,255,255,0.22)');
  }

  private paintWastelandChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#6b4739';
    g.fillRect(0, 0, size, size);

    // Baked terracotta/basalt staggered tiles
    for (let y = 0; y < size; y += 32) {
      const off = ((y / 32) & 1) === 0 ? 0 : 32;
      for (let x = -32; x < size + 32; x += 64) {
        const shade = ((x + y + cx * 64 + cy * 32) & 128) === 0 ? '#795242' : '#603e31';
        g.fillStyle = shade;
        g.beginPath();
        g.roundRect(x + off + 2, y + 2, 60, 28, 5);
        g.fill();
      }
    }

    // Glowing magma fissure veins baked directly into chunk
    g.strokeStyle = 'rgba(251, 146, 60, 0.28)';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const x1 = chunkHash(409, cx, cy, i * 4) * size;
      const y1 = chunkHash(409, cx, cy, i * 4 + 1) * size;
      const x2 = x1 + (chunkHash(409, cx, cy, i * 4 + 2) - 0.5) * 190;
      const y2 = y1 + (chunkHash(409, cx, cy, i * 4 + 3) - 0.5) * 190;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo((x1 + x2) * 0.5 + 18, (y1 + y2) * 0.5 - 12);
      g.lineTo(x2, y2);
      g.stroke();
    }

    // Charred scorch spots
    for (let i = 0; i < 10; i++) {
      const sx = chunkHash(503, cx, cy, i * 3) * size;
      const sy = chunkHash(503, cx, cy, i * 3 + 1) * size;
      const sr = 18 + chunkHash(503, cx, cy, i * 3 + 2) * 34;
      g.fillStyle = 'rgba(32, 16, 12, 0.28)';
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    }

    this.paintCenterMedallion(g, cx * size, cy * size, worldW * 0.5, worldH * 0.5, 'rgba(251, 146, 60, 0.32)', 'rgba(254, 215, 170, 0.18)');
  }

  private paintOperaChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#27162a';
    g.fillRect(0, 0, size, size);

    // Gilded Gothic diamond parquet
    g.strokeStyle = 'rgba(218, 165, 86, 0.14)';
    g.lineWidth = 2;
    for (let y = 0; y < size; y += 128) {
      for (let x = 0; x < size; x += 128) {
        g.beginPath();
        g.moveTo(x, y + 64);
        g.lineTo(x + 64, y);
        g.lineTo(x + 128, y + 64);
        g.lineTo(x + 64, y + 128);
        g.closePath();
        g.stroke();

        // Subtle crimson velvet center accent
        g.fillStyle = 'rgba(159, 18, 57, 0.10)';
        g.beginPath();
        g.arc(x + 64, y + 64, 14, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Subtle fallen spider-lily motifs baked into floor
    for (let i = 0; i < 8; i++) {
      const px = chunkHash(613, cx, cy, i * 3) * size;
      const py = chunkHash(613, cx, cy, i * 3 + 1) * size;
      g.fillStyle = i % 2 === 0 ? 'rgba(251, 113, 133, 0.16)' : 'rgba(253, 224, 71, 0.12)';
      g.beginPath();
      g.ellipse(px, py, 7, 3, chunkHash(613, cx, cy, i * 3 + 2) * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    this.paintCenterMedallion(g, cx * size, cy * size, worldW * 0.5, worldH * 0.5, 'rgba(251, 113, 133, 0.34)', 'rgba(253, 224, 71, 0.24)');
  }

  /** Map 1 (v3.3 M2): Rinascita Floating Carnival City — warm golden travertine plaza + Venetian tiles. */
  private paintCarnivalChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#dec087';
    g.fillRect(0, 0, size, size);

    // Warm golden travertine flagstones with subtle gilded grout
    for (let y = 0; y < size; y += 64) {
      const off = ((y / 64) & 1) === 0 ? 0 : 32;
      for (let x = -32; x < size + 32; x += 64) {
        const alt = ((x + y + cx * 64) & 64) === 0;
        g.fillStyle = alt ? '#e8ce99' : '#d5b274';
        g.beginPath();
        g.roundRect(x + off + 2, y + 2, 60, 60, 6);
        g.fill();
        g.strokeStyle = 'rgba(180, 120, 42, 0.25)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }

    // Venetian carnival diamond accents & festive ribbon inlays
    g.fillStyle = 'rgba(225, 29, 72, 0.14)';
    for (let y = 64; y < size; y += 128) {
      for (let x = 64; x < size; x += 128) {
        g.beginPath();
        g.moveTo(x, y - 18);
        g.lineTo(x + 18, y);
        g.lineTo(x, y + 18);
        g.lineTo(x - 18, y);
        g.closePath();
        g.fill();
      }
    }

    // Scattered festival confetti specks baked on plaza floor
    const cols = ['#fb7185', '#fde047', '#38bdf8', '#c084fc'];
    for (let i = 0; i < 24; i++) {
      const px = chunkHash(701, cx, cy, i * 3) * size;
      const py = chunkHash(701, cx, cy, i * 3 + 1) * size;
      g.fillStyle = cols[i % cols.length];
      g.save();
      g.translate(px, py);
      g.rotate(chunkHash(701, cx, cy, i * 3 + 2) * Math.PI);
      g.globalAlpha = 0.48;
      g.fillRect(-5, -2, 10, 4);
      g.restore();
    }

    this.paintCenterMedallion(g, cx * size, cy * size, worldW * 0.5, worldH * 0.5, 'rgba(245, 158, 11, 0.5)', 'rgba(244, 63, 94, 0.32)');
  }

  /** Map 2 (v3.3 M2): Mt. Firmament Snowfall Ancient Temple — frosted slate flagstones + soft snow drifts. */
  private paintSnowTempleChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#d3e0ec';
    g.fillRect(0, 0, size, size);

    // Ancient weathered slate courtyard slabs peeking under snow
    for (let y = 0; y < size; y += 64) {
      for (let x = 0; x < size; x += 64) {
        const h = chunkHash(809, cx, cy, x * 7 + y);
        g.fillStyle = h > 0.55 ? '#c2d3e3' : h > 0.25 ? '#dce7f2' : '#eef4fa';
        g.beginPath();
        g.roundRect(x + 3, y + 3, 58, 58, 8);
        g.fill();
        g.strokeStyle = 'rgba(100, 124, 148, 0.22)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }

    // Soft sculpted snow drifts across tiles
    for (let i = 0; i < 16; i++) {
      const sx = chunkHash(823, cx, cy, i * 3) * size;
      const sy = chunkHash(823, cx, cy, i * 3 + 1) * size;
      const sr = 34 + chunkHash(823, cx, cy, i * 3 + 2) * 58;
      g.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.52)' : 'rgba(219, 234, 254, 0.42)';
      g.beginPath();
      g.ellipse(sx, sy, sr, sr * 0.62, chunkHash(823, cx, cy, i + 40) * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle crimson ancient shrine lacquer border line along cardinal axes
    const wx0 = cx * size;
    const wy0 = cy * size;
    const midX = worldW * 0.5;
    const midY = worldH * 0.5;
    if (Math.abs(wx0 + size * 0.5 - midX) < size) {
      g.fillStyle = 'rgba(159, 18, 57, 0.14)';
      g.fillRect(midX - wx0 - 44, 0, 88, size);
    }
    if (Math.abs(wy0 + size * 0.5 - midY) < size) {
      g.fillStyle = 'rgba(159, 18, 57, 0.14)';
      g.fillRect(0, midY - wy0 - 44, size, 88);
    }

    this.paintCenterMedallion(g, wx0, wy0, midX, midY, 'rgba(56, 189, 248, 0.45)', 'rgba(159, 18, 57, 0.25)');
  }

  /** Map 3 (v3.3 M2): Black Shores · Tethys Star Sea — mirrored cosmic floor + glowing data lattices. */
  private paintTethysChunk(
    g: CanvasRenderingContext2D,
    size: number,
    cx: number,
    cy: number,
    worldW: number,
    worldH: number
  ): void {
    g.fillStyle = '#0a1026';
    g.fillRect(0, 0, size, size);

    // Subtle nebula glow pockets
    for (let i = 0; i < 6; i++) {
      const nx = chunkHash(911, cx, cy, i * 3) * size;
      const ny = chunkHash(911, cx, cy, i * 3 + 1) * size;
      const nr = 75 + chunkHash(911, cx, cy, i * 3 + 2) * 90;
      g.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.08)' : 'rgba(129, 140, 248, 0.09)';
      g.beginPath();
      g.arc(nx, ny, nr, 0, Math.PI * 2);
      g.fill();
    }

    // Mirrored Tethys holographic grid lines
    g.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    g.lineWidth = 1.2;
    for (let k = 0; k <= size; k += 128) {
      g.beginPath(); g.moveTo(k, 0); g.lineTo(k, size); g.stroke();
      g.beginPath(); g.moveTo(0, k); g.lineTo(size, k); g.stroke();
    }

    // Shimmering starfield nodes + constellation filaments
    const stars: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 34; i++) {
      const sx = chunkHash(947, cx, cy, i * 3) * size;
      const sy = chunkHash(947, cx, cy, i * 3 + 1) * size;
      const sr = 1.1 + chunkHash(947, cx, cy, i * 3 + 2) * 2.2;
      g.fillStyle = i % 5 === 0 ? '#fde047' : i % 3 === 0 ? '#7dd3fc' : '#e0e7ff';
      g.globalAlpha = 0.72;
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
      if (i < 6) stars.push({ x: sx, y: sy });
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(129, 140, 248, 0.22)';
    g.lineWidth = 1;
    for (let i = 0; i + 1 < stars.length; i++) {
      g.beginPath();
      g.moveTo(stars[i].x, stars[i].y);
      g.lineTo(stars[i + 1].x, stars[i + 1].y);
      g.stroke();
    }

    this.paintCenterMedallion(g, cx * size, cy * size, worldW * 0.5, worldH * 0.5, 'rgba(56, 189, 248, 0.48)', 'rgba(167, 139, 250, 0.32)');
  }

  private paintCenterMedallion(
    g: CanvasRenderingContext2D,
    worldX0: number,
    worldY0: number,
    midX: number,
    midY: number,
    strokeOuter: string,
    strokeInner: string
  ): void {
    const lx = midX - worldX0;
    const ly = midY - worldY0;
    if (lx < -320 || lx > this.chunkSize + 320 || ly < -320 || ly > this.chunkSize + 320) return;

    g.save();
    g.strokeStyle = strokeOuter;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(lx, ly, 240, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = strokeInner;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(lx, ly, 165, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
}
