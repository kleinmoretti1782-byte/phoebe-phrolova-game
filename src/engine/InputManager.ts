import type { EmoteIndex } from '../game/types';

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
  switchLeaderTo: 'toggle' | 'phoebe' | 'phrolova' | null; // Tab / 1 / 2
  dodgePressed: boolean; // Shift or Right Click (instant dodge!)
  glideActive: boolean; // Holding Shift >= 180ms (Phoebe broom-staff glide!)
  grapplePressed: boolean; // T (Arena Grapple Anchor / Boss plunge!)
  parryPressed: boolean; // Space
  pausePressed: boolean; // Esc / P
  guideTogglePressed: boolean; // H (Keybind & Combo Cheat Sheet)
  emotePressed: EmoteIndex | null; // F1..F6
  emoteWheelToggle: boolean; // V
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
  private pendingSwitch: 'toggle' | 'phoebe' | 'phrolova' | null = null;
  private pendingDodge = false;
  private shiftDown = false;
  private shiftHoldSec = 0;
  private pendingGrapple = false;
  private pendingParry = false;
  private pendingPause = false;
  private pendingGuide = false;
  private pendingEmote: EmoteIndex | null = null;
  private pendingEmoteWheel = false;
  private element: HTMLElement | null = null;
  private touchMove = { x: 0, y: 0 };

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
      else if (code === 'Space') this.pendingParry = true;
      else if (code === 'KeyE') {
        this.skillDown = true;
        this.skillHoldSec = 0;
        this.skillHoldFired = false;
      } else if (code === 'KeyR') this.pendingLib = true;
      else if (code === 'KeyQ') this.pendingEcho = true;
      else if (code === 'KeyF') this.pendingAbsorb = true;
      else if (code === 'KeyC') this.pendingLoadout = true;
      else if (code === 'KeyH') this.pendingGuide = true;
      else if (code === 'Tab') this.pendingSwitch = 'toggle';
      else if (code === 'Digit1') this.pendingSwitch = 'phoebe';
      else if (code === 'Digit2') this.pendingSwitch = 'phrolova';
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
      this.pendingDodge = true;
    }
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.mouseDownLeft && this.leftHoldSec >= 0.34) {
        this.pendingLeftHeavyRelease = true;
      }
      this.mouseDownLeft = false;
      this.leftHoldSec = 0;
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
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  triggerSkill(): void { this.pendingSkillTap = true; }
  triggerSkillHold(): void { this.pendingSkillHoldTrigger = true; }
  triggerLiberation(): void { this.pendingLib = true; }
  triggerEcho(): void { this.pendingEcho = true; }
  triggerAbsorb(): void { this.pendingAbsorb = true; }
  triggerLoadout(): void { this.pendingLoadout = true; }
  triggerSwitch(to: 'toggle' | 'phoebe' | 'phrolova'): void { this.pendingSwitch = to; }
  triggerDodge(): void { this.pendingDodge = true; }
  triggerGrapple(): void { this.pendingGrapple = true; }
  triggerParry(): void { this.pendingParry = true; }
  triggerGuide(): void { this.pendingGuide = true; }
  triggerEmote(idx: EmoteIndex): void { this.pendingEmote = idx; }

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
    this.pendingGrapple = false;
    this.pendingParry = false;
    this.pendingPause = false;
    this.pendingGuide = false;
    this.pendingEmote = null;
    this.pendingEmoteWheel = false;
    this.skillDown = false;
    this.skillHoldSec = 0;
    this.skillHoldFired = false;
  }

  getMouseScreenPos(): { x: number; y: number } {
    return { x: this.mouseScreenX, y: this.mouseScreenY };
  }

  consume(dt = 1 / 60): InputSnapshot {
    if (this.mouseDownLeft) this.leftHoldSec += dt;
    if (this.shiftDown) this.shiftHoldSec += dt;
    if (this.skillDown && !this.skillHoldFired) {
      this.skillHoldSec += dt;
      if (this.skillHoldSec >= 0.42) {
        this.skillHoldFired = true;
        this.pendingSkillHoldTrigger = true;
      }
    }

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

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const snap: InputSnapshot = {
      moveX: mx,
      moveY: my,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      mouseDownLeft: this.mouseDownLeft,
      leftClicked: this.pendingLeftClick,
      leftHoldSec: this.leftHoldSec,
      leftReleasedHeavy: this.pendingLeftHeavyRelease,
      skillPressed: this.pendingSkillTap,
      skillHeld: this.skillDown,
      skillHoldTriggered: this.pendingSkillHoldTrigger,
      liberationPressed: this.pendingLib,
      echoPressed: this.pendingEcho,
      absorbPressed: this.pendingAbsorb,
      loadoutTogglePressed: this.pendingLoadout,
      switchLeaderTo: this.pendingSwitch,
      dodgePressed: this.pendingDodge,
      glideActive: this.shiftDown && this.shiftHoldSec >= 0.18,
      grapplePressed: this.pendingGrapple,
      parryPressed: this.pendingParry,
      pausePressed: this.pendingPause,
      guideTogglePressed: this.pendingGuide,
      emotePressed: this.pendingEmote,
      emoteWheelToggle: this.pendingEmoteWheel,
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
    this.pendingGrapple = false;
    this.pendingParry = false;
    this.pendingPause = false;
    this.pendingGuide = false;
    this.pendingEmote = null;
    this.pendingEmoteWheel = false;

    return snap;
  }
}
