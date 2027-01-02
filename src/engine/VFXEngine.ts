import type { CharacterId, EchoId, EmoteIndex, PhoebeStance, SkinId } from '../game/types';
import type { ActionSpriteManager } from './ActionSpriteManager';
import type { LoadedAssets } from './AssetLoader';
import { ObjectPool, swapAndPop, type PoolSnapshot } from './ObjectPool';

export type GlowColorKey = 'gold' | 'crimson' | 'cyan' | 'purple' | 'white' | 'orange';

export interface RibbonNode {
  x: number;
  y: number;
  width: number;
}

export interface RibbonTrail {
  nodes: RibbonNode[];
  nodeCount: number;
  coreColor: string;
  edgeColor: string;
  life: number;
  maxLife: number;
}

export interface SpiderLilyBurst {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  petals: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  colorInner: string;
  colorOuter: string;
}

export interface LightPillar {
  x: number;
  y: number;
  width: number;
  height: number;
  colorKey: GlowColorKey;
  color: string;
  life: number;
  maxLife: number;
  delay: number;
}

export interface ScreenCrack {
  cx: number;
  cy: number;
  rays: Array<{ angle: number; pts: Array<{ r: number; jitter: number }> }>;
  color: string;
  life: number;
  maxLife: number;
}

export interface SpiralNote {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  angleOffset: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RefractionBeam {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface RiftSlash {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface EchoProjection {
  echoId: EchoId;
  x: number;
  y: number;
  accent: string;
  life: number;
  maxLife: number;
}

export interface StainedDome {
  x: number;
  y: number;
  radius: number;
  rot: number;
  life: number;
  maxLife: number;
}

export interface CutInState {
  char: CharacterId;
  title: string;
  subtitle: string;
  emote: EmoteIndex;
  skinId?: SkinId;
  life: number;
  maxLife: number;
}

export interface BlackHoleCollapse {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export type GroundDecalKind = 'glass_crack' | 'burnt_staff' | 'lily_petals' | 'boss_crater';

export interface GroundDecal {
  kind: GroundDecalKind;
  x: number;
  y: number;
  radius: number;
  rot: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Footprint {
  x: number;
  y: number;
  angle: number;
  radius: number;
  isStarfield: boolean;
  life: number;
  maxLife: number;
}

export interface FallingSword {
  x: number;
  y: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
  delay: number;
}

export interface RequiemCrossState {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface DualCutInState {
  phoebeSkinId: SkinId;
  phrolovaSkinId: SkinId;
  isCoopOverload: boolean;
  life: number;
  maxLife: number;
}

/**
 * VFX 2.0 Engine (Pre-baked Cache Edition):
 * Pre-renders Phoebe's Gothic stained-glass rose circles, Phrolova's glowing musical
 * stave circles, and radial Glow Sprites at startup. During gameplay/Liberation R,
 * circles only invoke drawImage + rotate + scale (ZERO per-frame path rebuilds or shadowBlur!).
 */
export class VFXEngine {
  private readonly ribbonPool: ObjectPool<RibbonTrail>;
  private readonly lilyPool: ObjectPool<SpiderLilyBurst>;
  private readonly pillarPool: ObjectPool<LightPillar>;
  private readonly featherPool: ObjectPool<FeatherParticle>;
  private readonly riftPool: ObjectPool<RiftSlash>;
  private readonly decalPool: ObjectPool<GroundDecal>;
  private readonly beamPool: ObjectPool<RefractionBeam>;
  private readonly swordPool: ObjectPool<FallingSword>;
  private readonly spiralNotePool: ObjectPool<SpiralNote>;
  private readonly echoProjPool: ObjectPool<EchoProjection>;
  private readonly footprintPool: ObjectPool<Footprint>;

  // Pre-allocated flat polygon ribbon scratch arrays (zero per-frame allocations!)
  private readonly polyLx = new Float32Array(12);
  private readonly polyLy = new Float32Array(12);
  private readonly polyRx = new Float32Array(12);
  private readonly polyRy = new Float32Array(12);

  // VFX 4.0 Dynamic Combat Lighting & Ultimate Background Dimming (45% brightness = 0.55 dim)
  public domainDimAlpha = 0;
  private domainDimTimer = 0;
  private domainDimTarget = 0.55;
  public domainTintRgb = '18, 22, 54';

  public cracks: ScreenCrack[] = [];
  public stainedDome: StainedDome | null = null;
  public cutIn: CutInState | null = null;
  public dualCutIn: DualCutInState | null = null;
  public blackHole: BlackHoleCollapse | null = null;
  public requiemCross: RequiemCrossState | null = null;
  public curtainOpen = 0;

  public get ribbons(): RibbonTrail[] { return this.ribbonPool.active; }
  public get lilies(): SpiderLilyBurst[] { return this.lilyPool.active; }
  public get pillars(): LightPillar[] { return this.pillarPool.active; }
  public get feathers(): FeatherParticle[] { return this.featherPool.active; }
  public get riftSlashes(): RiftSlash[] { return this.riftPool.active; }
  public get decals(): GroundDecal[] { return this.decalPool.active; }
  public get refractionBeams(): RefractionBeam[] { return this.beamPool.active; }
  public get swords(): FallingSword[] { return this.swordPool.active; }
  public get spiralNotes(): SpiralNote[] { return this.spiralNotePool.active; }
  public get echoProjections(): EchoProjection[] { return this.echoProjPool.active; }
  public get footprints(): Footprint[] { return this.footprintPool.active; }

  public setMobilePerf(isMobile: boolean): void {
    // 55% VFX pool caps on mobile (Ground Decals, Ribbons, Feathers, Pillars, Footprints)
    this.decalPool.setMaxCap(isMobile ? 15 : 28);
    this.ribbonPool.setMaxCap(isMobile ? 20 : 36);
    this.featherPool.setMaxCap(isMobile ? 40 : 72);
    this.pillarPool.setMaxCap(isMobile ? 14 : 24);
    this.lilyPool.setMaxCap(isMobile ? 12 : 20);
    this.footprintPool.setMaxCap(isMobile ? 48 : 96);
  }

  public getPoolSnapshots(): PoolSnapshot[] {
    return [
      this.ribbonPool.getSnapshot(),
      this.lilyPool.getSnapshot(),
      this.pillarPool.getSnapshot(),
      this.featherPool.getSnapshot(),
      this.riftPool.getSnapshot(),
      this.decalPool.getSnapshot(),
      this.beamPool.getSnapshot(),
      this.swordPool.getSnapshot(),
      this.footprintPool.getSnapshot(),
    ];
  }

  // Pre-baked offscreen caches (built once at init!)
  private roseOuterCache: HTMLCanvasElement;
  private roseInnerCache: HTMLCanvasElement;
  private operaInnerCache: HTMLCanvasElement;
  private operaOuterCache: HTMLCanvasElement;
  private glowSprites: Record<GlowColorKey, HTMLCanvasElement>;

