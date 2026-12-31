export type ParticleShape = 'circle' | 'spark' | 'petal' | 'note' | 'ring' | 'flame' | 'heart' | 'star';

export interface Particle {
  active: boolean;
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

export class ParticleSystem {
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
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
  private activeParticleCap = 480;
  private ambientPetalCap = 65;
  private readonly maxTexts = 85;
  private poolCursor = 0;

  public setMobilePerf(isMobile: boolean): void {
    // 55% particle budget on mobile for rock-solid 60fps without thermal throttling!
    this.activeParticleCap = isMobile ? Math.round(this.maxParticles * 0.55) : this.maxParticles;
    this.ambientPetalCap = isMobile ? Math.round(65 * 0.55) : 65;
    if (this.poolCursor >= this.activeParticleCap) this.poolCursor = 0;
  }

  constructor(worldW: number, worldH: number) {
    // Pre-allocate fixed particle object pool (zero GC churn on Liberation/explosions!)
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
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
      });
    }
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
        color:
          kind === 'lily' ? '#d9485a' : kind === 'sparkle' ? '#ffe082' : '#ffbfd0',
        phase: Math.random() * Math.PI * 2,
        kind,
      });
    }
  }

  clear(): void {
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles[i].active = false;
    }
    this.poolCursor = 0;
    this.floatingTexts.length = 0;
  }

  emit(p: Omit<Particle, 'life' | 'active'>): void {
    const slot = this.particles[this.poolCursor];
    this.poolCursor = (this.poolCursor + 1) % this.activeParticleCap;
    slot.active = true;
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
    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = sMin + Math.random() * (sMax - sMin);
      const life = lMin + Math.random() * (lMax - lMin);
      const size = szMin + Math.random() * (szMax - szMin);
      this.emit({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size,
        endSize: opts.shape === 'ring' ? size * 3.5 : 0.5,
        color: opts.colors[i % opts.colors.length],
        alpha: 1,
        maxLife: life,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 8,
        gravity: opts.gravity ?? 0,
        drag: 0.92,
        shape: opts.shape ?? 'circle',
      });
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
    for (let i = 0; i < capped; i++) {
      const ang = dirAngle + (Math.random() - 0.5) * spreadRad * 2;
      const spd = 160 + Math.random() * 240;
      const life = 0.2 + Math.random() * 0.24;
      this.emit({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 5,
        endSize: 0.5,
        color: colors[i % colors.length],
        alpha: 1,
        maxLife: life,
        rotation: ang,
        rotSpeed: 0,
        gravity: 0,
        drag: 0.88,
        shape,
      });
    }
  }

  ring(x: number, y: number, startRadius: number, endRadius: number, color: string, life = 0.42): void {
    this.emit({
      x,
      y,
      vx: 0,
      vy: 0,
      size: startRadius,
      endSize: endRadius,
      color,
      alpha: 0.92,
      maxLife: life,
      rotation: 0,
      rotSpeed: 0,
      gravity: 0,
      drag: 1,
      shape: 'ring',
    });
  }

  spawnDamage(x: number, y: number, amount: number | string, opts?: { crit?: boolean; color?: string; size?: number }): void {
    if (this.floatingTexts.length >= this.maxTexts) {
      this.floatingTexts.shift();
    }
    const crit = Boolean(opts?.crit);
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y - 10 + (Math.random() - 0.5) * 8,
      vy: crit ? -96 : -68,
      text: typeof amount === 'number' ? String(Math.round(amount)) : amount,
      color: opts?.color ?? (crit ? '#ffdf4d' : '#fffdf5'),
      stroke: crit ? '#b82538' : '#4d362c',
      size: opts?.size ?? (crit ? 26 : 18),
      life: crit ? 0.85 : 0.65,
      maxLife: crit ? 0.85 : 0.65,
      crit,
    });
  }

  update(dt: number, worldW: number, worldH: number, timeSec: number): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const dPow = Math.pow(p.drag, dt * 60);
      p.vx *= dPow;
      p.vy *= dPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.92, dt * 60);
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
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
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

  renderAmbientPetals(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number): void {
    const pad = 40;
    const lim = Math.min(this.ambientPetals.length, this.ambientPetalCap);
    for (let i = 0; i < lim; i++) {
      const pt = this.ambientPetals[i];
      if (pt.x < camX - pad || pt.x > camX + viewW + pad || pt.y < camY - pad || pt.y > camY + viewH + pad) {
        continue;
      }
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = pt.kind === 'sparkle' ? 0.72 : 0.78;
      ctx.fillStyle = pt.color;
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
      ctx.restore();
    }
  }

  renderTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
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
