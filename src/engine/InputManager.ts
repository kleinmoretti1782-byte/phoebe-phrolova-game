import type { EmoteIndex } from '../game/types';

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  mouseDownLeft: boolean;
  dashPressed: boolean;
  beatPressed: boolean;
  overdrivePressed: boolean;
  pausePressed: boolean;
  emotePressed: EmoteIndex | null;
}

/**
 * Keyboard & mouse input manager supporting PC-first controls plus
 * optional touch virtual stick hooks for future mobile adaptation.
 */
export class InputManager {
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDownLeft = false;
  private pendingDash = false;
  private pendingBeat = false;
  private pendingOverdrive = false;
  private pendingPause = false;
  private pendingEmote: EmoteIndex | null = null;
  private element: HTMLElement | null = null;
  private touchMove = { x: 0, y: 0 };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.pendingDash = true;
      } else if (code === 'Space') {
        this.pendingBeat = true;
      } else if (code === 'KeyE' || code === 'KeyQ') {
        this.pendingOverdrive = true;
      } else if (code === 'Escape' || code === 'KeyP') {
        this.pendingPause = true;
      } else if (code.startsWith('Digit')) {
        const num = Number(code.replace('Digit', ''));
        if (num >= 1 && num <= 6) {
          this.pendingEmote = (num - 1) as EmoteIndex;
        }
      }
    }

    this.keys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.mouseDownLeft = false;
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
    } else if (e.button === 2) {
      this.pendingBeat = true;
    }
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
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

  triggerDash(): void {
    this.pendingDash = true;
  }

  triggerBeat(): void {
    this.pendingBeat = true;
  }

  triggerOverdrive(): void {
    this.pendingOverdrive = true;
  }

  triggerEmote(idx: EmoteIndex): void {
    this.pendingEmote = idx;
  }

  clearPending(): void {
    this.pendingDash = false;
    this.pendingBeat = false;
    this.pendingOverdrive = false;
    this.pendingPause = false;
    this.pendingEmote = null;
  }

  getMouseScreenPos(): { x: number; y: number } {
    return { x: this.mouseScreenX, y: this.mouseScreenY };
  }

  consume(): InputSnapshot {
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
      dashPressed: this.pendingDash,
      beatPressed: this.pendingBeat,
      overdrivePressed: this.pendingOverdrive,
      pausePressed: this.pendingPause,
      emotePressed: this.pendingEmote,
    };

    this.pendingDash = false;
    this.pendingBeat = false;
    this.pendingOverdrive = false;
    this.pendingPause = false;
    this.pendingEmote = null;

    return snap;
  }
}