  constructor() {
    this.ribbonPool = new ObjectPool<RibbonTrail>(
      'vfx_ribbons',
      36,
      () => {
        const nodes: RibbonNode[] = [];
        for (let i = 0; i < 10; i++) nodes.push({ x: 0, y: 0, width: 4 });
        return { nodes, nodeCount: 10, coreColor: '#19000d', edgeColor: '#ff2a55', life: 0, maxLife: 0.28 };
      },
      undefined,
      36
    );
    this.lilyPool = new ObjectPool<SpiderLilyBurst>(
      'vfx_lilies',
      20,
      () => ({ x: 0, y: 0, radius: 10, maxRadius: 110, petals: 6, rot: 0, rotSpeed: 0.85, life: 0, maxLife: 1, colorInner: '#4c0519', colorOuter: '#ff2a55' }),
      undefined,
      20
    );
    this.pillarPool = new ObjectPool<LightPillar>(
      'vfx_pillars',
      24,
      () => ({ x: 0, y: 0, width: 32, height: 760, colorKey: 'gold', color: '#fde047', life: 0, maxLife: 0.72, delay: 0 }),
      undefined,
      24
    );
    this.featherPool = new ObjectPool<FeatherParticle>(
      'vfx_feathers',
      72,
      () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 10, rot: 0, rotSpeed: 0, swayPhase: 0, color: '#fde047', life: 0, maxLife: 1 }),
      undefined,
      72
    );
    this.riftPool = new ObjectPool<RiftSlash>(
      'vfx_rifts',
      18,
      () => ({ x: 0, y: 0, angle: 0, length: 220, width: 22, color: '#ff2a55', life: 0, maxLife: 0.55 }),
      undefined,
      18
    );
    this.decalPool = new ObjectPool<GroundDecal>(
      'vfx_decals',
      28,
      () => ({ kind: 'glass_crack', x: 0, y: 0, radius: 92, rot: 0, color: '#fde047', life: 0, maxLife: 4.2 }),
      undefined,
      28
    );
    this.beamPool = new ObjectPool<RefractionBeam>(
      'vfx_beams',
      18,
      () => ({ points: [], color: '#fde047', width: 5, life: 0, maxLife: 0.24 }),
      undefined,
      18
    );
    this.swordPool = new ObjectPool<FallingSword>(
      'vfx_swords',
      12,
      () => ({ x: 0, y: 0, angle: 0, color: '#fde047', life: 0, maxLife: 0.58, delay: 0 }),
      undefined,
      12
    );
    this.spiralNotePool = new ObjectPool<SpiralNote>(
      'vfx_spiral_notes',
      12,
      () => ({ startX: 0, startY: 0, targetX: 0, targetY: 0, angleOffset: 0, color: '#ff2a55', life: 0, maxLife: 0.52 }),
      undefined,
      12
    );
    this.echoProjPool = new ObjectPool<EchoProjection>(
      'vfx_echo_proj',
      4,
      () => ({ echoId: 'diurnus_knight', x: 0, y: 0, accent: '#fde047', life: 0, maxLife: 0.88 }),
      undefined,
      4
    );
    this.footprintPool = new ObjectPool<Footprint>(
      'vfx_footprints',
      96,
      () => ({ x: 0, y: 0, angle: 0, radius: 6, isStarfield: false, life: 0, maxLife: 3.8 }),
      undefined,
      96
    );

    this.glowSprites = {
      gold: this.bakeGlowSprite('253, 224, 71'),
      crimson: this.bakeGlowSprite('255, 42, 85'),
      cyan: this.bakeGlowSprite('56, 189, 248'),
      purple: this.bakeGlowSprite('192, 132, 252'),
      white: this.bakeGlowSprite('255, 255, 255'),
      orange: this.bakeGlowSprite('251, 146, 60'),
    };
    this.roseOuterCache = this.bakeRoseOuter();
    this.roseInnerCache = this.bakeRoseInner();
    this.operaInnerCache = this.bakeOperaStaffRing(210, '251, 113, 133', '#fda4af', 512);
    this.operaOuterCache = this.bakeOperaStaffRing(230, '253, 224, 71', '#fde047', 512);
  }

