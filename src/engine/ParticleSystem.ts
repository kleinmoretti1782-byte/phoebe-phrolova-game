import { ObjectPool, type PoolSnapshot } from './ObjectPool';
import type { MapSurfaceKind, MapWeatherKind } from '../game/MapRegistry';

export type ParticleShape = 'circle' | 'spark' | 'petal' | 'note' | 'ring' | 'flame' | 'heart' | 'star';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  rotSpeed: number;
  gravity: number;
  drag: number;
  shape: ParticleShape;
  screenSpace?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  maxLife: number;
  crit: boolean;
}

/**
 * Engine 2.0 Zero-GC Particle & Damage Text System.
 * Backed by pre-allocated `ObjectPool<Particle>` and `ObjectPool<FloatingText>`
 * with O(1) Swap-and-Pop recycling (ZERO `.splice()` / `.shift()` / per-hit objects).
 */
export class ParticleSystem {
  public readonly particlePool: ObjectPool<Particle>;
  public readonly textPool: ObjectPool<FloatingText>;

  public ambientPetals: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    rot: number;
    rotSpeed: number;
    color: string;
    phase: number;
    kind: 'sakura' | 'lily' | 'sparkle';
  }> = [];

  private readonly maxParticles = 480;
  private readonly maxTexts = 96;
  private ambientPetalCap = 65;

  public get particles(): Particle[] {
    return this.particlePool.active;
  }

  public get floatingTexts(): FloatingText[] {
    return this.textPool.active;
  }

  public setMobilePerf(isMobile: boolean): void {
    // 55% particle & text budget on mobile for rock-solid 60fps without thermal throttling!
    this.particlePool.setMaxCap(isMobile ? Math.round(this.maxParticles * 0.55) : this.maxParticles);
    this.textPool.setMaxCap(isMobile ? Math.round(this.maxTexts * 0.65) : this.maxTexts);
    this.ambientPetalCap = isMobile ? Math.round(65 * 0.55) : 65;
  }

  constructor(worldW: number, worldH: number) {
    this.particlePool = new ObjectPool<Particle>(
      'particles',
      this.maxParticles,
      () => ({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0,
        endSize: 0,
        color: '#fff',
        alpha: 0,
        life: 0,
        maxLife: 1,
        rotation: 0,
        rotSpeed: 0,
        gravity: 0,
        drag: 0.92,
        shape: 'circle',
      }),
      undefined,
      this.maxParticles
    );

    this.textPool = new ObjectPool<FloatingText>(
      'floating_texts',
      this.maxTexts,
      () => ({
        x: 0,
        y: 0,
        vy: 0,
        text: '',
        color: '#fffdf5',
        stroke: '#4d362c',
        size: 18,
        life: 0,
        maxLife: 0.65,
        crit: false,
      }),
      undefined,
      this.maxTexts
    );

    // Seed drifting cherry blossoms & crimson spider lily petals across the meadow
    for (let i = 0; i < 65; i++) {
      const kind = i % 5 === 0 ? 'lily' : i % 7 === 0 ? 'sparkle' : 'sakura';
      this.ambientPetals.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        vx: 14 + Math.random() * 20,
        vy: 18 + Math.random() * 22,
        size: kind === 'sparkle' ? 4 + Math.random() * 4 : 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.4,
        color: kind === 'lily' ? '#d9485a' : kind === 'sparkle' ? '#ffe082' : '#ffbfd0',
        phase: Math.random() * Math.PI * 2,
        kind,
      });
    }
  }

  public getPoolSnapshots(): PoolSnapshot[] {
    return [this.particlePool.getSnapshot(), this.textPool.getSnapshot()];
  }

  clear(): void {
    this.particlePool.releaseAll();
    this.textPool.releaseAll();
  }

  emit(p: Omit<Particle, 'life'>): void {
    const slot = this.particlePool.acquire();
    slot.x = p.x;
    slot.y = p.y;
    slot.vx = p.vx;
    slot.vy = p.vy;
    slot.size = p.size;
    slot.endSize = p.endSize;
    slot.color = p.color;
    slot.alpha = p.alpha;
    slot.life = p.maxLife;
    slot.maxLife = p.maxLife;
    slot.rotation = p.rotation;
    slot.rotSpeed = p.rotSpeed;
    slot.gravity = p.gravity;
    slot.drag = p.drag;
    slot.shape = p.shape;
    slot.screenSpace = p.screenSpace;
  }

  burst(
    x: number,
    y: number,
    count: number,
    opts: {
      colors: string[];
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      shape?: ParticleShape;
      gravity?: number;
    }
  ): void {
    const capped = Math.min(count, 24);
    const sMin = opts.speedMin ?? 50;
    const sMax = opts.speedMax ?? 210;
    const szMin = opts.sizeMin ?? 4;
    const szMax = opts.sizeMax ?? 9;
    const lMin = opts.lifeMin ?? 0.25;
    const lMax = opts.lifeMax ?? 0.6;
    const shape = opts.shape ?? 'circle';
    const gravity = opts.gravity ?? 0;
    const cols = opts.colors;
    const colLen = cols.length;

    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = sMin + Math.random() * (sMax - sMin);
      const life = lMin + Math.random() * (lMax - lMin);
      const size = szMin + Math.random() * (szMax - szMin);
      const slot = this.particlePool.acquire();
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd;
      slot.size = size;
      slot.endSize = shape === 'ring' ? size * 3.5 : 0.5;
      slot.color = cols[i % colLen];
      slot.alpha = 1;
      slot.life = life;
      slot.maxLife = life;
      slot.rotation = Math.random() * Math.PI * 2;
      slot.rotSpeed = (Math.random() - 0.5) * 8;
      slot.gravity = gravity;
      slot.drag = 0.92;
      slot.shape = shape;
      slot.screenSpace = false;
    }
  }

  burstDirectional(
    x: number,
    y: number,
    dirAngle: number,
    count: number,
    colors: string[],
    spreadRad = 0.68,
    shape: ParticleShape = 'spark'
  ): void {
    const capped = Math.min(count, 16);
    const colLen = colors.length;
    for (let i = 0; i < capped; i++) {
      const ang = dirAngle + (Math.random() - 0.5) * spreadRad * 2;
      const spd = 160 + Math.random() * 240;
      const life = 0.2 + Math.random() * 0.24;
      const slot = this.particlePool.acquire();
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd;
      slot.size = 5 + Math.random() * 5;
      slot.endSize = 0.5;
      slot.color = colors[i % colLen];
      slot.alpha = 1;
      slot.life = life;
      slot.maxLife = life;
      slot.rotation = ang;
      slot.rotSpeed = 0;
      slot.gravity = 0;
      slot.drag = 0.88;
      slot.shape = shape;
      slot.screenSpace = false;
    }
  }

  /** VFX 4.0: Terrain-aware dash / broom-glide surface kickup (100% pooled!). */
  emitSurfaceKickup(x: number, y: number, moveAngle: number, surface: MapSurfaceKind, count = 3): void {
    const backAng = moveAngle + Math.PI;
    for (let i = 0; i < count; i++) {
      const slot = this.particlePool.acquire();
      const ang = backAng + (Math.random() - 0.5) * 1.15;
      const spd = 48 + Math.random() * 115;
      slot.x = x + (Math.random() - 0.5) * 16;
      slot.y = y + 8 + (Math.random() - 0.5) * 6;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd - 26;
      slot.rotation = Math.random() * Math.PI * 2;
      slot.rotSpeed = (Math.random() - 0.5) * 9;
      slot.drag = 0.9;
      slot.alpha = 0.92;
      slot.screenSpace = false;

      if (surface === 'snow') {
        slot.color = i % 2 === 0 ? '#ffffff' : '#bae6fd';
        slot.shape = 'circle';
        slot.size = 4.5 + Math.random() * 3.5;
        slot.endSize = 0.8;
        slot.gravity = 90;
        slot.life = 0.44;
      } else if (surface === 'starfield') {
        slot.color = i % 2 === 0 ? '#38bdf8' : '#c084fc';
        slot.shape = 'star';
        slot.size = 4.5 + Math.random() * 3;
        slot.endSize = 0.4;
        slot.gravity = -35;
        slot.life = 0.52;
      } else if (surface === 'stone_gold') {
        slot.color = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb7185' : '#38bdf8';
        slot.shape = 'petal';
        slot.size = 5 + Math.random() * 3;
        slot.endSize = 1;
        slot.gravity = 70;
        slot.life = 0.48;
      } else if (surface === 'ash') {
        slot.color = i % 2 === 0 ? '#fb923c' : '#fde047';
        slot.shape = 'spark';
        slot.size = 4 + Math.random() * 3;
        slot.endSize = 0.5;
        slot.gravity = -45;
        slot.life = 0.4;
      } else if (surface === 'velvet') {
        slot.color = i % 2 === 0 ? '#ff2a55' : '#fda4af';
        slot.shape = 'petal';
        slot.size = 5 + Math.random() * 3;
        slot.endSize = 0.8;
        slot.gravity = 30;
        slot.life = 0.5;
      } else {
        // Grass meadow: kicked-up green leaves & clover sparkles
        slot.color = i % 2 === 0 ? '#84cc16' : '#fef08a';
        slot.shape = 'petal';
        slot.size = 5 + Math.random() * 3;
        slot.endSize = 0.8;
        slot.gravity = 85;
        slot.life = 0.44;
      }
      slot.maxLife = slot.life;
    }
  }

  ring(x: number, y: number, startRadius: number, endRadius: number, color: string, life = 0.42): void {
    const slot = this.particlePool.acquire();
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = 0;
    slot.size = startRadius;
    slot.endSize = endRadius;
    slot.color = color;
    slot.alpha = 0.92;
    slot.life = life;
    slot.maxLife = life;
    slot.rotation = 0;
    slot.rotSpeed = 0;
    slot.gravity = 0;
    slot.drag = 1;
    slot.shape = 'ring';
    slot.screenSpace = false;
  }

  spawnDamage(x: number, y: number, amount: number | string, opts?: { crit?: boolean; color?: string; size?: number }): void {
    const crit = Boolean(opts?.crit);
    const ft = this.textPool.acquire();
    ft.x = x + (Math.random() - 0.5) * 20;
    ft.y = y - 10 + (Math.random() - 0.5) * 8;
    ft.vy = crit ? -96 : -68;
    ft.text = typeof amount === 'number' ? String(Math.round(amount)) : amount;
    ft.color = opts?.color ?? (crit ? '#ffdf4d' : '#fffdf5');
    ft.stroke = crit ? '#b82538' : '#4d362c';
    ft.size = opts?.size ?? (crit ? 26 : 18);
    ft.life = crit ? 0.85 : 0.65;
    ft.maxLife = ft.life;
    ft.crit = crit;
  }

  update(dt: number, worldW: number, worldH: number, timeSec: number): void {
    const pArr = this.particlePool.active;
    const dt60 = dt * 60;
    for (let i = pArr.length - 1; i >= 0; i--) {
      const p = pArr[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particlePool.releaseAt(i);
        continue;
      }
      const dPow = Math.pow(p.drag, dt60);
      p.vx *= dPow;
      p.vy *= dPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed * dt;
    }

    const tArr = this.textPool.active;
    const textDrag = Math.pow(0.92, dt60);
    for (let i = tArr.length - 1; i >= 0; i--) {
      const t = tArr[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.textPool.releaseAt(i);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= textDrag;
    }

    for (let i = 0; i < this.ambientPetals.length; i++) {
      const pt = this.ambientPetals[i];
      pt.x += (pt.vx + Math.sin(timeSec * 1.4 + pt.phase) * 14) * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.rotSpeed * dt;
      if (pt.x > worldW + 20) pt.x = -20;
      if (pt.y > worldH + 20) pt.y = -20;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const pArr = this.particlePool.active;
    for (let i = 0; i < pArr.length; i++) {
      const p = pArr[i];
      const t = 1 - p.life / p.maxLife;
      const curSize = p.size + (p.endSize - p.size) * t;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.02 || curSize <= 0.2) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - t));
        ctx.beginPath();
        ctx.arc(0, 0, curSize, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'star' || p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        const spikes = p.shape === 'star' ? 5 : 4;
        const inner = curSize * 0.42;
        for (let s = 0; s < spikes * 2; s++) {
          const r = s % 2 === 0 ? curSize : inner;
          const a = (s * Math.PI) / spikes;
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'petal') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, curSize * 1.1, curSize * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'note') {
        ctx.fillStyle = p.color;
        ctx.font = `bold ${Math.round(curSize * 2.2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 0, 0);
      } else if (p.shape === 'flame') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, curSize, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'heart') {
        ctx.fillStyle = p.color;
        const s = curSize * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, s);
        ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.7, -s * 1.2, 0, -s * 0.4);
        ctx.bezierCurveTo(s * 0.7, -s * 1.2, s * 1.4, -s * 0.1, 0, s);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, curSize, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  renderAmbientPetals(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    weather: MapWeatherKind = 'sunlit_petals'
  ): void {
    const pad = 48;
    const lim = Math.min(this.ambientPetals.length, this.ambientPetalCap);
    for (let i = 0; i < lim; i++) {
      const pt = this.ambientPetals[i];
      if (pt.x < camX - pad || pt.x > camX + viewW + pad || pt.y < camY - pad || pt.y > camY + viewH + pad) {
        continue;
      }
      ctx.save();
      ctx.translate(pt.x, pt.y);
      if (weather === 'blizzard_snow') {
        // Crisp diagonal blizzard snowflakes
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = i % 3 === 0 ? '#bae6fd' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-10, -6);
        ctx.stroke();
      } else if (weather === 'tethys_data') {
        // Floating vertical holographic Tethys data streams & cyan starlight
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#818cf8' : '#fde047';
        ctx.fillRect(-1.5, -pt.size * 2.1, 3, pt.size * 4.2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.5, -pt.size * 2.1, 3, 4);
      } else if (weather === 'carnival_confetti') {
        // Festive tumbling Rinascita carnival ribbons
        ctx.rotate(pt.rot * 1.4);
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = i % 4 === 0 ? '#fde047' : i % 4 === 1 ? '#fb7185' : i % 4 === 2 ? '#38bdf8' : '#c084fc';
        ctx.fillRect(-pt.size * 0.85, -pt.size * 0.3, pt.size * 1.7, pt.size * 0.6);
      } else if (weather === 'ember_ash') {
        ctx.rotate(pt.rot);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(pt.rot);
        ctx.globalAlpha = pt.kind === 'sparkle' ? 0.72 : 0.78;
        ctx.fillStyle = weather === 'crimson_moon' ? (i % 3 === 0 ? '#ff2a55' : '#fda4af') : pt.color;
        if (pt.kind === 'sparkle') {
          const s = pt.size;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const r = k % 2 === 0 ? s : s * 0.35;
            const a = (k * Math.PI) / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        } else if (pt.kind === 'lily') {
          ctx.beginPath();
          ctx.moveTo(0, -pt.size);
          ctx.quadraticCurveTo(pt.size * 0.7, 0, 0, pt.size);
          ctx.quadraticCurveTo(-pt.size * 0.25, 0, 0, -pt.size);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size, pt.size * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  renderTexts(ctx: CanvasRenderingContext2D): void {
    const tArr = this.textPool.active;
    if (tArr.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < tArr.length; i++) {
      const ft = tArr[i];
      const t = 1 - ft.life / ft.maxLife;
      const pop = t < 0.16 ? 0.75 + (t / 0.16) * 0.5 : 1.25 - Math.min(0.25, (t - 0.16) * 0.35);
      const alpha = t > 0.65 ? (1 - t) / 0.35 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${Math.round(ft.size * pop)}px "PingFang SC", "Microsoft YaHei UI", sans-serif`;
      ctx.lineWidth = ft.crit ? 5 : 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ft.stroke;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
