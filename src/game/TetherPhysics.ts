import type { CharacterEntity } from './Entities';

/**
 * Dual-character AI Partner follow physics:
 * The active leader is controlled by WASD; the off-field partner floats gracefully
 * nearby in sync, maintaining a soft golden-crimson resonance bond line.
 */
export class TetherPhysics {
  public vibPhase = 0;
  public dist = 120;

  reset(): void {
    this.vibPhase = 0;
    this.dist = 120;
  }

  update(
    dt: number,
    leader: CharacterEntity,
    partner: CharacterEntity,
    mouseWorldX: number,
    mouseWorldY: number
  ): void {
    this.vibPhase += dt * 16;
    const aimDx = mouseWorldX - leader.x;
    const aimDy = mouseWorldY - leader.y;
    const len = Math.hypot(aimDx, aimDy) || 1;
    const offsetX = (-aimDx / len) * 68 + Math.cos(this.vibPhase * 0.14) * 28;
    const offsetY = (-aimDy / len) * 68 + 26 + Math.sin(this.vibPhase * 0.12) * 18;

    const tx = leader.x + offsetX;
    const ty = leader.y + offsetY;
    partner.vx += ((tx - partner.x) * 4.5 - partner.vx * 5.8) * dt;
    partner.vy += ((ty - partner.y) * 4.5 - partner.vy * 5.8) * dt;
    partner.x += partner.vx * dt;
    partner.y += partner.vy * dt;

    this.dist = Math.hypot(leader.x - partner.x, leader.y - partner.y);
  }
}
