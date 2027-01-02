import type { CharacterId, EmoteIndex } from '../game/types';
import { GamepadManager, type RumbleKind } from '../input/GamepadManager';

/** Serializable bitmask for Milestone 3/4/7 co-op networking & unified KBM/Touch/Gamepad input! */
export const INPUT_BIT = {
  ATTACK: 1 << 0,
  HEAVY: 1 << 1,
  SKILL_TAP: 1 << 2,
  SKILL_HOLD: 1 << 3,
  TACTICAL: 1 << 4,
  LIBERATION: 1 << 5,
  ECHO: 1 << 6,
  DODGE: 1 << 7,
  GLIDE: 1 << 8,
  GRAPPLE: 1 << 9,
  PARRY: 1 << 10,
  ABSORB: 1 << 11,
  DUAL_ULT: 1 << 12,
  SWITCH: 1 << 13,
  RESCUE_HOLD: 1 << 14,
  TACTICAL_HOLD: 1 << 15,
  DISRUPT_RED: 1 << 16,
  DISRUPT_SMOKE: 1 << 17,
  DISRUPT_CHAOS: 1 << 18,
} as const;

export interface NetworkInputFrame {
  moveX: number;
  moveY: number;
  aimAngle: number;
  buttonsBitmask: number;
}

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  mouseDownLeft: boolean;
  leftClicked: boolean;
  leftHoldSec: number;
  leftReleasedHeavy: boolean;
  skillPressed: boolean; // tap E
  skillHeld: boolean; // holding E
  skillHoldTriggered: boolean; // held E >= 0.42s -> Phoebe Confession switch!
  liberationPressed: boolean; // R
  echoPressed: boolean; // Q
  absorbPressed: boolean; // F
  loadoutTogglePressed: boolean; // C
  switchLeaderTo: 'toggle' | 'slot0' | 'slot1' | 'slot2' | CharacterId | null; // Tab / 1 / 2 / 3
  dodgePressed: boolean; // Shift (instant dodge & Perfect Dodge slow-mo!)
  glideActive: boolean; // Holding Shift >= 180ms (Phoebe broom-staff glide / Shorekeeper butterfly phase!)
  tacticalPressed: boolean; // Right Click (RMB): Phoebe Shield / Phrolova Waltz / Zani Guard / Shorekeeper Lattice!
  tacticalHeld: boolean; // Holding RMB / Mobile Tactical (Zani active Flame Tower Shield guard stance!)
  tacticalReleased: boolean; // Released RMB (Zani precision Guard Parry trigger!)
  dualUltPressed: boolean; // G: Shared Dual Ultimate!
  grapplePressed: boolean; // T (Arena Grapple Anchor / Boss plunge!)
  parryPressed: boolean; // Space
  pausePressed: boolean; // Esc / P
  guideTogglePressed: boolean; // H (Keybind & Combo Cheat Sheet)
  emotePressed: EmoteIndex | null; // F1..F6
  coopDigitEmote: EmoteIndex | null; // Digit1..Digit6 (for 2P/3P co-op instant emote banter!)
  rescueHeld: boolean; // Hold F or Touch Rescue button (2.5s revive!)
  emoteWheelToggle: boolean; // V
  pvpveDisruptPressed: 'red_mob' | 'smoke' | 'chaos' | null; // Z / X / C in PvPvE Race!
  gamepadAimActive: boolean;
  gamepadAimAngle: number;
  gamepadName: string | null;
  /** Unified lightweight serializable input frame (reusable by co-op client/host). */
  frame: NetworkInputFrame;
}

/**
 * PC-first Wuthering Waves control scheme:
 * - WASD / Arrows: Move active leader
 * - 1 / 2 / Tab: Concerto / Intro-Outro Character Switch
 * - Left Click: Normal 3-hit combo (Hold >= 0.36s = Heavy Starflare / Absolution / Scarlet Finale!)
 * - E: Resonance Skill (Tap = Mirror Ring / Reincarnation; Hold >= 0.42s = Phoebe Confession!)
 * - R: Resonance Liberation (Enlightenment Oath / Maestro Hecate!)
 * - Q: Active Main Echo Skill (12 COST slot 1)
 * - F: Absorb nearby glowing Echo drop
 * - C: Toggle 12 COST Echo Loadout Modal
 * - Shift / Right Click: Dodge (triggers Perfect Dodge Slow-Mo Time Freeze!)
 * - Space: Reverse Counter (Parry Yellow-White Double Rings!)
 * - F1~F6 / V: Emote bubbles / radial strip (conflict-free from 1/2 swap!)
 */
