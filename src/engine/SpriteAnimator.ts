import type { FacingView } from '../game/types';

/**
 * Procedural Squash & Stretch + walk wobble + facing selector that brings
 * Phoebe's and Phrolova's crisp 3-view cutouts to life at 60fps.
 *
 * Note on sprite native orientation:
 * - phoebe_side.png faces RIGHT naturally -> flipX when moving left (vx < 0)
 * - phrolova_side.png faces LEFT naturally -> flipX when moving right (vx > 0)
 */
export interface SpriteAnimState {
  view: FacingView;
  flipX: boolean;
  scaleX: number;
  scaleY: number;
  tiltRad: number;
  hopY: number;
  walkPhase: number;
}

export class SpriteAnimator {
  public view: FacingView = 'front';
  public flipX = false;
  public walkPhase = 0;
  private squashTimer = 0;
  private squashX = 1;
  private squashY = 1;

  constructor(private readonly sideFacesRightNaturally: boolean) {}

  triggerSquash(sx: number, sy: number, duration = 0.22): void {
    this.squashX = sx;
    this.squashY = sy;
    this.squashTimer = duration;
  }

  update(dt: number, vx: number, vy: number, beatPhase: number, dashing = false): SpriteAnimState {
    const speed = Math.hypot(vx, vy);
    const moving = speed > 18;

    if (moving) {
      this.walkPhase += dt * (dashing ? 18 : 11.5);
      // Select 3-view angle based on dominant velocity axis with slight vertical bias
      if (Math.abs(vx) > Math.abs(vy) * 0.72) {
        this.view = 'side';
        this.flipX = this.sideFacesRightNaturally ? vx < 0 : vx > 0;
      } else if (vy < 0) {
        this.view = 'back';
        this.flipX = false;
      } else {
        this.view = 'front';
        this.flipX = false;
      }
    } else {
      // Gently breathe facing front when idle
      if (this.view === 'back') this.view = 'front';
    }

    let scaleX = 1;
    let scaleY = 1;
    let tiltRad = 0;
    let hopY = 0;

    if (moving) {
      const s = Math.sin(this.walkPhase);
      hopY = -Math.abs(s) * (dashing ? 10 : 7.5);
      tiltRad = Math.cos(this.walkPhase * 0.5) * (dashing ? 0.16 : 0.085);
      const strideStretch = 1 + Math.abs(s) * 0.055;
      scaleY = strideStretch;
      scaleX = 1 / strideStretch;
    } else {
      // Subtle idle breathing synced lightly to 124 BPM
      const breathe = Math.sin(beatPhase * Math.PI * 2) * 0.025;
      scaleY = 1 + breathe;
      scaleX = 1 - breathe * 0.7;
    }

    if (this.squashTimer > 0) {
      this.squashTimer = Math.max(0, this.squashTimer - dt);
      const k = Math.min(1, this.squashTimer / 0.22);
      scaleX *= 1 + (this.squashX - 1) * k;
      scaleY *= 1 + (this.squashY - 1) * k;
    }

    if (dashing) {
      scaleX *= 1.16;
      scaleY *= 0.88;
    }

    return {
      view: this.view,
      flipX: this.flipX,
      scaleX,
      scaleY,
      tiltRad,
      hopY,
      walkPhase: this.walkPhase,
    };
  }
}