  private bakeGlowSprite(rgb: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, `rgba(255, 255, 255, 0.9)`);
    grad.addColorStop(0.28, `rgba(${rgb}, 0.65)`);
    grad.addColorStop(0.62, `rgba(${rgb}, 0.22)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  }

  private bakeRoseOuter(): HTMLCanvasElement {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const r = 228;
    ctx.translate(size / 2, size / 2);

    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.06);
    grad.addColorStop(0, 'rgba(254,249,195,0.18)');
    grad.addColorStop(0.55, 'rgba(56,189,248,0.12)');
    grad.addColorStop(0.86, 'rgba(250,204,21,0.38)');
    grad.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();

    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#fef9c3';
    ctx.font = '900 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -r * 0.95);
      ctx.fillText(romans[i], 0, 0);
      ctx.restore();
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(253,224,71,0.7)' : 'rgba(56,189,248,0.55)';
      ctx.lineWidth = i % 2 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
      ctx.lineTo(Math.cos(a) * r * 0.89, Math.sin(a) * r * 0.89);
      ctx.stroke();
    }
    return c;
  }

  private bakeRoseInner(): HTMLCanvasElement {
    const size = 384;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const r = 175;
    ctx.translate(size / 2, size / 2);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(253,224,71,0.28)' : i % 3 === 1 ? 'rgba(56,189,248,0.25)' : 'rgba(255,245,200,0.22)';
      ctx.strokeStyle = 'rgba(254,240,138,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.16, -r * 0.65, 0, -r * 0.9);
      ctx.quadraticCurveTo(-r * 0.16, -r * 0.65, 0, -r * 0.34);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dx = Math.cos(a) * r * 0.62;
      const dy = Math.sin(a) * r * 0.62;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 9);
      ctx.lineTo(dx + 6, dy);
      ctx.lineTo(dx, dy + 9);
      ctx.lineTo(dx - 6, dy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const pr = i % 2 === 0 ? r * 0.34 : r * 0.16;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * pr, Math.sin(a) * pr);
      else ctx.lineTo(Math.cos(a) * pr, Math.sin(a) * pr);
    }
    ctx.closePath();
    ctx.stroke();
    return c;
  }

  private bakeOperaStaffRing(baseR: number, rgb: string, glyphColor: string, size: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.translate(size / 2, size / 2);

    for (let line = -2; line <= 2; line++) {
      ctx.strokeStyle = `rgba(${rgb}, ${line === 0 ? 0.68 : 0.38})`;
      ctx.lineWidth = line === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, baseR + line * 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = glyphColor;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let n = 0; n < 8; n++) {
      const na = (n / 8) * Math.PI * 2;
      ctx.fillText(n % 2 === 0 ? '♪' : '𝄞', Math.cos(na) * baseR, Math.sin(na) * baseR);
    }
    return c;
  }

  drawGlow(ctx: CanvasRenderingContext2D, key: GlowColorKey, x: number, y: number, radius: number, alpha = 1): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.glowSprites[key], x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  clear(): void {
    this.ribbonPool.releaseAll();
    this.lilyPool.releaseAll();
    this.pillarPool.releaseAll();
    this.cracks.length = 0;
    this.spiralNotePool.releaseAll();
    this.featherPool.releaseAll();
    this.beamPool.releaseAll();
    this.riftPool.releaseAll();
    this.echoProjPool.releaseAll();
    this.stainedDome = null;
    this.cutIn = null;
    this.dualCutIn = null;
    this.blackHole = null;
    this.decalPool.releaseAll();
    this.swordPool.releaseAll();
    this.footprintPool.releaseAll();
    this.requiemCross = null;
    this.curtainOpen = 0;
    this.domainDimAlpha = 0;
    this.domainDimTimer = 0;
  }

  /** VFX 4.0: Smoothly dim battlefield background to 45% brightness (alpha=0.55) during Ults & Boss Phase 2! */
  triggerDomainDim(tintRgb: string, durationSec = 2.0, targetDim = 0.55): void {
    this.domainTintRgb = tintRgb;
    this.domainDimTimer = Math.max(this.domainDimTimer, durationSec);
    this.domainDimTarget = Math.max(0.25, Math.min(0.62, targetDim));
  }

  /** VFX 4.0: Pooled Snow / Starfield Ground Footprints (zero GC!). */
  addFootprint(x: number, y: number, angle: number, radius = 6, isStarfield = false, life = 3.8): void {
    const fp = this.footprintPool.acquire();
    fp.x = x;
    fp.y = y;
    fp.angle = angle;
    fp.radius = radius;
    fp.isStarfield = isStarfield;
    fp.life = life;
    fp.maxLife = life;
  }

  // --- VFX 3.0 Ground Decals, Sword Rain, Requiem Cross, Dual Cut-in ---

  addGroundDecal(kind: GroundDecalKind, x: number, y: number, radius = 92, color = '#fde047', duration = 4.2): void {
    const d = this.decalPool.acquire();
    d.kind = kind;
    d.x = x;
    d.y = y;
    d.radius = radius;
    d.rot = Math.random() * Math.PI * 2;
    d.color = color;
    d.life = duration;
    d.maxLife = duration;
  }

  spawnSwordRain(cx: number, cy: number): void {
    const offsets = [
      { dx: -68, ang: -0.28, delay: 0.0, col: '#fde047' },
      { dx: 0, ang: 0.0, delay: 0.08, col: '#ffffff' },
      { dx: 68, ang: 0.28, delay: 0.16, col: '#7dd3fc' },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const sw = this.swordPool.acquire();
      sw.x = cx + o.dx;
      sw.y = cy;
      sw.angle = o.ang;
      sw.color = o.col;
      sw.life = 0.58;
      sw.maxLife = 0.58;
      sw.delay = o.delay;
    }
    this.addGroundDecal('glass_crack', cx, cy, 130, '#fde047', 4.5);
  }

  spawnRequiemCross(cx: number, cy: number): void {
    this.requiemCross = { x: cx, y: cy, life: 0.72, maxLife: 0.72 };
    this.addGroundDecal('burnt_staff', cx, cy, 175, '#ff2a55', 5.0);
    this.spawnScreenCrack(0.5, 0.5, '#ff2a55', 0.65, 10);
  }

  triggerDualCutIn(phoebeSkinId: SkinId, phrolovaSkinId: SkinId, isCoopOverload = false, duration = 0.78): void {
    this.dualCutIn = { phoebeSkinId, phrolovaSkinId, isCoopOverload, life: duration, maxLife: duration };
  }

  // --- Spawners (Zero-GC ObjectPool reuse!) ---

  addSlashRibbon(
    x: number,
    y: number,
    angle: number,
    arcSpan: number,
    radius: number,
    coreColor: string,
    edgeColor: string,
    width = 22,
    life = 0.28
  ): void {
    const rb = this.ribbonPool.acquire();
    const steps = 9;
    rb.nodeCount = steps + 1;
    const startA = angle - arcSpan * 0.5;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = startA + arcSpan * t;
      const taper = Math.sin(t * Math.PI);
      const node = rb.nodes[i];
      node.x = x + Math.cos(a) * radius;
      node.y = y + Math.sin(a) * radius;
      node.width = Math.max(2, width * (0.25 + taper * 0.95));
    }
    rb.coreColor = coreColor;
    rb.edgeColor = edgeColor;
    rb.life = life;
    rb.maxLife = life;
  }

  spawnSpiderLily(
    x: number,
    y: number,
    maxRadius = 110,
    life = 0.95,
    colorInner = '#4c0519',
    colorOuter = '#ff2a55'
  ): void {
    const l = this.lilyPool.acquire();
    l.x = x;
    l.y = y;
    l.radius = maxRadius * 0.14;
    l.maxRadius = maxRadius;
    l.petals = 6;
    l.rot = Math.random() * Math.PI * 2;
    l.rotSpeed = (Math.random() > 0.5 ? 1 : -1) * 0.85;
    l.life = life;
    l.maxLife = life;
    l.colorInner = colorInner;
    l.colorOuter = colorOuter;
  }

  spawnStainedGlassBarrage(cx: number, cy: number, count = 14): void {
    this.stainedDome = { x: cx, y: cy, radius: 540, rot: 0, life: 1.0, maxLife: 1.0 };
    this.spawnScreenCrack(0.5, 0.5, '#fef08a', 0.78, 12);
    const n = Math.min(count, 16);
    for (let i = 0; i < n; i++) {
      const p = this.pillarPool.acquire();
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 75 + Math.random() * 410;
      const isCyan = i % 3 === 0;
      p.x = cx + Math.cos(ang) * dist;
      p.y = cy + Math.sin(ang) * dist;
      p.width = 30 + Math.random() * 38;
      p.height = 760 + Math.random() * 180;
      p.colorKey = isCyan ? 'cyan' : 'gold';
      p.color = isCyan ? '#38bdf8' : i % 3 === 1 ? '#fde047' : '#fef9c3';
      p.life = 0.72;
      p.maxLife = 0.72;
      p.delay = Math.random() * 0.22;
    }
  }

  spawnScreenCrack(cx = 0.5, cy = 0.5, color = '#fef08a', life = 0.75, rayCount = 12): void {
    const rays: ScreenCrack['rays'] = [];
    const n = Math.min(rayCount, 14);
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const pts: Array<{ r: number; jitter: number }> = [];
      for (let s = 1; s <= 5; s++) {
        pts.push({ r: s * 0.16 + Math.random() * 0.05, jitter: (Math.random() - 0.5) * 0.12 });
      }
      rays.push({ angle, pts });
    }
    if (this.cracks.length > 3) swapAndPop(this.cracks, 0);
    this.cracks.push({ cx, cy, rays, color, life, maxLife: life });
  }

  spawnSpiralFinale(cx: number, cy: number): void {
    this.blackHole = { x: cx, y: cy, radius: 145, life: 0.75, maxLife: 0.75 };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sn = this.spiralNotePool.acquire();
      sn.startX = cx + Math.cos(a) * 260;
      sn.startY = cy + Math.sin(a) * 220;
      sn.targetX = cx;
      sn.targetY = cy;
      sn.angleOffset = a;
      sn.color = i % 2 === 0 ? '#ff2a55' : '#c084fc';
      sn.life = 0.52;
      sn.maxLife = 0.52;
    }
    this.spawnSpiderLily(cx, cy, 290, 1.15, '#1e0010', '#ff2a55');
  }

  spawnFeathers(x: number, y: number, color: string, count = 14): void {
    const n = Math.min(count, 20);
    for (let i = 0; i < n; i++) {
      const f = this.featherPool.acquire();
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      f.x = x + Math.cos(a) * 18;
      f.y = y + Math.sin(a) * 12;
      f.vx = Math.cos(a) * spd * 0.65;
      f.vy = -75 - Math.random() * 120;
      f.size = 8 + Math.random() * 8;
      f.rot = Math.random() * Math.PI * 2;
      f.rotSpeed = (Math.random() - 0.5) * 4.5;
      f.swayPhase = Math.random() * Math.PI * 2;
      f.color = color;
      f.life = 0.85 + Math.random() * 0.5;
      f.maxLife = 1.35;
    }
  }

  addRefractionBeam(points: Array<{ x: number; y: number }>, color = '#fde047', width = 5): void {
    const bm = this.beamPool.acquire();
    bm.points.length = 0;
    for (let i = 0; i < points.length; i++) {
      bm.points.push({ x: points[i].x, y: points[i].y });
    }
    bm.color = color;
    bm.width = width;
    bm.life = 0.24;
    bm.maxLife = 0.24;
  }

  spawnRiftSlash(x: number, y: number, angle: number, length = 220, width = 22, color = '#ff2a55'): void {
    const rs = this.riftPool.acquire();
    rs.x = x;
    rs.y = y;
    rs.angle = angle;
    rs.length = length;
    rs.width = width;
    rs.color = color;
    rs.life = 0.55;
    rs.maxLife = 0.55;
  }

  spawnEchoProjection(echoId: EchoId, x: number, y: number, accent: string): void {
    const ep = this.echoProjPool.acquire();
    ep.echoId = echoId;
    ep.x = x;
    ep.y = y;
    ep.accent = accent;
    ep.life = 0.88;
    ep.maxLife = 0.88;
  }

  triggerCutIn(char: CharacterId, title: string, subtitle: string, emote: EmoteIndex, duration = 0.44, skinId?: SkinId): void {
    this.cutIn = { char, title, subtitle, emote, skinId, life: duration, maxLife: duration };
  }

  // --- Update (100% O(1) Swap-and-Pop, ZERO .splice()!) ---

  update(dt: number, maestroActive: boolean): void {
    const targetCurtain = maestroActive ? 1 : 0;
    this.curtainOpen += (targetCurtain - this.curtainOpen) * Math.min(1, dt * 6.5);

    if (this.domainDimTimer > 0) this.domainDimTimer = Math.max(0, this.domainDimTimer - dt);
    const wantedDim = this.domainDimTimer > 0 ? this.domainDimTarget : maestroActive ? 0.42 : 0;
    this.domainDimAlpha += (wantedDim - this.domainDimAlpha) * Math.min(1, dt * (wantedDim > this.domainDimAlpha ? 10 : 4.2));

    const fpArr = this.footprintPool.active;
    for (let i = fpArr.length - 1; i >= 0; i--) {
      if ((fpArr[i].life -= dt) <= 0) this.footprintPool.releaseAt(i);
    }

    const rbArr = this.ribbonPool.active;
    for (let i = rbArr.length - 1; i >= 0; i--) {
      if ((rbArr[i].life -= dt) <= 0) this.ribbonPool.releaseAt(i);
    }
    const lyArr = this.lilyPool.active;
    for (let i = lyArr.length - 1; i >= 0; i--) {
      const l = lyArr[i];
      l.life -= dt;
      if (l.life <= 0) { this.lilyPool.releaseAt(i); continue; }
      const t = 1 - l.life / l.maxLife;
      l.radius = l.maxRadius * (1 - Math.pow(1 - Math.min(1, t * 2.2), 3));
      l.rot += l.rotSpeed * dt;
    }
    const plArr = this.pillarPool.active;
    for (let i = plArr.length - 1; i >= 0; i--) {
      const p = plArr[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      if ((p.life -= dt) <= 0) this.pillarPool.releaseAt(i);
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      if ((this.cracks[i].life -= dt) <= 0) swapAndPop(this.cracks, i);
    }
    const snArr = this.spiralNotePool.active;
    for (let i = snArr.length - 1; i >= 0; i--) {
      if ((snArr[i].life -= dt) <= 0) this.spiralNotePool.releaseAt(i);
    }
    const ftArr = this.featherPool.active;
    const fDrag = Math.pow(0.95, dt * 60);
    for (let i = ftArr.length - 1; i >= 0; i--) {
      const f = ftArr[i];
      f.life -= dt;
      if (f.life <= 0) { this.featherPool.releaseAt(i); continue; }
      f.x += (f.vx + Math.sin(f.swayPhase + f.life * 6) * 28) * dt;
      f.y += f.vy * dt;
      f.vy *= fDrag;
      f.rot += f.rotSpeed * dt;
    }
    const bmArr = this.beamPool.active;
    for (let i = bmArr.length - 1; i >= 0; i--) {
      if ((bmArr[i].life -= dt) <= 0) this.beamPool.releaseAt(i);
    }
    const rfArr = this.riftPool.active;
    for (let i = rfArr.length - 1; i >= 0; i--) {
      if ((rfArr[i].life -= dt) <= 0) this.riftPool.releaseAt(i);
    }
    const epArr = this.echoProjPool.active;
    for (let i = epArr.length - 1; i >= 0; i--) {
      if ((epArr[i].life -= dt) <= 0) this.echoProjPool.releaseAt(i);
    }
    if (this.stainedDome) {
      this.stainedDome.life -= dt;
      this.stainedDome.rot += dt * 0.9;
      if (this.stainedDome.life <= 0) this.stainedDome = null;
    }
    if (this.cutIn) {
      this.cutIn.life -= dt;
      if (this.cutIn.life <= 0) this.cutIn = null;
    }
    if (this.dualCutIn) {
      this.dualCutIn.life -= dt;
      if (this.dualCutIn.life <= 0) this.dualCutIn = null;
    }
    if (this.requiemCross) {
      this.requiemCross.life -= dt;
      if (this.requiemCross.life <= 0) this.requiemCross = null;
    }
    const swArr = this.swordPool.active;
    for (let i = swArr.length - 1; i >= 0; i--) {
      const s = swArr[i];
      if (s.delay > 0) { s.delay -= dt; continue; }
      if ((s.life -= dt) <= 0) this.swordPool.releaseAt(i);
    }
    const dcArr = this.decalPool.active;
    for (let i = dcArr.length - 1; i >= 0; i--) {
      if ((dcArr[i].life -= dt) <= 0) this.decalPool.releaseAt(i);
    }
    if (this.blackHole) {
      this.blackHole.life -= dt;
      if (this.blackHole.life <= 0) this.blackHole = null;
    }
  }

  // --- Pre-baked Sacred Geometry Drawers (ONLY drawImage + rotate + scale!) ---

  drawGothicRoseWindow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
    beatPulse: number,
    isBloom = false
  ): void {
    const r = radius * (1 + beatPulse * 0.045);
    ctx.save();
    ctx.translate(x, y);
    if (isBloom) ctx.globalAlpha = 0.65;

    ctx.save();
    ctx.rotate(timeSec * 0.28);
    ctx.drawImage(this.roseOuterCache, -r * 1.12, -r * 1.12, r * 2.24, r * 2.24);
    ctx.restore();

    ctx.save();
    ctx.rotate(-timeSec * 0.48);
    ctx.drawImage(this.roseInnerCache, -r * 0.98, -r * 0.98, r * 1.96, r * 1.96);
    ctx.restore();

    ctx.restore();
  }

  drawCrimsonOperaStage(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    timeSec: number,
    beatPulse: number,
    alpha: number,
    isBloom = false
  ): void {
    if (alpha <= 0.02) return;
    const cx = camX + viewW * 0.5;
    const cy = camY + viewH * 0.52;

    ctx.save();
    ctx.globalAlpha = isBloom ? alpha * 0.62 : alpha;

    if (!isBloom) {
      ctx.fillStyle = 'rgba(42, 6, 20, 0.56)';
      ctx.fillRect(camX - 40, camY - 40, viewW + 80, viewH + 80);
    }

    const r1 = 220 + beatPulse * 18;
    const r2 = 430 + beatPulse * 24;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.62);
    ctx.rotate(timeSec * 0.22);
    ctx.drawImage(this.operaInnerCache, -r1, -r1, r1 * 2, r1 * 2);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.62);
    ctx.rotate(-timeSec * 0.16);
    ctx.drawImage(this.operaOuterCache, -r2, -r2, r2 * 2, r2 * 2);
    ctx.restore();

    ctx.restore();
  }

  drawHeroOrbitalHalo(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    char: CharacterId,
    stance: PhoebeStance,
    reincarnation: boolean,
    timeSec: number,
    beatPulse: number,
    isBloom = false,
    skinHaloColor?: string
  ): void {
    const color =
      skinHaloColor ??
      (char === 'phoebe'
        ? stance === 'confession' ? '#38bdf8' : '#facc15'
        : reincarnation ? '#ff2a55' : '#c084fc');
    const rx = 46 + beatPulse * 6;
    const ry = 17 + beatPulse * 3;

    ctx.save();
    ctx.translate(x, y - 4);
    ctx.rotate(char === 'phoebe' ? -0.18 : 0.22);
    ctx.strokeStyle = color;
    ctx.lineWidth = isBloom ? 5 : 2.5;
    ctx.globalAlpha = isBloom ? 0.65 : 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const a = timeSec * 2.8 + (i * Math.PI) / 2;
      const ox = Math.cos(a) * rx;
      const oy = Math.sin(a) * ry;
      if (char === 'phrolova' && !isBloom) {
        ctx.font = 'bold 13px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText('♪', ox, oy);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox, oy, isBloom ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawFrazzleStarburst(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    stacks: number,
    timeSec: number,
    isBloom = false
  ): void {
    if (isBloom) {
      this.drawGlow(ctx, 'gold', x, y - 28, stacks >= 10 ? 52 : 28, stacks >= 10 ? 0.85 : 0.45);
      return;
    }
    const maxed = stacks >= 10;
    const r = (maxed ? 36 : 18 + stacks * 1.4) * (1 + Math.sin(timeSec * (maxed ? 12 : 7)) * 0.12);
    ctx.save();
    ctx.translate(x, y - 28);
    ctx.rotate(timeSec * (maxed ? 2.4 : 1.1));
    ctx.strokeStyle = maxed ? '#fef08a' : '#fde047';
    ctx.fillStyle = maxed ? 'rgba(254,240,138,0.34)' : 'rgba(253,224,71,0.18)';
    ctx.lineWidth = maxed ? 3 : 2;
    ctx.beginPath();
    const spikes = maxed ? 8 : 4;
    for (let i = 0; i < spikes * 2; i++) {
      const pr = i % 2 === 0 ? r : r * 0.36;
      const a = (i * Math.PI) / spikes;
      if (i === 0) ctx.moveTo(Math.cos(a) * pr, Math.sin(a) * pr);
      else ctx.lineTo(Math.cos(a) * pr, Math.sin(a) * pr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** VFX 4.0: Pooled fading snow/starfield footprints drawn directly over static floor chunks. */
  renderFootprints(ctx: CanvasRenderingContext2D): void {
    const arr = this.footprintPool.active;
    if (arr.length === 0) return;
    ctx.save();
    for (let i = 0; i < arr.length; i++) {
      const fp = arr[i];
      const a = Math.max(0, Math.min(1, fp.life / fp.maxLife));
      ctx.save();
      ctx.translate(fp.x, fp.y + 10);
      ctx.rotate(fp.angle);
      if (fp.isStarfield) {
        ctx.globalAlpha = a * 0.48;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, fp.radius * 1.45, fp.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a * 0.42;
        ctx.fillStyle = '#6b8299';
        ctx.beginPath();
        ctx.ellipse(0, 0, fp.radius * 1.35, fp.radius * 0.76, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = a * 0.25;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(-1, -1, fp.radius * 0.8, fp.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** VFX 4.0: Battlefield background dimming pass (45% brightness = 0.55 overlay) rendered beneath active heroes & VFX! */
  renderDomainDimOverlay(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number): void {
    if (this.domainDimAlpha <= 0.015) return;
    ctx.save();
    ctx.fillStyle = `rgba(${this.domainTintRgb}, ${this.domainDimAlpha.toFixed(3)})`;
    ctx.fillRect(camX - 160, camY - 160, viewW + 320, viewH + 320);
    ctx.restore();
  }

  // --- VFX 3.0 Persistent Ground Decals Pass (drawn beneath characters!) ---

  renderGroundDecals(ctx: CanvasRenderingContext2D): void {
    for (const d of this.decals) {
      const alpha = Math.max(0, Math.min(1, d.life / d.maxLife));
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.globalAlpha = alpha * 0.62;
      if (d.kind === 'glass_crack') {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a + 0.14) * d.radius * 0.48, Math.sin(a + 0.14) * d.radius * 0.48);
          ctx.lineTo(Math.cos(a) * d.radius, Math.sin(a) * d.radius);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, d.radius * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else if (d.kind === 'burnt_staff') {
        ctx.strokeStyle = '#18050d';
        ctx.lineWidth = 3.2;
        for (let row = -2; row <= 2; row++) {
          ctx.beginPath();
          ctx.moveTo(-d.radius, row * 12);
          ctx.quadraticCurveTo(0, row * 12 + Math.sin(row) * 14, d.radius, row * 12);
          ctx.stroke();
        }
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-d.radius * 0.45, -24, d.radius * 0.9, 48);
      } else if (d.kind === 'lily_petals') {
        ctx.fillStyle = d.color;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + i * 0.3;
          const r = d.radius * (0.25 + ((i * 37) % 70) / 100);
          ctx.save();
          ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.72);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = 'rgba(20, 14, 18, 0.48)';
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius, d.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // --- World-Space VFX Render Pass ---

  renderWorldVFX(ctx: CanvasRenderingContext2D, assets: LoadedAssets, timeSec: number, isBloom = false, actionSprites?: ActionSpriteManager): void {
    // 1. Stained Glass Sky Dome (pre-baked drawImage!)
    if (this.stainedDome) {
      this.drawGothicRoseWindow(
        ctx,
        this.stainedDome.x,
        this.stainedDome.y,
        this.stainedDome.radius * (1.15 - (this.stainedDome.life / this.stainedDome.maxLife) * 0.25),
        timeSec * 1.8,
        0.5,
        isBloom
      );
    }

    // 2. Parametric Spider Lilies
    for (const l of this.lilies) {
      const alpha = Math.max(0, Math.min(1, l.life / l.maxLife));
      if (isBloom) {
        this.drawGlow(ctx, 'crimson', l.x, l.y, l.radius * 1.15, alpha * 0.65);
        continue;
      }
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = l.colorOuter;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < l.petals; i++) {
        ctx.save();
        ctx.rotate((i / l.petals) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(l.radius * 0.24, -l.radius * 0.4, l.radius * 0.12, -l.radius * 0.92, l.radius * 0.26, -l.radius);
        ctx.bezierCurveTo(l.radius * 0.04, -l.radius * 0.82, -l.radius * 0.18, -l.radius * 0.42, 0, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -l.radius * 0.2);
        ctx.quadraticCurveTo(l.radius * 0.18, -l.radius * 1.05, l.radius * 0.36, -l.radius * 0.92);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath();
      ctx.arc(0, 0, l.radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Echo Q Towering Projections
    for (const ep of this.echoProjections) {
      const t = 1 - ep.life / ep.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const sz = 165 * (1.05 + t * 0.48);
      if (isBloom) {
        this.drawGlow(ctx, 'gold', ep.x, ep.y - 38 - t * 48, sz * 0.58, alpha * 0.45);
        continue;
      }
      ctx.save();
      ctx.translate(ep.x, ep.y - 38 - t * 48);
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = ep.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.drawImage(assets.echoes[ep.echoId], -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    // 4. Black Hole Collapse
    if (this.blackHole) {
      const bh = this.blackHole;
      const t = 1 - bh.life / bh.maxLife;
      const curR = Math.max(12, bh.radius * (t < 0.7 ? 1 - t * 0.75 : (t - 0.7) * 5.8));
      if (isBloom) {
        this.drawGlow(ctx, 'crimson', bh.x, bh.y, curR * 1.4, 0.85);
      } else {
        ctx.save();
        ctx.translate(bh.x, bh.y);
        ctx.fillStyle = '#09000d';
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, curR * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, curR * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Spiral Musical Notes
    for (const sn of this.spiralNotes) {
      const t = 1 - sn.life / sn.maxLife;
      const eased = t * t;
      const swirl = (1 - t) * 70;
      const px = sn.startX + (sn.targetX - sn.startX) * eased + Math.cos(sn.angleOffset + t * 9) * swirl;
      const py = sn.startY + (sn.targetY - sn.startY) * eased + Math.sin(sn.angleOffset + t * 9) * swirl;
      if (isBloom) {
        this.drawGlow(ctx, 'crimson', px, py, 22, 0.75);
      } else {
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = sn.color;
        ctx.font = 'bold 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 0, 0);
        ctx.restore();
      }
    }

    // 6. VFX 4.0 Continuous Tapered Polygon Ribbon Trails (Zero-GC Float32Array spline normals!)
    for (let rIdx = 0; rIdx < this.ribbons.length; rIdx++) {
      const rb = this.ribbons[rIdx];
      const count = rb.nodeCount;
      if (count < 3) continue;
      const alpha = Math.max(0, rb.life / rb.maxLife);
      const lx = this.polyLx;
      const ly = this.polyLy;
      const rx = this.polyRx;
      const ry = this.polyRy;

      const buildPolygon = (widthMult: number) => {
        for (let i = 0; i < count; i++) {
          const cur = rb.nodes[i];
          const prev = rb.nodes[i > 0 ? i - 1 : 0];
          const next = rb.nodes[i < count - 1 ? i + 1 : count - 1];
          const tx = next.x - prev.x;
          const ty = next.y - prev.y;
          const len = Math.hypot(tx, ty) || 1;
          const nx = -ty / len;
          const ny = tx / len;
          // Sharp pointed tips at i=0 and i=count-1, wide flowing blade belly in middle!
          const tipTaper = i === 0 || i === count - 1 ? 0.04 : Math.sin((i / (count - 1)) * Math.PI);
          const halfW = cur.width * 0.52 * widthMult * (0.14 + tipTaper * 0.96);
          lx[i] = cur.x + nx * halfW;
          ly[i] = cur.y + ny * halfW;
          rx[i] = cur.x - nx * halfW;
          ry[i] = cur.y - ny * halfW;
        }
        ctx.beginPath();
        ctx.moveTo(lx[0], ly[0]);
        for (let i = 1; i < count; i++) ctx.lineTo(lx[i], ly[i]);
        for (let i = count - 1; i >= 0; i--) ctx.lineTo(rx[i], ry[i]);
        ctx.closePath();
      };

      ctx.save();
      ctx.globalAlpha = alpha;
      if (isBloom) {
        buildPolygon(1.52);
        ctx.fillStyle = rb.edgeColor;
        ctx.fill();
      } else {
        // Layer 1: dark comic outer silhouette polygon
        buildPolygon(1.26);
        ctx.fillStyle = rb.coreColor;
        ctx.fill();
        // Layer 2: vibrant theme energy blade ribbon
        buildPolygon(0.92);
        ctx.fillStyle = rb.edgeColor;
        ctx.fill();
        // Layer 3: blazing razor-sharp white inner core
        buildPolygon(0.32);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
    }

    // 6b. Phoebe Derived 【星辉审判 · 哥特圣剑雨】
    for (const sw of this.swords) {
      if (sw.delay > 0) continue;
      const t = 1 - sw.life / sw.maxLife;
      const drop = Math.min(1, t / 0.24);
      const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      const sy = sw.y - (1 - drop) * 340;
      if (isBloom) {
        this.drawGlow(ctx, 'gold', sw.x, sy - 60, 72, alpha * 0.75);
        continue;
      }
      ctx.save();
      ctx.translate(sw.x, sy);
      ctx.rotate(sw.angle);
      ctx.globalAlpha = alpha * 0.92;
      // Blade outline -> stained-glass body -> blazing white core
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, 10); ctx.lineTo(-17, -140); ctx.lineTo(0, -195); ctx.lineTo(17, -140); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sw.color;
      ctx.beginPath();
      ctx.moveTo(0, 4); ctx.lineTo(-12, -138); ctx.lineTo(0, -186); ctx.lineTo(12, -138); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -172, 7, 168);
      // Gothic crossguard
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-36, -152, 72, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6c. Phrolova Ultimate Derived 【终章 · 安魂交叉斩】+ giant Hecate phase2 phantom!
    if (this.requiemCross) {
      const rc = this.requiemCross;
      const t = 1 - rc.life / rc.maxLife;
      const alpha = Math.sin(Math.min(1, t * 1.1) * Math.PI);
      const hecP2 = actionSprites?.getBossFrame('boss_hecate', 'phase2') ?? assets.echoes.nightmare_hecate;
      if (!isBloom) {
        ctx.save();
        ctx.translate(rc.x, rc.y - 38);
        ctx.globalAlpha = alpha * 0.56;
        const hs = 360 * (1 + t * 0.14);
        ctx.drawImage(hecP2, -hs / 2, -hs / 2, hs, hs);
        ctx.restore();
      }
      for (const ang of [-0.72, 0.72]) {
        ctx.save();
        ctx.translate(rc.x, rc.y - 20);
        ctx.rotate(ang);
        ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
        const len = 1350;
        const thick = (isBloom ? 56 : 36) * (1 - t * 0.45);
        if (!isBloom) {
          ctx.fillStyle = '#140008';
          ctx.fillRect(-len / 2, -thick * 0.65, len, thick * 1.3);
        }
        ctx.fillStyle = '#ff2a55';
        ctx.fillRect(-len / 2, -thick * 0.42, len, thick * 0.84);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-len / 2, -thick * 0.14, len, thick * 0.28);
        ctx.restore();
      }
    }

    // 7. Burning Red-Black Rift Slashes
    for (const rs of this.riftSlashes) {
      const alpha = Math.max(0, rs.life / rs.maxLife);
      ctx.save();
      ctx.translate(rs.x, rs.y);
      ctx.rotate(rs.angle);
      ctx.globalAlpha = alpha;
      const hw = rs.length * 0.5;
      const hh = rs.width * 0.5 * alpha;
      ctx.fillStyle = rs.color;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.quadraticCurveTo(0, -hh * 1.45, hw, 0);
      ctx.quadraticCurveTo(0, hh * 1.45, -hw, 0);
      ctx.fill();
      if (!isBloom) {
        ctx.fillStyle = '#0f0009';
        ctx.beginPath();
        ctx.moveTo(-hw * 0.85, 0);
        ctx.quadraticCurveTo(0, -hh * 0.65, hw * 0.85, 0);
        ctx.quadraticCurveTo(0, hh * 0.65, -hw * 0.85, 0);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Mirror Ring Multi-Bounce Refraction Beams + Diamond Sparks
    for (const beam of this.refractionBeams) {
      if (beam.points.length < 2) continue;
      const alpha = Math.max(0, beam.life / beam.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = isBloom ? beam.width * 2.2 : beam.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(beam.points[0].x, beam.points[0].y);
      for (let i = 1; i < beam.points.length; i++) ctx.lineTo(beam.points[i].x, beam.points[i].y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, beam.width * 0.45);
      ctx.stroke();
      for (let i = 1; i < beam.points.length; i++) {
        const pt = beam.points[i];
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - 9);
        ctx.lineTo(pt.x + 7, pt.y);
        ctx.lineTo(pt.x, pt.y + 9);
        ctx.lineTo(pt.x - 7, pt.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Phoebe Liberation Vertical Light Pillars (glow sprite at base + flat crisp shafts, zero shadowBlur!)
    for (const p of this.pillars) {
      if (p.delay > 0) continue;
      const t = 1 - p.life / p.maxLife;
      const alpha = Math.sin(t * Math.PI);
      const w = p.width * (1 - t * 0.35);
      if (isBloom) {
        this.drawGlow(ctx, p.colorKey, p.x, p.y, w * 1.9, alpha * 0.85);
        ctx.save();
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - w * 0.55, p.y - p.height, w * 1.1, p.height);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - w * 0.45, p.y - p.height, w * 0.9, p.height);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - w * 0.16, p.y - p.height, w * 0.32, p.height);
        ctx.restore();
        this.drawGlow(ctx, p.colorKey, p.x, p.y, w * 1.15, alpha * 0.9);
      }
    }

    // 10. Rising Feathers
    for (const f of this.feathers) {
      if (isBloom) continue;
      const alpha = Math.max(0, Math.min(1, f.life / f.maxLife));
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.moveTo(0, -f.size);
      ctx.quadraticCurveTo(f.size * 0.55, 0, 0, f.size);
      ctx.quadraticCurveTo(-f.size * 0.28, 0, 0, -f.size);
      ctx.fill();
      ctx.restore();
    }
  }

  /** Render Shorekeeper's 3-Stage Evolving Astrolabe Stellar Domain (zero ctx.filter/shadowBlur!). */
  renderStellarDomain(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    stage: 1 | 2 | 3,
    timeSec: number,
    beatPulse: number,
    isBloom: boolean
  ): void {
    const prim = stage === 3 ? '#fde047' : stage === 2 ? '#818cf8' : '#38bdf8';
    const sec = stage === 3 ? '#38bdf8' : stage === 2 ? '#c084fc' : '#bae6fd';
    const r = radius * (1 + beatPulse * 0.03);
    ctx.save();
    ctx.translate(x, y);
    if (!isBloom) {
      const grad = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
      grad.addColorStop(0, stage === 3 ? 'rgba(56,189,248,0.28)' : 'rgba(56,189,248,0.18)');
      grad.addColorStop(0.62, stage === 3 ? 'rgba(129,140,248,0.16)' : 'rgba(14,165,233,0.1)');
      grad.addColorStop(1, 'rgba(14,165,233,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Outer astrolabe ring
    ctx.strokeStyle = prim;
    ctx.lineWidth = isBloom ? 7 : 3.5;
    ctx.globalAlpha = isBloom ? 0.55 : 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating constellation polygon (6 points stage 1, 8 stage 2, 12 stage 3!)
    const pts = stage === 3 ? 12 : stage === 2 ? 8 : 6;
    ctx.rotate(timeSec * (0.28 + stage * 0.14));
    ctx.strokeStyle = sec;
    ctx.lineWidth = isBloom ? 4 : 2;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const px = Math.cos(a) * r * 0.84;
      const py = Math.sin(a) * r * 0.84;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Counter-rotating inner star ring + orbiting crystal butterflies
    ctx.rotate(-timeSec * (0.55 + stage * 0.22));
    ctx.strokeStyle = prim;
    ctx.lineWidth = isBloom ? 3.5 : 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const bCount = stage * 3;
    for (let k = 0; k < bCount; k++) {
      const a = (k / bCount) * Math.PI * 2 + timeSec * 1.1;
      const bx = Math.cos(a) * r * (0.4 + (k % 2) * 0.36);
      const by = Math.sin(a) * r * (0.4 + (k % 2) * 0.36);
      ctx.fillStyle = k % 2 === 0 ? '#ffffff' : prim;
      ctx.beginPath();
      ctx.ellipse(bx - 5, by, 6, 3.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(bx + 5, by, 6, 3.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- Screen-Space Overlay Pass (Opera Curtains, Shatter Cracks, Cut-ins) ---

  renderScreenOverlays(ctx: CanvasRenderingContext2D, assets: LoadedAssets, viewW: number, viewH: number, actionSprites?: ActionSpriteManager): void {
    // 1. Descending Crimson Opera Theater Curtains
    if (this.curtainOpen > 0.02) {
      const h = Math.round(54 * this.curtainOpen);
      ctx.save();
      ctx.fillStyle = '#5c0b22';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(viewW, 0);
      ctx.lineTo(viewW, h - 10);
      const scallops = 12;
      for (let i = scallops; i >= 1; i--) {
        const x1 = (i / scallops) * viewW;
        const x0 = ((i - 1) / scallops) * viewW;
        ctx.quadraticCurveTo((x0 + x1) * 0.5, h + 14, x0, h - 10);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();

      const bh = Math.round(30 * this.curtainOpen);
      ctx.fillStyle = '#3a0414';
      ctx.fillRect(0, viewH - bh, viewW, bh);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, viewH - bh);
      ctx.lineTo(viewW, viewH - bh);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Stained-Glass Shatter Fracture Lines
    for (const c of this.cracks) {
      const alpha = Math.max(0, c.life / c.maxLife);
      const ox = c.cx * viewW;
      const oy = c.cy * viewH;
      const diag = Math.hypot(viewW, viewH) * 0.65;
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 3.5;
      for (const ray of c.rays) {
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        for (const p of ray.pts) {
          const a = ray.angle + p.jitter;
          ctx.lineTo(ox + Math.cos(a) * p.r * diag, oy + Math.sin(a) * p.r * diag);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Diagonal Liberation Cut-in Banner (Pure Canvas transform/alpha, zero DOM backdrop-filter!)
    if (this.cutIn) {
      const ci = this.cutIn;
      const p = 1 - ci.life / ci.maxLife;
      const slide = p < 0.16 ? p / 0.16 : p > 0.8 ? (1 - p) / 0.2 : 1;
      const bandH = 195 * slide;
      const cy = viewH * 0.45;
      const palette =
        ci.char === 'phoebe'
          ? { bg: 'rgba(250, 204, 21, 0.95)', border: '#ffffff', title: '#422006', sub: '#075985', fallback: 'phoebe_default' as SkinId }
          : ci.char === 'zani'
            ? { bg: 'rgba(180, 48, 12, 0.96)', border: '#fde047', title: '#fef08a', sub: '#fed7aa', fallback: 'zani_default' as SkinId }
            : ci.char === 'shorekeeper'
              ? { bg: 'rgba(12, 74, 110, 0.96)', border: '#7dd3fc', title: '#e0f2fe', sub: '#bae6fd', fallback: 'shorekeeper_default' as SkinId }
              : { bg: 'rgba(136, 19, 55, 0.96)', border: '#fbbf24', title: '#fef08a', sub: '#fda4af', fallback: 'phrolova_default' as SkinId };

      ctx.save();
      ctx.translate(viewW * 0.5, cy);
      ctx.rotate(-0.08);
      ctx.fillStyle = palette.bg;
      ctx.fillRect(-viewW, -bandH * 0.5, viewW * 2, bandH);
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 6;
      ctx.strokeRect(-viewW, -bandH * 0.5, viewW * 2, bandH);

      const skinId = ci.skinId ?? palette.fallback;
      // ZERO-FLASHBACK: use THIS skin's own ultimate/action frame first, fallback ONLY to THIS skin's own portrait!
      const portrait = actionSprites?.getHeroFrame(skinId, 'ultimate') ?? assets.skins[skinId];
      if (portrait) {
        const pScale = 0.85 + slide * 0.28;
        const ph = 250 * pScale;
        const pw = ph * (portrait.width / Math.max(1, portrait.height));
        ctx.drawImage(portrait, -250 - pw * 0.3, -ph * 0.52, pw, ph);
      }

      ctx.fillStyle = palette.title;
      ctx.strokeStyle = ci.char === 'phoebe' ? '#ffffff' : '#18050d';
      ctx.lineWidth = 5;
      ctx.font = '900 44px "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.strokeText(ci.title, -85, -18);
      ctx.fillText(ci.title, -85, -18);
      ctx.font = '900 20px "PingFang SC", sans-serif';
      ctx.fillStyle = palette.sub;
      ctx.fillText(ci.subtitle, -82, 28);
      ctx.restore();
    }

    // 4. Dual-Portrait Diagonal Cut-in for `G` 【圣光与终末 · 交响核爆】!
    if (this.dualCutIn) {
      const dc = this.dualCutIn;
      const p = 1 - dc.life / dc.maxLife;
      const slide = p < 0.14 ? p / 0.14 : p > 0.82 ? (1 - p) / 0.18 : 1;
      const bandH = 260 * slide;

      ctx.save();
      ctx.translate(viewW * 0.5, viewH * 0.44);
      ctx.rotate(-0.06);
      // Split gold left / crimson right theater banner!
      ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
      ctx.fillRect(-viewW, -bandH * 0.5, viewW, bandH);
      ctx.fillStyle = 'rgba(136, 19, 55, 0.95)';
      ctx.fillRect(0, -bandH * 0.5, viewW, bandH);
      ctx.strokeStyle = dc.isCoopOverload ? '#7dd3fc' : '#ffffff';
      ctx.lineWidth = 7;
      ctx.strokeRect(-viewW, -bandH * 0.5, viewW * 2, bandH);

      // Divider energy bolt
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5, -bandH * 0.52, 10, bandH * 1.04);

      // ZERO-FLASHBACK: strictly read BOTH worn skins' ultimate.png (fallback ONLY to own skin sheet!)
      const pImg = actionSprites?.getHeroFrame(dc.phoebeSkinId, 'ultimate') ?? assets.skins[dc.phoebeSkinId];
      const rImg = actionSprites?.getHeroFrame(dc.phrolovaSkinId, 'ultimate') ?? assets.skins[dc.phrolovaSkinId];
      const ph = 290 * (0.85 + slide * 0.22);
      const pw = ph * (pImg.width / Math.max(1, pImg.height));
      const rh = 290 * (0.85 + slide * 0.22);
      const rw = rh * (rImg.width / Math.max(1, rImg.height));
      ctx.drawImage(pImg, -190 - pw * 0.55, -ph * 0.52, pw, ph);
      ctx.drawImage(rImg, 190 - rw * 0.45, -rh * 0.52, rw, rh);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 40px "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.strokeStyle = '#18050d';
      ctx.lineWidth = 8;
      const title = dc.isCoopOverload ? '超载 · 圣光与终末双倍核爆!!' : '圣光与终末 · 交响核爆';
      ctx.strokeText(title, 0, -14);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(title, 0, -14);
      ctx.font = '900 18px "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(dc.isCoopOverload ? 'CO-OP OVERLOAD ×200%' : 'DUAL RESONANCE FINALE', 0, 28);
      ctx.restore();
    }
  }
}
