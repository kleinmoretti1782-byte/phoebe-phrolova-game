import { TETHER_TAUT_MAX, TETHER_TAUT_MIN, TETHER_YANK_DIST } from './types';
import type { CharacterEntity } from './Entities';

export type TetherState = 'relaxed' | 'taut' | 'danger' | 'overdrive';

export interface TetherUpdateResult {
  dist: number;
  state: TetherState;
  yanked: boolean;
  yankStartX: number;
  yankStartY: number;
  yankEndX: number;
  yankEndY: number;
}

/**
 * Dual-character rubber-band tether physics ("Emotion Resonance String").
 *
 * - Phrolova trails behind Phoebe using damped spring physics, subtly pulled
 *   toward the player's cursor so aiming feels tactile and expressive.
 * - Between 120px and 260px: TAUT RESONANCE (slicing enemies continuously!).
 * - Beyond 320px: FORCED YANK-BACK (elastic snap with collision knockback & banter!).
 */
export class TetherPhysics {
  public vibAmp = 0;
  public vibPhase = 0;
  public yankCooldown = 0;
  public yankAnimTimer = 0;
  public dist = 140;
  public state: TetherState = 'taut';

  reset(): void {
    this.vibAmp = 0;
    this.vibPhase = 0;
    this.yankCooldown = 0;
    this.yankAnimTimer = 0;
    this.dist = 140;
    this.state = 'taut';
  }

  update(
    dt: number,
    phoebe: CharacterEntity,
    phrolova: CharacterEntity,
    mouseWorldX: number,
    mouseWorldY: number,
    overdriveActive: boolean
  ): TetherUpdateResult {
    this.vibPhase += dt * (overdriveActive ? 42 : 24);
    this.vibAmp *= Math.pow(0.86, dt * 60);
    if (this.yankCooldown > 0) this.yankCooldown -= dt;
    if (this.yankAnimTimer > 0) this.yankAnimTimer -= dt;

    // Subtle mouse lead offset so Phrolova dances gracefully around the cursor vector
    const aimDx = mouseWorldX - phoebe.x;
    const aimDy = mouseWorldY - phoebe.y;
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    const leadX = (aimDx / aimLen) * Math.min(92, aimLen * 0.25);
    const leadY = (aimDy / aimLen) * Math.min(92, aimLen * 0.25);

    // Desired rest offset keeps Phrolova floating comfortably ~155px from Phoebe
    const targetX = phoebe.x - leadX * 0.55 + Math.cos(this.vibPhase * 0.04) * 14;
    const targetY = phoebe.y - leadY * 0.55 + 24;

    const toTx = targetX - phrolova.x;
    const toTy = targetY - phrolova.y;

    // Keep natural minimum separation so their sprites don't stack awkwardly
    const curDx = phoebe.x - phrolova.x;
    const curDy = phoebe.y - phrolova.y;
    const curDist = Math.hypot(curDx, curDy) || 1;

    // Elastic follow: slightly looser when Phoebe sprints so players can deliberately stretch the string!
    const stiffness = phoebe.dashTimer > 0 ? 1.8 : overdriveActive ? 4.4 : 2.85;
    const damping = 5.4;

    let ax = toTx * stiffness;
    let ay = toTy * stiffness;

    if (curDist < 95) {
      const push = (95 - curDist) * 12;
      ax -= (curDx / curDist) * push;
      ay -= (curDy / curDist) * push;
    }

    phrolova.vx += (ax - phrolova.vx * damping) * dt;
    phrolova.vy += (ay - phrolova.vy * damping) * dt;
    phrolova.x += phrolova.vx * dt;
    phrolova.y += phrolova.vy * dt;

    // Recompute actual tether distance
    const dx = phoebe.x - phrolova.x;
    const dy = phoebe.y - phrolova.y;
    this.dist = Math.hypot(dx, dy);

    let yanked = false;
    let yankStartX = phoebe.x;
    let yankStartY = phoebe.y;
    let yankEndX = phoebe.x;
    let yankEndY = phoebe.y;

    if (overdriveActive) {
      this.state = 'overdrive';
      this.vibAmp = Math.max(this.vibAmp, 10);
      // Gently keep tether inside optimal beam range during Overdrive
      if (this.dist > TETHER_YANK_DIST + 40) {
        const pullRatio = (TETHER_YANK_DIST - 60) / this.dist;
        phoebe.x = phrolova.x + dx * pullRatio;
        phoebe.y = phrolova.y + dy * pullRatio;
        this.dist = TETHER_YANK_DIST - 60;
      }
    } else if (this.dist > TETHER_YANK_DIST && this.yankCooldown <= 0) {
      // FORCED YANK-BACK!
      yanked = true;
      yankStartX = phoebe.x;
      yankStartY = phoebe.y;
      const nx = dx / (this.dist || 1);
      const ny = dy / (this.dist || 1);
      const snapDist = 115;
      phoebe.x = phrolova.x + nx * snapDist;
      phoebe.y = phrolova.y + ny * snapDist;
      phoebe.vx = -nx * 360;
      phoebe.vy = -ny * 360;
      phoebe.invulnTimer = Math.max(phoebe.invulnTimer, 0.32);
      yankEndX = phoebe.x;
      yankEndY = phoebe.y;
      this.dist = snapDist;
      this.yankCooldown = 1.4;
      this.yankAnimTimer = 0.55;
      this.vibAmp = 22;
      this.state = 'taut';
    } else if (this.dist > TETHER_TAUT_MAX) {
      this.state = 'danger';
      this.vibAmp = Math.max(this.vibAmp, 7 + ((this.dist - TETHER_TAUT_MAX) / 60) * 6);
    } else if (this.dist >= TETHER_TAUT_MIN) {
      this.state = 'taut';
      this.vibAmp = Math.max(this.vibAmp, 3.5);
    } else {
      this.state = 'relaxed';
    }

    return {
      dist: this.dist,
      state: this.state,
      yanked,
      yankStartX,
      yankStartY,
      yankEndX,
      yankEndY,
    };
  }
}