export class InputManager {
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDownLeft = false;
  private leftHoldSec = 0;
  private pendingLeftClick = false;
  private pendingLeftHeavyRelease = false;
  private skillDown = false;
  private skillHoldSec = 0;
  private skillHoldFired = false;
  private pendingSkillTap = false;
  private pendingSkillHoldTrigger = false;
  private pendingLib = false;
  private pendingEcho = false;
  private pendingAbsorb = false;
  private pendingLoadout = false;
  private pendingSwitch: 'toggle' | 'slot0' | 'slot1' | 'slot2' | CharacterId | null = null;
  private pendingDodge = false;
  private pendingTactical = false;
  private rmbDown = false;
  private touchTacticalDown = false;
  private pendingTacticalRelease = false;
  private pendingDualUlt = false;
  private shiftDown = false;
  private shiftHoldSec = 0;
  private pendingGrapple = false;
  private pendingParry = false;
  private pendingPause = false;
  private pendingGuide = false;
  private pendingEmote: EmoteIndex | null = null;
  private pendingCoopDigitEmote: EmoteIndex | null = null;
  private pendingEmoteWheel = false;
  private touchRescueDown = false;
  private element: HTMLElement | null = null;
  private touchMove = { x: 0, y: 0 };
  private touchAttackDown = false;
  private touchAttackHoldSec = 0;
  private touchSkillDown = false;
  private touchSkillHoldSec = 0;
  private touchSkillHoldFired = false;
  private touchDodgeDown = false;
  private touchDodgeHoldSec = 0;
  private virtualAimAngle = 0;
  private pendingPvpveDisrupt: 'red_mob' | 'smoke' | 'chaos' | null = null;
  public readonly gamepad = new GamepadManager();

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' || code === 'Tab' ||
      code === 'ArrowUp' || code === 'ArrowDown' ||
      code === 'ArrowLeft' || code === 'ArrowRight' ||
      /^F[1-6]$/.test(code)
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (typing) return;
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.pendingDodge = true;
        this.shiftDown = true;
        this.shiftHoldSec = 0;
      } else if (code === 'KeyT') this.pendingGrapple = true;
      else if (code === 'KeyG') this.pendingDualUlt = true;
      else if (code === 'Space') this.pendingParry = true;
      else if (code === 'KeyE') {
        this.skillDown = true;
        this.skillHoldSec = 0;
        this.skillHoldFired = false;
      } else if (code === 'KeyR') this.pendingLib = true;
      else if (code === 'KeyQ') this.pendingEcho = true;
      else if (code === 'KeyF') this.pendingAbsorb = true;
      else if (code === 'KeyZ') this.pendingPvpveDisrupt = 'red_mob';
      else if (code === 'KeyX') this.pendingPvpveDisrupt = 'smoke';
      else if (code === 'KeyC') { this.pendingLoadout = true; this.pendingPvpveDisrupt = 'chaos'; }
      else if (code === 'KeyH') this.pendingGuide = true;
      else if (code === 'Tab') this.pendingSwitch = 'toggle';
      else if (code === 'Digit1') { this.pendingSwitch = 'slot0'; this.pendingCoopDigitEmote = 0; }
      else if (code === 'Digit2') { this.pendingSwitch = 'slot1'; this.pendingCoopDigitEmote = 1; }
      else if (code === 'Digit3') { this.pendingSwitch = 'slot2'; this.pendingCoopDigitEmote = 2; }
      else if (code === 'Digit4') this.pendingCoopDigitEmote = 3;
      else if (code === 'Digit5') this.pendingCoopDigitEmote = 4;
      else if (code === 'Digit6') this.pendingCoopDigitEmote = 5;
      else if (code === 'Escape' || code === 'KeyP') this.pendingPause = true;
      else if (code === 'KeyV') this.pendingEmoteWheel = true;
      else if (/^F[1-6]$/.test(code)) {
        const idx = Number(code.slice(1)) - 1;
        this.pendingEmote = idx as EmoteIndex;
      }
    }

    this.keys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.shiftDown = false;
      this.shiftHoldSec = 0;
    }
    if (code === 'KeyE') {
      if (this.skillDown && !this.skillHoldFired) {
        this.pendingSkillTap = true;
      }
      this.skillDown = false;
      this.skillHoldSec = 0;
      this.skillHoldFired = false;
    }
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.leftHoldSec = 0;
    this.rmbDown = false;
    this.touchTacticalDown = false;
    this.skillDown = false;
    this.skillHoldSec = 0;
    this.shiftDown = false;
    this.shiftHoldSec = 0;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.element) return;
    const rect = this.element.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (!this.element) return;
    const rect = this.element.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.pendingLeftClick = true;
      this.leftHoldSec = 0;
    } else if (e.button === 2) {
      e.preventDefault();
      this.rmbDown = true;
      this.pendingTactical = true;
    }
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.mouseDownLeft && this.leftHoldSec >= 0.34) {
        this.pendingLeftHeavyRelease = true;
      }
      this.mouseDownLeft = false;
      this.leftHoldSec = 0;
    } else if (e.button === 2) {
      if (this.rmbDown) this.pendingTacticalRelease = true;
      this.rmbDown = false;
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  attach(canvas: HTMLElement): void {
    this.detach();
    this.element = canvas;
    this.mouseScreenX = canvas.clientWidth / 2;
    this.mouseScreenY = canvas.clientHeight / 2;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    if (this.element) {
      this.element.removeEventListener('mousemove', this.onMouseMove);
      this.element.removeEventListener('mousedown', this.onMouseDown);
      this.element.removeEventListener('contextmenu', this.onContextMenu);
    }
    window.removeEventListener('mouseup', this.onMouseUp);
    this.element = null;
  }

  setVirtualMove(x: number, y: number): void {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.y = Math.max(-1, Math.min(1, y));
  }

  setVirtualAimAngle(angle: number): void {
    this.virtualAimAngle = angle;
  }

  setTouchAttackDown(down: boolean): void {
    if (down) {
      if (!this.touchAttackDown) {
        this.touchAttackDown = true;
        this.pendingLeftClick = true;
        this.touchAttackHoldSec = 0;
      }
    } else {
      if (this.touchAttackDown && this.touchAttackHoldSec >= 0.34) {
        this.pendingLeftHeavyRelease = true;
      }
      this.touchAttackDown = false;
      this.touchAttackHoldSec = 0;
    }
  }

  setTouchSkillDown(down: boolean): void {
    if (down) {
      if (!this.touchSkillDown) {
        this.touchSkillDown = true;
        this.touchSkillHoldSec = 0;
        this.touchSkillHoldFired = false;
      }
    } else {
      if (this.touchSkillDown && !this.touchSkillHoldFired) {
        this.pendingSkillTap = true;
      }
      this.touchSkillDown = false;
      this.touchSkillHoldSec = 0;
      this.touchSkillHoldFired = false;
    }
  }

  setTouchDodgeDown(down: boolean): void {
    if (down) {
      if (!this.touchDodgeDown) {
        this.pendingDodge = true;
        this.touchDodgeDown = true;
        this.touchDodgeHoldSec = 0;
      }
    } else {
      this.touchDodgeDown = false;
      this.touchDodgeHoldSec = 0;
    }
  }

  setTouchTacticalDown(down: boolean): void {
    if (down) {
      if (!this.touchTacticalDown) {
        this.touchTacticalDown = true;
        this.pendingTactical = true;
      }
    } else {
      if (this.touchTacticalDown) this.pendingTacticalRelease = true;
      this.touchTacticalDown = false;
    }
  }

  triggerSkill(): void { this.pendingSkillTap = true; }
  triggerSkillHold(): void { this.pendingSkillHoldTrigger = true; }
  triggerLiberation(): void { this.pendingLib = true; }
  triggerEcho(): void { this.pendingEcho = true; }
  triggerAbsorb(): void { this.pendingAbsorb = true; }
  triggerLoadout(): void { this.pendingLoadout = true; }
  triggerSwitch(to: 'toggle' | 'slot0' | 'slot1' | 'slot2' | CharacterId): void { this.pendingSwitch = to; }
  triggerDodge(): void { this.pendingDodge = true; }
  triggerTactical(): void { this.pendingTactical = true; }
  triggerDualUlt(): void { this.pendingDualUlt = true; }
  triggerGrapple(): void { this.pendingGrapple = true; }
  triggerParry(): void { this.pendingParry = true; }
  triggerGuide(): void { this.pendingGuide = true; }
  triggerEmote(idx: EmoteIndex): void { this.pendingEmote = idx; }
  triggerPvpveDisrupt(kind: 'red_mob' | 'smoke' | 'chaos'): void { this.pendingPvpveDisrupt = kind; }
  rumble(kind: RumbleKind, enabled: boolean): void { this.gamepad.rumble(kind, enabled); }

  clearPending(): void {
    this.pendingLeftClick = false;
    this.pendingLeftHeavyRelease = false;
    this.pendingSkillTap = false;
    this.pendingSkillHoldTrigger = false;
    this.pendingLib = false;
    this.pendingEcho = false;
    this.pendingAbsorb = false;
    this.pendingLoadout = false;
    this.pendingSwitch = null;
    this.pendingDodge = false;
    this.pendingTactical = false;
    this.rmbDown = false;
    this.touchTacticalDown = false;
    this.pendingTacticalRelease = false;
    this.pendingDualUlt = false;
    this.pendingGrapple = false;
    this.pendingParry = false;
    this.pendingPause = false;
    this.pendingGuide = false;
    this.pendingEmote = null;
    this.pendingCoopDigitEmote = null;
    this.pendingEmoteWheel = false;
    this.pendingPvpveDisrupt = null;
    this.skillDown = false;
    this.skillHoldSec = 0;
    this.skillHoldFired = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchAttackDown = false;
    this.touchAttackHoldSec = 0;
    this.touchSkillDown = false;
    this.touchSkillHoldSec = 0;
    this.touchSkillHoldFired = false;
    this.touchDodgeDown = false;
    this.touchDodgeHoldSec = 0;
    this.touchRescueDown = false;
  }

  setTouchRescueDown(down: boolean): void {
    this.touchRescueDown = down;
  }

  getMouseScreenPos(): { x: number; y: number } {
    return { x: this.mouseScreenX, y: this.mouseScreenY };
  }

  consume(dt = 1 / 60): InputSnapshot {
    if (this.mouseDownLeft) this.leftHoldSec += dt;
    if (this.touchAttackDown) this.touchAttackHoldSec += dt;
    if (this.shiftDown) this.shiftHoldSec += dt;
    if (this.touchDodgeDown) this.touchDodgeHoldSec += dt;
    if (this.skillDown && !this.skillHoldFired) {
      this.skillHoldSec += dt;
      if (this.skillHoldSec >= 0.42) {
        this.skillHoldFired = true;
        this.pendingSkillHoldTrigger = true;
      }
    }
    if (this.touchSkillDown && !this.touchSkillHoldFired) {
      this.touchSkillHoldSec += dt;
      if (this.touchSkillHoldSec >= 0.42) {
        this.touchSkillHoldFired = true;
        this.pendingSkillHoldTrigger = true;
      }
    }

    const gp = this.gamepad.poll(dt);

    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

    if (mx === 0 && my === 0 && (this.touchMove.x !== 0 || this.touchMove.y !== 0)) {
      mx = this.touchMove.x;
      my = this.touchMove.y;
    }
    if (mx === 0 && my === 0 && gp.connected && (gp.moveX !== 0 || gp.moveY !== 0)) {
      mx = gp.moveX;
      my = gp.moveY;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const mouseDownLeft = this.mouseDownLeft || this.touchAttackDown || gp.attackDown;
    const leftClicked = this.pendingLeftClick || gp.attackPressed;
    const leftReleasedHeavy = this.pendingLeftHeavyRelease || gp.attackHeavyReleased;
    const leftHoldSec = Math.max(this.leftHoldSec, this.touchAttackHoldSec);
    const glideActive =
      (this.shiftDown && this.shiftHoldSec >= 0.18) ||
      (this.touchDodgeDown && this.touchDodgeHoldSec >= 0.18) ||
      gp.glideActive;
    const skillPressed = this.pendingSkillTap || gp.skillTap;
    const skillHoldTriggered = this.pendingSkillHoldTrigger || gp.skillHoldTriggered;
    const tacticalPressed = this.pendingTactical || gp.tacticalPressed;
    const tacticalHeld = this.rmbDown || this.touchTacticalDown || gp.tacticalHeld;
    const tacticalReleased = this.pendingTacticalRelease || gp.tacticalReleased;
    const liberationPressed = this.pendingLib || gp.liberationPressed;
    const echoPressed = this.pendingEcho || gp.echoPressed;
    const dodgePressed = this.pendingDodge || gp.dodgePressed;
    const grapplePressed = this.pendingGrapple || gp.grapplePressed;
    const parryPressed = this.pendingParry || gp.parryPressed;
    const absorbPressed = this.pendingAbsorb || gp.absorbPressed;
    const dualUltPressed = this.pendingDualUlt || gp.dualUltPressed;
    const rescueHeld = this.keys.has('KeyF') || this.touchRescueDown || gp.rescueHeld;
    const pausePressed = this.pendingPause || gp.pausePressed;
    const loadoutTogglePressed = this.pendingLoadout || gp.loadoutPressed;
    const switchLeaderTo = this.pendingSwitch ?? (gp.switchDir ? 'toggle' : null);
    const pvpveDisrupt = this.pendingPvpveDisrupt;
    if (gp.aimActive) this.virtualAimAngle = gp.aimAngle;

    let bits = 0;
    if (leftClicked || mouseDownLeft) bits |= INPUT_BIT.ATTACK;
    if (leftReleasedHeavy) bits |= INPUT_BIT.HEAVY;
    if (skillPressed) bits |= INPUT_BIT.SKILL_TAP;
    if (skillHoldTriggered) bits |= INPUT_BIT.SKILL_HOLD;
    if (tacticalPressed) bits |= INPUT_BIT.TACTICAL;
    if (liberationPressed) bits |= INPUT_BIT.LIBERATION;
    if (echoPressed) bits |= INPUT_BIT.ECHO;
    if (dodgePressed) bits |= INPUT_BIT.DODGE;
    if (glideActive) bits |= INPUT_BIT.GLIDE;
    if (grapplePressed) bits |= INPUT_BIT.GRAPPLE;
    if (parryPressed) bits |= INPUT_BIT.PARRY;
    if (absorbPressed) bits |= INPUT_BIT.ABSORB;
    if (dualUltPressed) bits |= INPUT_BIT.DUAL_ULT;
    if (switchLeaderTo !== null) bits |= INPUT_BIT.SWITCH;
    if (rescueHeld) bits |= INPUT_BIT.RESCUE_HOLD;
    if (tacticalHeld) bits |= INPUT_BIT.TACTICAL_HOLD;
    if (pvpveDisrupt === 'red_mob') bits |= INPUT_BIT.DISRUPT_RED;
    if (pvpveDisrupt === 'smoke') bits |= INPUT_BIT.DISRUPT_SMOKE;
    if (pvpveDisrupt === 'chaos') bits |= INPUT_BIT.DISRUPT_CHAOS;

    const snap: InputSnapshot = {
      moveX: mx,
      moveY: my,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      mouseDownLeft,
      leftClicked,
      leftHoldSec,
      leftReleasedHeavy,
      skillPressed,
      skillHeld: this.skillDown || this.touchSkillDown || gp.skillDown,
      skillHoldTriggered,
      liberationPressed,
      echoPressed,
      absorbPressed,
      loadoutTogglePressed,
      switchLeaderTo,
      dodgePressed,
      glideActive,
      tacticalPressed,
      tacticalHeld,
      tacticalReleased,
      dualUltPressed,
      grapplePressed,
      parryPressed,
      pausePressed,
      guideTogglePressed: this.pendingGuide,
      emotePressed: this.pendingEmote,
      coopDigitEmote: this.pendingCoopDigitEmote,
      rescueHeld,
      emoteWheelToggle: this.pendingEmoteWheel,
      pvpveDisruptPressed: pvpveDisrupt,
      gamepadAimActive: gp.aimActive,
      gamepadAimAngle: gp.aimAngle,
      gamepadName: gp.connected ? gp.name : null,
      frame: {
        moveX: Math.round(mx * 1000) / 1000,
        moveY: Math.round(my * 1000) / 1000,
        aimAngle: this.virtualAimAngle,
        buttonsBitmask: bits,
      },
    };

    this.pendingLeftClick = false;
    this.pendingLeftHeavyRelease = false;
    this.pendingSkillTap = false;
    this.pendingSkillHoldTrigger = false;
    this.pendingLib = false;
    this.pendingEcho = false;
    this.pendingAbsorb = false;
    this.pendingLoadout = false;
    this.pendingSwitch = null;
    this.pendingDodge = false;
    this.pendingTactical = false;
    this.pendingTacticalRelease = false;
    this.pendingDualUlt = false;
    this.pendingGrapple = false;
    this.pendingParry = false;
    this.pendingPause = false;
    this.pendingGuide = false;
    this.pendingEmote = null;
    this.pendingCoopDigitEmote = null;
    this.pendingEmoteWheel = false;
    this.pendingPvpveDisrupt = null;

    return snap;
  }
}
