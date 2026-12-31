import type { VfxQuality } from '../game/types';
import type { CameraDirector, ImpactFrameStyle } from './CameraDirector';

/**
 * High-performance post-process layer:
 * - Zero ctx.filter = 'blur(...)'! Uses a 1/4-res offscreen bloom buffer upscaled
 *   with bilinear filtering + additive 'lighter' blending for free silky glow.
 * - Low-res chromatic aberration tear, comic speed lines, radial ripples & 2-frame impact flash.
 */
export class PostProcessLayer {
  private bloomCanvas: HTMLCanvasElement;
  private bloomCtx: CanvasRenderingContext2D;
  private chromaCanvas: HTMLCanvasElement;
  private chromaCtx: CanvasRenderingContext2D;

  constructor() {
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCtx = this.bloomCanvas.getContext('2d')!;
    this.chromaCanvas = document.createElement('canvas');
    this.chromaCtx = this.chromaCanvas.getContext('2d')!;
  }

  private ensureSize(canvas: HTMLCanvasElement, w: number, h: number): void {
    const rw = Math.max(48, Math.round(w));
    const rh = Math.max(48, Math.round(h));
    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }
  }

  prepareBloomPass(viewW: number, viewH: number, quality: VfxQuality, isMobile = false): CanvasRenderingContext2D | null {
    if (quality === 'performance') return null;
    // 1/6 resolution on mobile (smooth 60fps & cool battery!), 1/4 ultra / 1/5 standard on PC!
    const scale = isMobile ? 1 / 6 : quality === 'ultra' ? 0.25 : 0.2;
    this.ensureSize(this.bloomCanvas, viewW * scale, viewH * scale);
    const bc = this.bloomCtx;
    bc.setTransform(scale, 0, 0, scale, 0, 0);
    bc.clearRect(0, 0, viewW, viewH);
    return bc;
  }

  compositeBloom(
    mainCtx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    quality: VfxQuality,
    beatPulse: number
  ): void {
    if (quality === 'performance') return;
    mainCtx.save();
    mainCtx.imageSmoothingEnabled = true;
    mainCtx.imageSmoothingQuality = 'high';
    mainCtx.globalCompositeOperation = 'lighter';
    if (quality === 'ultra') {
      // Double additive upscale (slightly expanded wide pass = lush bloom without CPU blur!)
      mainCtx.globalAlpha = 0.56 + beatPulse * 0.14;
      mainCtx.drawImage(this.bloomCanvas, 0, 0, viewW, viewH);
      mainCtx.globalAlpha = 0.34 + beatPulse * 0.1;
      mainCtx.drawImage(this.bloomCanvas, -6, -6, viewW + 12, viewH + 12);
    } else {
      mainCtx.globalAlpha = 0.48 + beatPulse * 0.12;
      mainCtx.drawImage(this.bloomCanvas, 0, 0, viewW, viewH);
    }
    mainCtx.restore();
  }

  applyChromaticAberration(
    mainCanvas: HTMLCanvasElement,
    mainCtx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    strengthPx: number,
    quality: VfxQuality
  ): void {
    if (quality === 'performance' || strengthPx < 1.0) return;
    const scale = 0.33;
    this.ensureSize(this.chromaCanvas, viewW * scale, viewH * scale);
    const cc = this.chromaCtx;
    cc.clearRect(0, 0, this.chromaCanvas.width, this.chromaCanvas.height);
    cc.drawImage(mainCanvas, 0, 0, this.chromaCanvas.width, this.chromaCanvas.height);

    mainCtx.save();
    mainCtx.globalCompositeOperation = 'lighter';
    mainCtx.globalAlpha = Math.min(0.28, strengthPx * 0.022);
    mainCtx.drawImage(this.chromaCanvas, -strengthPx, 0, viewW, viewH);
    mainCtx.globalAlpha = Math.min(0.2, strengthPx * 0.015);
    mainCtx.drawImage(this.chromaCanvas, strengthPx * 0.85, -strengthPx * 0.15, viewW, viewH);
    mainCtx.restore();
  }

  renderImpactAndRipples(
    ctx: CanvasRenderingContext2D,
    camera: CameraDirector,
    viewW: number,
    viewH: number,
    beatPulse: number,
    maestroActive: boolean
  ): void {
    // 1. Beat-reactive subtle edge glow
    if (beatPulse > 0.05) {
      ctx.save();
      const col = maestroActive
        ? `rgba(255, 42, 85, ${beatPulse * 0.16})`
        : `rgba(253, 224, 71, ${beatPulse * 0.11})`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 14 + beatPulse * 14;
      ctx.strokeRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 2. Screen-space radial shockwave ripples
    for (const r of camera.ripples) {
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.88);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1.5, r.lineWidth * (1 - t * 0.65));
      ctx.beginPath();
      ctx.arc(r.nx * viewW, r.ny * viewH, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Radial comic speed lines
    if (camera.speedLinesAlpha > 0.04) {
      ctx.save();
      ctx.translate(viewW * 0.5, viewH * 0.5);
      ctx.strokeStyle = camera.speedLinesColor;
      ctx.globalAlpha = camera.speedLinesAlpha * 0.5;
      const lines = 26;
      const maxR = Math.hypot(viewW, viewH) * 0.62;
      for (let i = 0; i < lines; i++) {
        const a = (i / lines) * Math.PI * 2 + (i % 3) * 0.02;
        const inner = maxR * (0.45 + ((i * 37) % 19) / 100);
        ctx.lineWidth = i % 3 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * maxR, Math.sin(a) * maxR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Crisp 1-2 Frame Impact Flash (strictly <= 32ms at 60fps!)
    const style: ImpactFrameStyle | null = camera.consumeImpactFrame();
    if (style) {
      ctx.save();
      if (style === 'bw') {
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (style === 'gold_crimson') {
        ctx.fillStyle = camera.impactFramesLeft % 2 === 0 ? 'rgba(253,224,71,0.44)' : 'rgba(159,18,57,0.44)';
        ctx.fillRect(0, 0, viewW, viewH);
      } else {
        ctx.fillStyle = 'rgba(224,242,254,0.38)';
        ctx.fillRect(0, 0, viewW, viewH);
      }
      ctx.restore();
    }
  }
}
