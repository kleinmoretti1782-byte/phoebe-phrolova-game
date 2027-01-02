export type ImpactFrameStyle = 'bw' | 'gold_crimson' | 'cyan_white';

export interface ScreenRipple {
  nx: number; // normalized 0..1 screen X
  ny: number; // normalized 0..1 screen Y
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

/**
 * Console-grade camera director: spring-damped zoom punch, directional impulse
 * shake, hitstop timing, impact frames, chromatic aberration pulses, comic speed
 * lines, and screen-space radial ripples.
 */
export class CameraDirector {
  // Spring-damped zoom
  public zoom = 1;
  private zoomVel = 0;
  private targetZoom = 1;

  // Directional + ambient shake
  public shakeX = 0;
  public shakeY = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;
  public shakeIntensity = 0;
  public shakeTimer = 0;
  private trauma = 0;
  private impulseX = 0;
  private impulseY = 0;

  // Hitstop & Layered Hitstop (v3.3 M2: freezes only attacker + targets while VFX/particles flow!)
  public hitstopTimer = 0;
  public entityFreezeTimer = 0;
  public timeScale = 1;

  // Impact frames (counted in rendered frames so 2-3 frames always flash cleanly)
  public impactFramesLeft = 0;
  public impactFrames = 0;
  public impactStyle: ImpactFrameStyle = 'bw';

  // Chromatic aberration & speed lines
  public chromaticAberration = 0;
  public chromaStrength = 0;
  public chromaTimer = 0;
  private chromaMax = 0.01;
  public speedLinesAlpha = 0;
  public speedLinesColor = '#ffffff';

  // Screen-space shockwave ripples
  public ripples: ScreenRipple[] = [];

  reset(domTargets: Array<HTMLElement | null> = []): void {
    this.zoom = 1;
    this.zoomVel = 0;
    this.targetZoom = 1;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.trauma = 0;
    this.impulseX = 0;
    this.impulseY = 0;
    this.hitstopTimer = 0;
    this.entityFreezeTimer = 0;
    this.timeScale = 1;
    this.impactFramesLeft = 0;
    this.impactFrames = 0;
    this.chromaticAberration = 0;
    this.chromaStrength = 0;
    this.chromaTimer = 0;
    this.speedLinesAlpha = 0;
    this.ripples.length = 0;
    for (const el of domTargets) {
      if (!el) continue;
      if (el.style.transform) el.style.transform = '';
      el.classList.remove('shake', 'screen-shake', 'animate-shake');
    }
  }

  freeze(durationSec: number): void {
    // Route brief combat freezes (<=0.085s) through Layered Hitstop so particles & VFX stay silky 60fps!
    if (durationSec <= 0.085) {
      this.entityFreezeTimer = Math.max(this.entityFreezeTimer, durationSec);
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
    }
  }

  /** Layered Hitstop: freezes ONLY attacker & struck enemies for 3~5 frames while particles/petals keep moving! */
  layeredFreeze(frames = 4): void {
    this.entityFreezeTimer = Math.max(this.entityFreezeTimer, frames / 60);
  }

  isEntityFrozen(): boolean {
    return this.entityFreezeTimer > 0;
  }

  addShake(mag: number, dirX = 0, dirY = 0): void {
    this.trauma = Math.min(28, Math.max(this.trauma, mag));
    this.shakeIntensity = this.trauma;
    this.shakeTimer = Math.max(this.shakeTimer, Math.min(0.65, mag * 0.032));
    if (dirX !== 0 || dirY !== 0) {
      const len = Math.hypot(dirX, dirY) || 1;
      this.impulseX += (dirX / len) * mag * 1.1;
      this.impulseY += (dirY / len) * mag * 1.1;
    }
  }

  /** Caps lingering shake so a death blow only pulses briefly (<=0.3s) before hard reset. */
  clampForDeath(maxSec = 0.3): void {
    this.hitstopTimer = 0;
    this.entityFreezeTimer = 0;
    this.impactFramesLeft = 0;
    this.impactFrames = 0;
    this.chromaTimer = Math.min(this.chromaTimer, maxSec);
    this.speedLinesAlpha = 0;
    this.trauma = Math.min(this.trauma, 10);
    this.shakeIntensity = this.trauma;
    this.shakeTimer = Math.min(Math.max(this.shakeTimer, 0.24), maxSec);
  }

