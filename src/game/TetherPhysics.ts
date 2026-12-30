import { TETHER_TAUT_MAX, TETHER_TAUT_MIN, TETHER_YANK_DIST } from './types';
import type { CharacterEntity } from './Entities';

export type TetherState = 'relaxed' | 'taut' | 'danger' | 'overdrive' | 'slingshot';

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
 * Dual-character Emotion Resonance String physics (v2.0).
 * - Normal mode: damped rubber-band follow with cursor micro-lead.
 * - Slingshot Charge mode (holding Right Click): Phrolova plants her feet in place
 *   while the string stretches bright glowing crimson, storing launch tension!
 * - Slingshot Launch / Overdrive: suppresses auto yank-back so aggressive throws feel great!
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
    overdriveActive: boolean,
    slingshotCharging: boolean,
    slingshotChargeRatio: number,
    maxYankDist = TETHER_YANK_DIST
  ): TetherUpdateResult {
    this.vibPhase += dt * (overdriveActive ? 42 : slingshotCharging ? 56 : 24);
    this.vibAmp *= Math.pow(0.86, dt * 60);
    if (this.yankCooldown > 0) this.yankCooldown -= dt;
    if (this.yankAnimTimer > 0) this.yankAnimTimer -= dt;

    if (slingshotCharging) {
      // Phrolova anchors stubbornly in place to serve as the slingshot post!
      phrolova.vx *= Math.pow(0.75, dt * 60);
      phrolova.vy *= Math.pow(0.75, dt * 60);
      phrolova.x += phrolova.vx * dt;
      phrolova.y += phrolova.vy * dt;
    } else {
      const aimDx = mouseWorldX - phoebe.x;
      const aimDy = mouseWorldY - phoebe.y;
      const aimLen = Math.hypot(aimDx, aimDy) || 1;
      const leadX = (aimDx / aimLen) * Math.min(96, aimLen * 0.25);
      const leadY = (aimDy / aimLen) * Math.min(96, aimLen * 0.25);

      const targetX = phoebe.x - leadX * 0.55 + Math.cos(this.vibPhase * 0.04) * 14;
      const targetY = phoebe.y - leadY * 0.55 + 24;
      const toTx = targetX - phrolova.x;
      const toTy = targetY - phrolova.y;

      const curDx = phoebe.x - phrolova.x;
      const curDy = phoebe.y - phrolova.y;
      const curDist = Math.hypot(curDx, curDy) || 1;

      // Looser elasticity during Phoebe dash/slingshot so players can swing wide Lassos!
      const stiffness =
        phoebe.slingshotTimer > 0 ? 1.1 : phoebe.dashTimer > 0 ? 1.65 : overdriveActive ? 4.4 : 2.65;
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
    }

    const dx = phoebe.x - phrolova.x;
    const dy = phoebe.y - phrolova.y;
    this.dist = Math.hypot(dx, dy);

    let yanked = false;
    let yankStartX = phoebe.x;
    let yankStartY = phoebe.y;
    let yankEndX = phoebe.x;
    let yankEndY = phoebe.y;

    if (slingshotCharging) {
      this.state = 'slingshot';
      this.vibAmp = Math.max(this.vibAmp, 5 + slingshotChargeRatio * 14);
      // Keep tether comfortably pullable up to maxYankDist + 90 during slingshot
      const limit = maxYankDist + 90;
      if (this.dist > limit) {
        const pullRatio = limit / this.dist;
        phoebe.x = phrolova.x + dx * pullRatio;
        phoebe.y = phrolova.y + dy * pullRatio;
        this.dist = limit;
      }
    } else if (phoebe.slingshotTimer > 0) {
      this.state = 'overdrive';
      this.vibAmp = Math.max(this.vibAmp, 14);
    } else if (overdriveActive) {
      this.state = 'overdrive';
      this.vibAmp = Math.max(this.vibAmp, 10);
      if (this.dist > maxYankDist + 70) {
        const pullRatio = (maxYankDist - 40) / this.dist;
        phoebe.x = phrolova.x + dx * pullRatio;
        phoebe.y = phrolova.y + dy * pullRatio;
        this.dist = maxYankDist - 40;
      }
    } else if (this.dist > maxYankDist && this.yankCooldown <= 0) {
      yanked = true;
      yankStartX = phoebe.x;
      yankStartY = phoebe.y;
      const nx = dx / (this.dist || 1);
      const ny = dy / (this.dist || 1);
      const snapDist = 118;
      phoebe.x = phrolova.x + nx * snapDist;
      phoebe.y = phrolova.y + ny * snapDist;
      phoebe.vx = -nx * 360;
      phoebe.vy = -ny * 360;
      phoebe.invulnTimer = Math.max(phoebe.invulnTimer, 0.3);
      yankEndX = phoebe.x;
      yankEndY = phoebe.y;
      this.dist = snapDist;
      this.yankCooldown = 1.45;
      this.yankAnimTimer = 0.55;
      this.vibAmp = 22;
      this.state = 'taut';
    } else if (this.dist > TETHER_TAUT_MAX) {
      this.state = 'danger';
      this.vibAmp = Math.max(this.vibAmp, 7 + ((this.dist - TETHER_TAUT_MAX) / 80) * 6);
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
