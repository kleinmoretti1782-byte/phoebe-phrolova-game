export type RumbleKind = 'light' | 'parry' | 'heavy' | 'overload';

export interface GamepadPollResult {
  connected: boolean;
  name: string | null;
  moveX: number;
  moveY: number;
  aimActive: boolean;
  aimAngle: number;
  attackDown: boolean;
  attackPressed: boolean;
  attackHeavyReleased: boolean;
  dodgePressed: boolean;
  glideActive: boolean;
  skillTap: boolean;
  skillDown: boolean;
  skillHoldTriggered: boolean;
  tacticalPressed: boolean;
  tacticalHeld: boolean;
  tacticalReleased: boolean;
  echoPressed: boolean;
  parryPressed: boolean;
  liberationPressed: boolean;
  dualUltPressed: boolean;
  grapplePressed: boolean;
  absorbPressed: boolean;
  rescueHeld: boolean;
  switchDir: 'prev' | 'next' | null;
  pausePressed: boolean;
  loadoutPressed: boolean;
}

interface HapticActuatorLike {
  playEffect?: (
    type: string,
    params: { startDelay: number; duration: number; weakMagnitude: number; strongMagnitude: number }
  ) => Promise<string> | void;
}

const RUMBLE_PROFILES: Record<RumbleKind, { duration: number; weak: number; strong: number }> = {
  light: { duration: 42, weak: 0.22, strong: 0.08 },
  parry: { duration: 135, weak: 0.65, strong: 0.78 },
  heavy: { duration: 190, weak: 0.75, strong: 0.92 },
  overload: { duration: 310, weak: 0.95, strong: 1.0 },
};

/**
 * Native Browser Gamepad API Manager (Xbox / PlayStation / Switch Pro plug-and-play)
 * + Dual-Rumble Haptic Feedback (`vibrationActuator.playEffect('dual-rumble')`).
 */
export class GamepadManager {
  private prevBtns = new Uint8Array(20);
  private attackHoldSec = 0;
  private dodgeHoldSec = 0;
  private skillHoldSec = 0;
  private skillHoldFired = false;
  private activePadIndex = -1;
  public connectedName: string | null = null;
  private lastAimAngle = 0;

