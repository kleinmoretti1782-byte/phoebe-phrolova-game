export type ControlMode = 'auto' | 'touch' | 'kbm';

/**
 * Detects touch-first mobile/tablet browsers (Android, iOS, WeChat/QQ WebViews,
 * and Chrome DevTools mobile emulation).
 */
export function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|MicroMessenger|QQ\/|HarmonyOS/i.test(ua);
  const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const smallEdge = Math.min(window.innerWidth, window.innerHeight) <= 560;
  return mobileUa || (hasTouch && (coarsePointer || smallEdge));
}

export function resolveTouchMode(mode: ControlMode): boolean {
  if (mode === 'touch') return true;
  if (mode === 'kbm') return false;
  return isTouchMobileDevice();
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}
