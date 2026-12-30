/**
 * Fixed-timestep 60fps game loop with spiral-of-death clamping.
 */
export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private running = false;

  constructor(
    private readonly onFixedUpdate: (dt: number) => void,
    private readonly onRender: (alpha: number, frameDt: number) => void
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.accumulator += rawDt;

      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 4) {
        this.onFixedUpdate(this.fixedDt);
        this.accumulator -= this.fixedDt;
        steps++;
      }

      const alpha = this.accumulator / this.fixedDt;
      this.onRender(alpha, rawDt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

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