  private readActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (this.activePadIndex >= 0) {
      const p = pads[this.activePadIndex];
      if (p && p.connected) return p;
    }
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        this.activePadIndex = i;
        this.connectedName = p.id.slice(0, 36);
        return p;
      }
    }
    this.activePadIndex = -1;
    this.connectedName = null;
    return null;
  }

  public poll(dt: number): GamepadPollResult {
    const empty: GamepadPollResult = {
      connected: false,
      name: null,
      moveX: 0,
      moveY: 0,
      aimActive: false,
      aimAngle: this.lastAimAngle,
      attackDown: false,
      attackPressed: false,
      attackHeavyReleased: false,
      dodgePressed: false,
      glideActive: false,
      skillTap: false,
      skillDown: false,
      skillHoldTriggered: false,
      tacticalPressed: false,
      tacticalHeld: false,
      tacticalReleased: false,
      echoPressed: false,
      parryPressed: false,
      liberationPressed: false,
      dualUltPressed: false,
      grapplePressed: false,
      absorbPressed: false,
      rescueHeld: false,
      switchDir: null,
      pausePressed: false,
      loadoutPressed: false,
    };

    const gp = this.readActiveGamepad();
    if (!gp) {
      this.prevBtns.fill(0);
      this.attackHoldSec = 0;
      this.dodgeHoldSec = 0;
      this.skillHoldSec = 0;
      this.skillHoldFired = false;
      return empty;
    }

    const btn = (idx: number): boolean => {
      const b = gp.buttons[idx];
      return Boolean(b && (b.pressed || b.value > 0.35));
    };
    const pressed = (idx: number): boolean => btn(idx) && this.prevBtns[idx] === 0;
    const released = (idx: number): boolean => !btn(idx) && this.prevBtns[idx] === 1;

    // Left stick move (deadzone 0.16)
    const rawLx = gp.axes[0] ?? 0;
    const rawLy = gp.axes[1] ?? 0;
    const lMag = Math.hypot(rawLx, rawLy);
    let moveX = 0;
    let moveY = 0;
    if (lMag > 0.16) {
      const scaled = Math.min(1, (lMag - 0.16) / 0.84);
      moveX = (rawLx / lMag) * scaled;
      moveY = (rawLy / lMag) * scaled;
    }

    // Right stick aim (deadzone 0.22)
    const rawRx = gp.axes[2] ?? 0;
    const rawRy = gp.axes[3] ?? 0;
    const aimActive = Math.hypot(rawRx, rawRy) > 0.22;
    if (aimActive) {
      this.lastAimAngle = Math.atan2(rawRy, rawRx);
    }

    // A/× (0) Attack & Hold Heavy
    const aDown = btn(0);
    const attackPressed = pressed(0);
    let attackHeavyReleased = false;
    if (aDown) {
      this.attackHoldSec += dt;
    } else if (released(0)) {
      if (this.attackHoldSec >= 0.34) attackHeavyReleased = true;
      this.attackHoldSec = 0;
    }

    // B/○ (1) Dodge & Hold Glide
    const bDown = btn(1);
    const dodgePressed = pressed(1);
    if (bDown) this.dodgeHoldSec += dt;
    else this.dodgeHoldSec = 0;
    const glideActive = bDown && this.dodgeHoldSec >= 0.18;

    // X/□ (2) E Skill Tap / Hold Confession
    const xDown = btn(2);
    let skillTap = false;
    let skillHoldTriggered = false;
    if (xDown) {
      if (!this.skillHoldFired) {
        this.skillHoldSec += dt;
        if (this.skillHoldSec >= 0.42) {
          this.skillHoldFired = true;
          skillHoldTriggered = true;
        }
      }
    } else if (released(2)) {
      if (!this.skillHoldFired) skillTap = true;
      this.skillHoldSec = 0;
      this.skillHoldFired = false;
    }

    // Y/△ (3) Tactical RMB
    const tacticalPressed = pressed(3);
    const tacticalHeld = btn(3);
    const tacticalReleased = released(3);

    // LB/L1 (4) Echo, RB/R1 (5) Parry
    const echoPressed = pressed(4);
    const parryPressed = pressed(5);

    // LT (6) + RT (7) Dual/Triple Ult; RT alone = R Liberation; LT alone = T Grapple
    const ltDown = btn(6);
    const rtDown = btn(7);
    const dualUltPressed = (ltDown && pressed(7)) || (rtDown && pressed(6));
    const liberationPressed = !ltDown && pressed(7);
    const grapplePressed = !rtDown && pressed(6);

    // Select/Back (8) Absorb / Rescue Hold; Start (9) Pause
    const absorbPressed = pressed(8);
    const rescueHeld = btn(8);
    const pausePressed = pressed(9);

    // D-Pad Left (14) / Right (15) Switch Hero; D-Pad Down (13) Loadout
    let switchDir: 'prev' | 'next' | null = null;
    if (pressed(14)) switchDir = 'prev';
    else if (pressed(15)) switchDir = 'next';
    const loadoutPressed = pressed(13);

    // Snapshot current button states
    for (let i = 0; i < this.prevBtns.length; i++) {
      this.prevBtns[i] = btn(i) ? 1 : 0;
    }

    return {
      connected: true,
      name: this.connectedName,
      moveX,
      moveY,
      aimActive,
      aimAngle: this.lastAimAngle,
      attackDown: aDown,
      attackPressed,
      attackHeavyReleased,
      dodgePressed,
      glideActive,
      skillTap,
      skillDown: xDown,
      skillHoldTriggered,
      tacticalPressed,
      tacticalHeld,
      tacticalReleased,
      echoPressed,
      parryPressed,
      liberationPressed,
      dualUltPressed,
      grapplePressed,
      absorbPressed,
      rescueHeld,
      switchDir,
      pausePressed,
      loadoutPressed,
    };
  }

  /** Safe dual-rumble haptic feedback (no-op when disabled or browser/pad lacks actuator). */
  public rumble(kind: RumbleKind, enabled: boolean): void {
    if (!enabled) return;
    const gp = this.readActiveGamepad();
    if (!gp) return;
    const actuator = (gp as Gamepad & { vibrationActuator?: HapticActuatorLike }).vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;
    const prof = RUMBLE_PROFILES[kind];
    try {
      void actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: prof.duration,
        weakMagnitude: prof.weak,
        strongMagnitude: prof.strong,
      });
    } catch {
      // ignore unsupported browsers
    }
  }
}