  punchZoom(delta: number, velocity = 0): void {
    this.zoom = Math.max(0.92, Math.min(1.18, this.zoom + delta));
    this.zoomVel += velocity;
  }

  setTargetZoom(z: number): void {
    this.targetZoom = Math.max(0.94, Math.min(1.12, z));
  }

  triggerImpactFrame(style: ImpactFrameStyle, frames = 2): void {
    this.impactStyle = style;
    this.impactFramesLeft = Math.max(this.impactFramesLeft, frames);
    this.impactFrames = this.impactFramesLeft;
  }

  triggerChromatic(strength: number, durationSec = 0.22): void {
    this.chromaStrength = Math.max(this.chromaStrength, strength);
    this.chromaticAberration = this.chromaStrength;
    this.chromaTimer = Math.max(this.chromaTimer, durationSec);
    this.chromaMax = Math.max(0.01, this.chromaTimer);
  }

  triggerSpeedLines(alpha = 0.85, color = '#ffffff'): void {
    this.speedLinesAlpha = Math.max(this.speedLinesAlpha, alpha);
    this.speedLinesColor = color;
  }

  addScreenRipple(nx: number, ny: number, maxRadius: number, color: string, life = 0.42, lineWidth = 8): void {
    if (this.ripples.length > 8) this.ripples.shift();
    this.ripples.push({ nx, ny, radius: 12, maxRadius, life, maxLife: life, color, lineWidth });
  }

  /**
   * Call once per fixed simulation step. Returns true if simulation is frozen in hitstop.
   */
  update(dt: number, allowShake: boolean): boolean {
    // Spring-damper zoom ALWAYS runs slightly even on hitstop exit for snappy feel
    const k = 155;
    const damp = 17;
    const force = (this.targetZoom - this.zoom) * k - this.zoomVel * damp;
    this.zoomVel += force * dt;
    this.zoom += this.zoomVel * dt;

    // Chromatic aberration decay
    if (this.chromaTimer > 0) {
      this.chromaTimer = Math.max(0, this.chromaTimer - dt);
      if (this.chromaTimer === 0) {
        this.chromaStrength = 0;
        this.chromaticAberration = 0;
      }
    }

    // Speed lines decay
    if (this.speedLinesAlpha > 0) {
      this.speedLinesAlpha = Math.max(0, this.speedLinesAlpha - dt * 2.6);
    }

    // Screen-space ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.ripples.splice(i, 1);
      } else {
        const t = 1 - r.life / r.maxLife;
        r.radius = r.maxRadius * (1 - Math.pow(1 - t, 3));
      }
    }

    // Shake decay
    this.trauma *= Math.pow(0.82, dt * 60);
    this.impulseX *= Math.pow(0.76, dt * 60);
    this.impulseY *= Math.pow(0.76, dt * 60);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.trauma < 0.15 || (this.shakeTimer <= 0 && Math.abs(this.impulseX) < 0.1 && Math.abs(this.impulseY) < 0.1)) {
      this.trauma = 0;
      this.impulseX = 0;
      this.impulseY = 0;
      this.shakeTimer = 0;
    }
    this.shakeIntensity = this.trauma;

    if (allowShake && this.trauma > 0) {
      const jitterX = (Math.random() - 0.5) * 2 * this.trauma;
      const jitterY = (Math.random() - 0.5) * 2 * this.trauma;
      this.shakeX = jitterX + this.impulseX;
      this.shakeY = jitterY + this.impulseY;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
    this.shakeOffsetX = this.shakeX;
    this.shakeOffsetY = this.shakeY;

    if (this.entityFreezeTimer > 0) {
      this.entityFreezeTimer = Math.max(0, this.entityFreezeTimer - dt);
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return true;
    }
    return false;
  }

  getActiveChroma(): number {
    if (this.chromaTimer <= 0) return 0;
    return this.chromaStrength * (this.chromaTimer / this.chromaMax);
  }

  consumeImpactFrame(): ImpactFrameStyle | null {
    if (this.impactFramesLeft <= 0) return null;
    this.impactFramesLeft--;
    this.impactFrames = this.impactFramesLeft;
    return this.impactStyle;
  }
}
