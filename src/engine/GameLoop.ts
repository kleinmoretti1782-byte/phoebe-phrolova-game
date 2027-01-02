/**
 * Engine 2.0 Fixed-Timestep 60Hz Game Loop + Render Interpolation + Frame Telemetry.
 *
 * - Logic strictly runs in deterministic 60Hz (`FIXED_DT = 1/60`) steps
 * - Frame dt clamped at `MAX_FRAME_DT = 0.1s` with `MAX_STEPS = 4` spiral-of-death cap
 * - Render receives interpolation alpha = accumulator / FIXED_DT so 60Hz mobile and
 *   120Hz/144Hz desktop monitors share identical combat timings and silky motion.
 */

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;
export const MAX_STEPS_PER_FRAME = 4;

export interface LoopPerfSample {
  fps: number;
  logicMs: number;
  renderMs: number;
  stepsLastFrame: number;
  alpha: number;
}

export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private running = false;

  // Smoothed rolling performance telemetry (zero per-frame object allocations)
  private smoothedFps = 60;
  private smoothedLogicMs = 0;
  private smoothedRenderMs = 0;
  private lastSteps = 1;
  private lastAlpha = 0;
  private fpsFrameCounter = 0;
  private fpsWindowStart = 0;

  constructor(
    private readonly onFixedUpdate: (dt: number) => void,
    private readonly onRender: (alpha: number, frameDt: number) => void
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    const nowInit = performance.now();
    this.lastTime = nowInit;
    this.fpsWindowStart = nowInit;
    this.fpsFrameCounter = 0;
    this.accumulator = 0;

    const tick = (now: number) => {
      if (!this.running) return;
      const elapsedSec = (now - this.lastTime) / 1000;
      const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, elapsedSec));
      this.lastTime = now;
      this.accumulator += rawDt;

      // Update rolling FPS once every 250ms for rock-steady readout
      this.fpsFrameCounter++;
      const fpsWindowMs = now - this.fpsWindowStart;
      if (fpsWindowMs >= 250) {
        const instantFps = (this.fpsFrameCounter * 1000) / fpsWindowMs;
        this.smoothedFps = this.smoothedFps * 0.6 + instantFps * 0.4;
        this.fpsFrameCounter = 0;
        this.fpsWindowStart = now;
      }

      // Fixed 60Hz deterministic simulation steps (max 4 catch-up steps)
      const tLogic0 = performance.now();
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
        this.onFixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      // If still behind after max catch-up steps, drop residual debt cleanly to prevent spiral
      if (steps >= MAX_STEPS_PER_FRAME && this.accumulator > FIXED_DT) {
        this.accumulator = 0;
      }
      const logicCost = performance.now() - tLogic0;
      this.smoothedLogicMs = this.smoothedLogicMs * 0.85 + logicCost * 0.15;
      this.lastSteps = steps;

      const alpha = Math.max(0, Math.min(1, this.accumulator / FIXED_DT));
      this.lastAlpha = alpha;

      const tRender0 = performance.now();
      this.onRender(alpha, rawDt);
      const renderCost = performance.now() - tRender0;
      this.smoothedRenderMs = this.smoothedRenderMs * 0.85 + renderCost * 0.15;

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public getPerfSample(): LoopPerfSample {
    return {
      fps: Math.round(this.smoothedFps),
      logicMs: Math.round(this.smoothedLogicMs * 100) / 100,
      renderMs: Math.round(this.smoothedRenderMs * 100) / 100,
      stepsLastFrame: this.lastSteps,
      alpha: this.lastAlpha,
    };
  }

  /** Reset frame clock & accumulator cleanly after pause/modal close to prevent jump. */
  resetClock(): void {
    this.lastTime = performance.now();
    this.accumulator = 0;
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
