import type { LoadedAssets } from '../engine/AssetLoader';
import type { ParticleSystem } from '../engine/ParticleSystem';
import type { SpriteAnimState } from '../engine/SpriteAnimator';
import {
  AFFIX_META,
  PARRY_RADIUS,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BiomeStage,
  type BossKind,
  type EmoteIndex,
} from './types';
import type {
  ArenaObstacle,
  BossEntity,
  CaptureEventEntity,
  CharacterEntity,
  EnemyEntity,
  GrillVent,
  GroundZone,
  LaserBeam,
  LassoFlash,
  LassoTrailPoint,
  OrbitSkewer,
  OverheadEmoteBubble,
  PicnicPad,
  PicnicProp,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
  Spotlight,
} from './Entities';
import type { TetherState } from './TetherPhysics';

export interface RenderScene {
  timeSec: number;
  biomeStage: BiomeStage;
  arenaRingRadius: number;
  arenaRingActive: boolean;
  beatFloat: number;
  beatPhase: number;
  beatIndex: number;
  anyBeatUnlocked: boolean;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  viewW: number;
  viewH: number;
  phoebe: CharacterEntity;
  phoebeAnim: SpriteAnimState;
  phrolova: CharacterEntity;
  phrolovaAnim: SpriteAnimState;
  tetherState: TetherState;
  tetherDist: number;
  tetherVibAmp: number;
  tetherVibPhase: number;
  tetherLaserMode: boolean;
  slingshotChargeRatio: number;
  overdriveActive: boolean;
  overdriveRatio: number;
  hyperRatio: number;
  conductorRatio: number;
  shieldReady: boolean;
  inSpotlight: boolean;
  props: PicnicProp[];
  obstacles: ArenaObstacle[];
  picnicPads: PicnicPad[];
  grillVents: GrillVent[];
  spotlights: Spotlight[];
  captureEvent: CaptureEventEntity | null;
  lassoTrail: LassoTrailPoint[];
  lassoFlashes: LassoFlash[];
  groundZones: GroundZone[];
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  projectiles: ProjectileEntity[];
  orbitSkewers: OrbitSkewer[];
  pickups: PickupEntity[];
  shockwaves: ShockwaveRing[];
  lasers: LaserBeam[];
  overheadBubbles: OverheadEmoteBubble[];
  mouseWorldX: number;
  mouseWorldY: number;
  showCursorReticle: boolean;
  isPlaying: boolean;
}

const INK = '#4d362c';

export class Renderer {
  private grassPattern: CanvasPattern | null = null;
  private duskPattern: CanvasPattern | null = null;
  private operaPattern: CanvasPattern | null = null;
  private grassTile: HTMLCanvasElement;
  private duskTile: HTMLCanvasElement;
  private operaTile: HTMLCanvasElement;
  private lightMaskCanvas: HTMLCanvasElement;

  constructor(private readonly assets: LoadedAssets) {
    this.grassTile = this.createGrassTile();
    this.duskTile = this.createDuskTile();
    this.operaTile = this.createOperaTile();
    this.lightMaskCanvas = document.createElement('canvas');
  }

  private createGrassTile(): HTMLCanvasElement {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    g.fillStyle = '#a6d482';
    g.fillRect(0, 0, size, size);

    const patches = [
      { x: 48, y: 52, r: 58, col: 'rgba(196, 232, 148, 0.48)' },
      { x: 185, y: 140, r: 64, col: 'rgba(192, 229, 144, 0.42)' },
      { x: 120, y: 220, r: 48, col: 'rgba(142, 194, 110, 0.36)' },
    ];
    for (const p of patches) {
      const grad = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      grad.addColorStop(0, p.col);
      grad.addColorStop(1, 'rgba(166, 212, 130, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
    }
    let s = 4219;
    const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      g.strokeStyle = rand() > 0.45 ? 'rgba(98, 148, 72, 0.4)' : 'rgba(220, 245, 178, 0.52)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x - 3, y - 6, x - 5, y - 9);
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 2, y - 7, x + 5, y - 10);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const x = rand() * size;
      const y = rand() * size;
      g.fillStyle = i % 3 === 0 ? '#fff5c8' : i % 3 === 1 ? '#ffd7e2' : '#d8ecff';
      g.beginPath();
      g.arc(x, y, 2.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f5be41';
      g.beginPath();
      g.arc(x, y, 1.1, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  private createDuskTile(): HTMLCanvasElement {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    // Warm amber BBQ night-market cobblestone/street deck
    g.fillStyle = '#8b6852';
    g.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = -32; x < size + 32; x += 64) {
        const shade = ((x * 7 + y * 13) & 15) / 15;
        g.fillStyle = shade > 0.5 ? '#9c755d' : '#7d5b47';
        g.beginPath();
        g.roundRect(x + offset + 2, y + 2, 60, 28, 6);
        g.fill();
      }
    }
    // Warm ember dust specks
    for (let i = 0; i < 18; i++) {
      g.fillStyle = 'rgba(255, 190, 92, 0.16)';
      g.beginPath();
      g.arc((i * 59) % size, (i * 97) % size, 3 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  private createOperaTile(): HTMLCanvasElement {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    // Midnight crimson-indigo velvet theater stage floor with gold diamonds
    g.fillStyle = '#2d1c2e';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = 'rgba(218, 165, 86, 0.14)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(128, 0);
    g.lineTo(256, 128);
    g.lineTo(128, 256);
    g.closePath();
    g.stroke();
    g.fillStyle = 'rgba(201, 67, 86, 0.12)';
    g.beginPath();
    g.arc(128, 128, 24, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  render(ctx: CanvasRenderingContext2D, scene: RenderScene, particles: ParticleSystem): void {
    const { viewW, viewH, camX, camY, shakeX, shakeY, biomeStage } = scene;
    if (!this.grassPattern) this.grassPattern = ctx.createPattern(this.grassTile, 'repeat');
    if (!this.duskPattern) this.duskPattern = ctx.createPattern(this.duskTile, 'repeat');
    if (!this.operaPattern) this.operaPattern = ctx.createPattern(this.operaTile, 'repeat');

    ctx.save();
    ctx.fillStyle = biomeStage === 3 ? '#1c101d' : biomeStage === 2 ? '#5a3b2e' : '#85ba6a';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));

    // 1. Evolving 3-stage Biome Floor
    const pat = biomeStage === 3 ? this.operaPattern : biomeStage === 2 ? this.duskPattern : this.grassPattern;
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 2. Checkered Picnic Boost Pads (+speed & +attack rate!)
    this.drawPicnicPads(ctx, scene.picnicPads, scene.timeSec, biomeStage);

    // 3. Decorative flowers / spider-lily patches
    this.drawGroundProps(ctx, scene.props, camX, camY, viewW, viewH, biomeStage);

    // 4. Arena perimeter fence
    this.drawArenaFence(ctx, biomeStage);

    // 5. Stage 2 Periodic Grill Vents
    if (biomeStage >= 2) {
      this.drawGrillVents(ctx, scene.grillVents, scene.timeSec);
    }

    // 6. Stage 3 Final Boss shrinking burning spider-lily arena ring!
    if (scene.arenaRingActive) {
      this.drawShrinkingArenaRing(ctx, scene.arenaRingRadius, scene.timeSec);
    }

    // 7. Ground zones (burn, enemy fire, grill, telegraph circles, safe zones, capture event)
    this.drawGroundZones(ctx, scene.groundZones, scene.timeSec, scene.beatPhase);
    if (scene.captureEvent) {
      this.drawCaptureEvent(ctx, scene.captureEvent, scene.timeSec);
    }

    // 8. Shockwave rings
    for (let i = 0; i < scene.shockwaves.length; i++) {
      const r = scene.shockwaves[i];
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.88);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Lasso Trail & Closed Polygon Flashes ("画圈绞杀"!)
    this.drawLasso(ctx, scene.lassoTrail, scene.lassoFlashes);

    // 10. Parry Range Ring & Phrolova Beat Resonance Ring
    if (scene.isPlaying) {
      this.drawBeatAndParryRings(ctx, scene);
    }

    // 11. Tuba Buffer Sonic Link Lines (show which enemies are buffed!)
    this.drawBufferLinks(ctx, scene.enemies, scene.timeSec);

    // 12. Assassin Beat-4 Teleport Warning Circles
    this.drawAssassinWarnings(ctx, scene.enemies, scene.timeSec);

    // 13. Emotion Resonance Tether (+ Slingshot Charge Arrow!)
    this.drawTether(ctx, scene);

    // 14. Pickups
    this.drawPickups(ctx, scene.pickups, scene.timeSec, camX, camY, viewW, viewH);

    // 15. Depth-sorted obstacles, enemies, boss, and heroes
    const drawList: Array<{ y: number; fn: () => void }> = [];

    for (let i = 0; i < scene.obstacles.length; i++) {
      const ob = scene.obstacles[i];
      if (ob.broken || ob.minStage > biomeStage) continue;
      if (ob.x < camX - 160 || ob.x > camX + viewW + 160 || ob.y < camY - 120 || ob.y > camY + viewH + 120) continue;
      drawList.push({ y: ob.y + ob.h * 0.3, fn: () => this.drawObstacle(ctx, ob, scene.timeSec) });
    }

    for (let i = 0; i < scene.enemies.length; i++) {
      const e = scene.enemies[i];
      if (e.x < camX - 100 || e.x > camX + viewW + 100 || e.y < camY - 100 || e.y > camY + viewH + 100) continue;
      drawList.push({ y: e.y, fn: () => this.drawEnemy(ctx, e, scene.timeSec, scene.beatIndex) });
    }

    if (scene.boss) {
      const b = scene.boss;
      drawList.push({ y: b.y, fn: () => this.drawBoss(ctx, b, scene.timeSec, scene.beatIndex) });
    }

    drawList.push({ y: scene.phoebe.y, fn: () => this.drawHero(ctx, 'phoebe', scene.phoebe, scene.phoebeAnim, scene) });
    drawList.push({ y: scene.phrolova.y, fn: () => this.drawHero(ctx, 'phrolova', scene.phrolova, scene.phrolovaAnim, scene) });

    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) drawList[i].fn();

    // 16. Orbiting skewers
    this.drawOrbitSkewers(ctx, scene.phoebe, scene.orbitSkewers, scene.timeSec);

    // 17. Sniper Aiming Telegraph Lasers (bright warning lines before firing!)
    this.drawSniperTelegraphs(ctx, scene.enemies, scene.timeSec);

    // 18. Lasers & Projectiles
    this.drawLasers(ctx, scene.lasers);
    this.drawProjectiles(ctx, scene.projectiles, camX, camY, viewW, viewH, scene.timeSec);

    // 19. Particles & drifting petals
    particles.render(ctx);
    particles.renderAmbientPetals(ctx, camX, camY, viewW, viewH);

    // 20. Perimeter trees/bushes
    this.drawPerimeterTrees(ctx, scene.props, camX, camY, viewW, viewH, biomeStage);

    // 21. Overhead Emote Bubbles & Damage Texts
    this.drawOverheadBubbles(ctx, scene);
    particles.renderTexts(ctx);

    if (scene.isPlaying && scene.showCursorReticle) {
      this.drawCursorReticle(ctx, scene.mouseWorldX, scene.mouseWorldY, scene.beatPhase, scene.beatIndex);
    }

    ctx.restore();

    // 22. Stage 3 Dynamic Spotlight Masking & Biome Color Grading!
    if (biomeStage === 3) {
      this.drawOperaSpotlights(ctx, scene);
    } else if (biomeStage === 2) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 118, 36, 0.08)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    this.drawScreenAtmosphere(ctx, scene);
    if (scene.isPlaying) {
      this.drawOffscreenIndicators(ctx, scene);
    }
  }

  private drawPicnicPads(ctx: CanvasRenderingContext2D, pads: PicnicPad[], timeSec: number, stage: BiomeStage): void {
    for (const p of pads) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.roundRect(-p.w / 2 + 5, -p.h / 2 + 6, p.w, p.h, 14);
      ctx.fill();

      ctx.fillStyle = stage === 3 ? '#4c1d3d' : '#fff7e6';
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
      ctx.clip();
      ctx.fillStyle = p.variant === 0 ? 'rgba(225, 29, 72, 0.28)' : 'rgba(96, 165, 250, 0.28)';
      const cell = 24;
      for (let y = -p.h / 2; y < p.h / 2; y += cell * 2) ctx.fillRect(-p.w / 2, y, p.w, cell);
      for (let x = -p.w / 2; x < p.w / 2; x += cell * 2) ctx.fillRect(x, -p.h / 2, cell, p.h);
      ctx.restore();

      const glow = 0.55 + Math.sin(timeSec * 4 + p.x) * 0.2;
      ctx.strokeStyle = stage === 3 ? `rgba(250, 204, 21, ${glow})` : `rgba(225, 29, 72, ${glow})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
      ctx.stroke();

      ctx.fillStyle = stage === 3 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(185, 28, 28, 0.72)';
      ctx.font = 'bold 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ 加速垫', 0, p.h / 2 - 10);
      ctx.restore();
    }
  }

  private drawGrillVents(ctx: CanvasRenderingContext2D, vents: GrillVent[], timeSec: number): void {
    for (const v of vents) {
      ctx.save();
      ctx.translate(v.x, v.y);
      // Metal grate base
      ctx.fillStyle = v.state === 'fire' ? '#7c2d12' : '#292524';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 10);
      ctx.fill();
      ctx.stroke();

      // Bars
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 3;
      const horiz = v.w >= v.h;
      if (horiz) {
        for (let x = -v.w / 2 + 16; x < v.w / 2; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, -v.h / 2 + 4);
          ctx.lineTo(x, v.h / 2 - 4);
          ctx.stroke();
        }
      } else {
        for (let y = -v.h / 2 + 16; y < v.h / 2; y += 20) {
          ctx.beginPath();
          ctx.moveTo(-v.w / 2 + 4, y);
          ctx.lineTo(v.w / 2 - 4, y);
          ctx.stroke();
        }
      }

      if (v.state === 'warn') {
        const blink = 0.32 + Math.abs(Math.sin(timeSec * 18)) * 0.45;
        ctx.fillStyle = `rgba(250, 204, 21, ${blink})`;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 10);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#451a03';
        ctx.font = '900 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ 喷火预警', 0, 4);
      } else if (v.state === 'fire') {
        ctx.fillStyle = `rgba(234, 88, 12, ${0.72 + Math.sin(timeSec * 24) * 0.14})`;
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 - 4, -v.h / 2 - 4, v.w + 8, v.h + 8, 12);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.roundRect(-v.w / 2 + 10, -v.h / 2 + 10, v.w - 20, v.h - 20, 8);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShrinkingArenaRing(ctx: CanvasRenderingContext2D, radius: number, timeSec: number): void {
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    ctx.save();
    // Red burning petal danger zone outside radius
    ctx.fillStyle = 'rgba(159, 18, 57, 0.38)';
    ctx.beginPath();
    ctx.rect(-400, -400, WORLD_W + 800, WORLD_H + 800);
    ctx.arc(cx, cy, Math.max(80, radius), 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 8 + Math.sin(timeSec * 12) * 2;
    ctx.setLineDash([28, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(80, radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, ob: ArenaObstacle, timeSec: number): void {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    const flash = ob.hitFlash > 0;

    if (ob.kind === 'fence') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.roundRect(-ob.w / 2 + 4, -ob.h / 2 + 7, ob.w, ob.h, 6);
      ctx.fill();
      ctx.fillStyle = '#c48f5a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-ob.w / 2, -ob.h / 2, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e6bd8a';
      ctx.fillRect(-ob.w / 2 + 6, -ob.h / 2 + 5, ob.w - 12, 7);
    } else if (ob.kind === 'boulder') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(4, 14, ob.radius, ob.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9ca3af';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d1d5db';
      ctx.beginPath();
      ctx.arc(-10, -10, ob.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === 'crate') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(-ob.w / 2 + 4, -ob.h / 2 + 8, ob.w, ob.h);
      ctx.fillStyle = flash ? '#fff' : '#d99b52';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-ob.w / 2, -ob.h / 2, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-ob.w / 2 + 6, -ob.h / 2 + 6);
      ctx.lineTo(ob.w / 2 - 6, ob.h / 2 - 6);
      ctx.moveTo(ob.w / 2 - 6, -ob.h / 2 + 6);
      ctx.lineTo(-ob.w / 2 + 6, ob.h / 2 - 6);
      ctx.stroke();
    } else {
      // Explosive Red-Oil Charcoal Barrel!
      const lit = ob.fuseTimer > 0;
      const pulse = lit ? 1 + Math.sin(timeSec * 36) * 0.14 : 1;
      if (lit) {
        // Blast warning ring (0.5s fuse)
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 175, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.scale(pulse, pulse);
      ctx.fillStyle = flash || (lit && Math.floor(timeSec * 20) % 2 === 0) ? '#fde047' : '#dc2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-19, -24, 38, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔥', 0, 0);
    }
    ctx.restore();
  }

  private drawCaptureEvent(ctx: CanvasRenderingContext2D, ev: CaptureEventEntity, timeSec: number): void {
    const pct = Math.min(1, ev.progressSec / ev.requiredSec);
    ctx.save();
    ctx.translate(ev.x, ev.y);
    ctx.fillStyle = ev.inside ? 'rgba(250, 204, 21, 0.24)' : 'rgba(251, 191, 36, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, ev.radius, 0, Math.PI * 2);
    ctx.fill();

    // Base dashed ring
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, ev.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Capture radial progress arc
    if (pct > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, ev.radius - 6, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }

    // Center stall banner
    ctx.font = '34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍢', 0, -10 + Math.sin(timeSec * 5) * 4);
    ctx.fillStyle = '#fffcf4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.font = '900 15px "PingFang SC", sans-serif';
    const label = `${ev.name} ${Math.round(pct * 100)}%`;
    ctx.strokeText(label, 0, 26);
    ctx.fillText(label, 0, 26);
    ctx.restore();
  }

  private drawLasso(ctx: CanvasRenderingContext2D, trail: LassoTrailPoint[], flashes: LassoFlash[]): void {
    // Active 2.5s ribbon trail behind Phoebe
    if (trail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) {
        const a = i / trail.length;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(250, 204, 21, ${a * 0.65})` : `rgba(225, 29, 72, ${a * 0.6})`;
        ctx.lineWidth = 2.5 + a * 4.5;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Closed polygon绞杀 flash!
    for (const fl of flashes) {
      const alpha = Math.max(0, fl.life / fl.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(225, 29, 72, 0.34)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 7;
      ctx.beginPath();
      fl.polygon.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 5;
      ctx.font = '900 26px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(`收网 ×${fl.caughtCount}!`, fl.cx, fl.cy);
      ctx.fillText(`收网 ×${fl.caughtCount}!`, fl.cx, fl.cy);
      ctx.restore();
    }
  }

  private drawBufferLinks(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], timeSec: number): void {
    ctx.save();
    for (let i = 0; i < enemies.length; i++) {
      const buf = enemies[i];
      if (buf.kind !== 'tuba_buffer') continue;
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -timeSec * 40;
      for (let j = 0; j < enemies.length; j++) {
        const ally = enemies[j];
        if (ally.id === buf.id || ally.kind === 'tuba_buffer') continue;
        if (Math.hypot(ally.x - buf.x, ally.y - buf.y) <= 260) {
          ctx.beginPath();
          ctx.moveTo(buf.x, buf.y - 10);
          ctx.lineTo(ally.x, ally.y - 10);
          ctx.stroke();
        }
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawAssassinWarnings(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], timeSec: number): void {
    for (const e of enemies) {
      if (e.kind !== 'metronome_assassin' || e.teleportWarnTimer <= 0) continue;
      ctx.save();
      ctx.translate(e.teleportTargetX, e.teleportTargetY);
      ctx.strokeStyle = '#ff1744';
      ctx.fillStyle = `rgba(255, 23, 68, ${0.18 + Math.sin(timeSec * 25) * 0.1})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('突袭!', 0, 5);
      ctx.restore();
    }
  }

  private drawSniperTelegraphs(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], timeSec: number): void {
    for (const e of enemies) {
      if (e.kind !== 'offkey_sniper' || e.sniperState !== 'aiming') continue;
      const urgency = 1 - e.aimTimer / 1.2;
      ctx.save();
      ctx.strokeStyle = urgency > 0.72 ? '#ff1744' : 'rgba(239, 68, 68, 0.78)';
      ctx.lineWidth = urgency > 0.72 ? 4 + Math.sin(timeSec * 50) * 1.5 : 2;
      ctx.setLineDash(urgency > 0.72 ? [] : [10, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 8);
      ctx.lineTo(e.x + Math.cos(e.aimAngle) * 760, e.y - 8 + Math.sin(e.aimAngle) * 760);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private drawGroundProps(
    ctx: CanvasRenderingContext2D,
    props: PicnicProp[],
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    stage: BiomeStage
  ): void {
    for (const p of props) {
      if (p.kind === 'tree' || p.kind === 'bush') continue;
      if (p.x < camX - 60 || p.x > camX + viewW + 60 || p.y < camY - 60 || p.y > camY + viewH + 60) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);
      if (p.kind === 'flowers' && stage < 3) {
        const colors = stage === 2 ? ['#fed7aa', '#fdba74', '#fef08a'] : ['#fff5d6', '#ffc4d6', '#d4e8ff'];
        ctx.fillStyle = colors[p.colorVariant % colors.length];
        for (let k = 0; k < 3; k++) {
          const ox = (k - 1) * 12;
          ctx.beginPath();
          ctx.arc(ox, k % 2 ? 4 : -4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'lily_patch') {
        ctx.strokeStyle = stage === 3 ? '#ff385c' : '#c94356';
        ctx.lineWidth = 2;
        for (let k = 0; k < 7; k++) {
          const a = (k * Math.PI * 2) / 7;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(a + 0.25) * 9, Math.sin(a + 0.25) * 9, Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawArenaFence(ctx: CanvasRenderingContext2D, stage: BiomeStage): void {
    const x0 = WORLD_MARGIN - 24;
    const y0 = WORLD_MARGIN - 24;
    const w = WORLD_W - (WORLD_MARGIN - 24) * 2;
    const h = WORLD_H - (WORLD_MARGIN - 24) * 2;
    ctx.save();
    ctx.strokeStyle = stage === 3 ? '#be123c' : stage === 2 ? '#c2410c' : '#b9895b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 42);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawPerimeterTrees(
    ctx: CanvasRenderingContext2D,
    props: PicnicProp[],
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    stage: BiomeStage
  ): void {
    for (const p of props) {
      if (p.kind !== 'tree' && p.kind !== 'bush') continue;
      if (p.x < camX - 100 || p.x > camX + viewW + 100 || p.y < camY - 100 || p.y > camY + viewH + 100) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      const r = p.kind === 'tree' ? 52 : 34;
      const fills =
        stage === 3 ? ['#4c1d3d', '#3b152c'] : stage === 2 ? ['#b45309', '#9a3412'] : ['#78b85c', '#69a853'];
      ctx.fillStyle = fills[p.colorVariant % fills.length];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGroundZones(ctx: CanvasRenderingContext2D, zones: GroundZone[], timeSec: number, beatPhase: number): void {
    for (const z of zones) {
      const lifeRatio = Math.max(0, Math.min(1, z.life / z.maxLife));
      ctx.save();
      if (z.kind === 'burn' || z.kind === 'lasso_burn') {
        const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius);
        grad.addColorStop(0, `rgba(255, 168, 42, ${0.46 * lifeRatio})`);
        grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'enemy_fire') {
        const pulse = 1 + Math.sin(timeSec * 14 + z.id) * 0.06;
        ctx.fillStyle = `rgba(220, 38, 38, ${0.38 * lifeRatio})`;
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.85 * lifeRatio})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (z.kind === 'grill') {
        ctx.translate(z.x, z.y);
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, z.radius);
        grad.addColorStop(0, `rgba(255, 196, 61, ${0.52 * lifeRatio})`);
        grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'vip_field') {
        ctx.translate(z.x, z.y);
        ctx.fillStyle = 'rgba(255, 244, 204, 0.16)';
        ctx.strokeStyle = 'rgba(219, 39, 119, 0.7)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([14, 10]);
        ctx.rotate(timeSec * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (z.kind === 'picnic_basket_warn') {
        const prog = 1 - lifeRatio;
        ctx.strokeStyle = '#10b981';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '38px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧺', z.x, z.y - (1 - prog) * 190);
      } else if (z.kind === 'boss_telegraph_circle') {
        const prog = 1 - lifeRatio;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.9)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * prog, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'boss_fire_line' && z.x2 !== undefined && z.y2 !== undefined) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 * lifeRatio})`;
        ctx.lineWidth = z.radius * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(z.x2, z.y2);
        ctx.stroke();
      } else if (z.kind === 'boss_safe_zone') {
        const pulse = 1 + (1 - beatPhase) * 0.08;
        ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dcfce7';
        ctx.font = 'bold 16px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('安全区', z.x, z.y + 5);
      } else if (z.kind === 'lily_blast_echo') {
        ctx.fillStyle = `rgba(225, 29, 72, ${0.34 * lifeRatio})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * (1.2 - lifeRatio * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawBeatAndParryRings(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { phoebe, phrolova, beatPhase, beatIndex, anyBeatUnlocked, overdriveActive } = scene;
    const isTarget = overdriveActive || anyBeatUnlocked || beatIndex === 3;
    const shrink = 1 - beatPhase;

    // Subtle 115px Parry Zone indicator around Phoebe so players judge purple orb timing cleanly!
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 70, 239, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(phoebe.x, phoebe.y - 10, PARRY_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.translate(phrolova.x, phrolova.y + 6);
    ctx.strokeStyle = isTarget ? (overdriveActive ? '#facc15' : '#e11d48') : 'rgba(255,250,238,0.5)';
    ctx.lineWidth = isTarget ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 28, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isTarget ? '#ff385c' : 'rgba(245, 185, 66, 0.65)';
    ctx.globalAlpha = 0.28 + (1 - shrink) * 0.72;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46 + shrink * 52, (46 + shrink * 52) * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawTether(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const x1 = scene.phoebe.x;
    const y1 = scene.phoebe.y - 18;
    const x2 = scene.phrolova.x;
    const y2 = scene.phrolova.y - 18;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const { tetherState, tetherVibAmp, tetherVibPhase, tetherLaserMode, overdriveActive, slingshotChargeRatio } = scene;

    const drawRibbon = (offset: number, color: string, width: number, phaseShift: number, ampScale: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const segs = 22;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const env = Math.sin(t * Math.PI);
        const wave = Math.sin(t * 10 + tetherVibPhase + phaseShift) * tetherVibAmp * ampScale * env;
        const px = x1 + dx * t + nx * (wave + offset * env);
        const py = y1 + dy * t + ny * (wave + offset * env);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };

    ctx.save();
    if (tetherState === 'slingshot') {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18;
      drawRibbon(0, '#ff1744', 6 + slingshotChargeRatio * 7, 0, 0.3);
      drawRibbon(0, '#fef08a', 3, Math.PI, 0.2);

      // Bold slingshot launch arrow pointing opposite pull vector!
      const lnx = -dx / len;
      const lny = -dy / len;
      const arrowLen = 85 + slingshotChargeRatio * 145;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + lnx * arrowLen, y1 + lny * arrowLen);
      ctx.stroke();
      ctx.fillStyle = '#ff1744';
      ctx.translate(x1 + lnx * arrowLen, y1 + lny * arrowLen);
      ctx.rotate(Math.atan2(lny, lnx));
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
    } else if (overdriveActive || tetherLaserMode) {
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 16;
      drawRibbon(-15, 'rgba(251, 191, 36, 0.85)', 6, 0, 0.9);
      drawRibbon(0, '#fff7cc', 9, 1.5, 0.4);
      drawRibbon(15, 'rgba(225, 29, 72, 0.85)', 6, 3.1, 0.9);
    } else if (tetherState === 'danger') {
      drawRibbon(0, '#fb7185', 8, 0, 1.1);
      drawRibbon(0, '#fff2b2', 3.5, Math.PI, 0.7);
    } else if (tetherState === 'taut') {
      drawRibbon(4, 'rgba(245, 185, 66, 0.92)', 5.5, 0, 0.9);
      drawRibbon(-4, 'rgba(201, 67, 86, 0.92)', 4.5, Math.PI, 0.9);
    } else {
      drawRibbon(0, 'rgba(245, 185, 66, 0.52)', 3.5, 0, 0.6);
      drawRibbon(0, 'rgba(201, 67, 86, 0.48)', 2.5, Math.PI, 0.6);
    }
    ctx.restore();
  }

  private drawHero(
    ctx: CanvasRenderingContext2D,
    char: 'phoebe' | 'phrolova',
    entity: CharacterEntity,
    anim: SpriteAnimState,
    scene: RenderScene
  ): void {
    const spriteSet = this.assets.sprites[char];
    const targetH = 104;

    for (const imgRec of entity.afterimages) {
      const sp = spriteSet[imgRec.view];
      const dw = targetH * (sp.width / sp.height);
      ctx.save();
      ctx.globalAlpha = Math.max(0, imgRec.life * 0.45);
      ctx.translate(imgRec.x, imgRec.y + 12);
      if (imgRec.flipX) ctx.scale(-1, 1);
      ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(entity.x, entity.y);

    // Shadow
    ctx.fillStyle = 'rgba(77, 54, 44, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slingshot ballistic aura
    if (char === 'phoebe' && entity.slingshotTimer > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(255, 80, 40, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -28, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Spotlight buff glow
    if (scene.inSpotlight) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 10, 38, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (char === 'phoebe' && scene.shieldReady) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -32, 48 + Math.sin(scene.timeSec * 4) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    const blink = entity.invulnTimer > 0 && Math.floor(scene.timeSec * 18) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.65;

    ctx.translate(0, 12 + anim.hopY);
    ctx.rotate(anim.tiltRad);
    ctx.scale(anim.flipX ? -anim.scaleX : anim.scaleX, anim.scaleY);

    const sp = spriteSet[anim.view];
    const dw = targetH * (sp.width / sp.height);
    ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);

    if (entity.hitFlash > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(255, 255, 255, ${entity.hitFlash * 0.7})`;
      ctx.fillRect(-dw / 2, -targetH, dw, targetH);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  private drawOrbitSkewers(ctx: CanvasRenderingContext2D, phoebe: CharacterEntity, skewers: OrbitSkewer[], timeSec: number): void {
    for (const sk of skewers) {
      const sx = phoebe.x + Math.cos(sk.angle) * sk.radius;
      const sy = phoebe.y - 18 + Math.sin(sk.angle) * sk.radius * 0.85;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sk.angle + Math.PI / 2 + Math.sin(timeSec * 12) * 0.1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();
      const meatCols = ['#b45309', '#16a34a', '#c2410c', '#9a3412'];
      for (let m = 0; m < 4; m++) {
        ctx.fillStyle = meatCols[m];
        ctx.beginPath();
        ctx.roundRect(-12 + m * 7.5, -5.5, 7, 11, 2.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, timeSec: number, beatIndex: number): void {
    const bob = Math.sin(timeSec * 7 + e.wobblePhase) * 3.5;
    const flash = e.hitFlash > 0;
    const scale = e.elite ? 1.24 : e.isClone ? 0.85 : 1;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.65, e.radius * 0.85, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tuba buffer shield halo on buffed allies
    if (e.shieldedByBuffer) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spider-lily mark
    if (e.lilyMarked) {
      const lilyPulse = beatIndex === 3 ? 1.28 : 1 + Math.sin(timeSec * 8) * 0.1;
      ctx.save();
      ctx.translate(0, 6);
      ctx.scale(lilyPulse, lilyPulse * 0.72);
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 2.6;
      for (let p = 0; p < 8; p++) {
        const a = (p * Math.PI * 2) / 8 + timeSec * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a + 0.35) * 18, Math.sin(a + 0.35) * 18, Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.translate(0, bob);
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;

    if (e.kind === 'queue_shield') {
      ctx.fillStyle = flash ? '#fff' : '#64748b';
      ctx.beginPath();
      ctx.arc(0, -2, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!e.shieldBroken) {
        const ang = Math.atan2(e.facingY, e.facingX);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, -2, 25, ang - 0.9, ang + 0.9);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 29, ang - 0.9, ang + 0.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-6, -5, 3, 0, Math.PI * 2);
      ctx.arc(6, -5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'offkey_sniper') {
      ctx.fillStyle = flash ? '#fff' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-16, -16, 32, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◎', 0, 5);
    } else if (e.kind === 'charcoal_thrower') {
      ctx.fillStyle = flash ? '#fff' : '#57534e';
      ctx.beginPath();
      ctx.roundRect(-16, -15, 32, 28, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(0, -18, 6 + Math.sin(timeSec * 14) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-5, -1, 2.6, 0, Math.PI * 2);
      ctx.arc(5, -1, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'metronome_assassin') {
      ctx.fillStyle = flash ? '#fff' : '#eab308';
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(18, 15);
      ctx.lineTo(-18, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'tuba_buffer') {
      ctx.fillStyle = flash ? '#fff' : '#0d9488';
      ctx.beginPath();
      ctx.arc(0, -2, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📯', 0, 5);
    } else {
      // choir_ghost: purple-crimson parry-orb singer!
      ctx.fillStyle = flash ? '#fff' : '#c026d3';
      ctx.beginPath();
      ctx.arc(0, -4, 17, Math.PI, 0);
      ctx.lineTo(17, 13);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 14);
      ctx.lineTo(-8, 8);
      ctx.lineTo(-17, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♪', 0, 3);
    }

    ctx.restore();

    // Elite affix tag pill
    if (e.elite && e.affix) {
      const meta = AFFIX_META[e.affix];
      ctx.save();
      ctx.fillStyle = meta.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(e.x - 30, e.y - e.radius - 32, 60, 18, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`精英·${meta.label}`, e.x, e.y - e.radius - 19);
      ctx.restore();
    }

    // Execute mark (<=25% HP -> press Space to INSTANT KILL!)
    if (e.executeReady) {
      ctx.save();
      const bounce = Math.sin(timeSec * 18) * 3;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 3;
      ctx.font = '900 16px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('斩!', e.x, e.y - e.radius - (e.elite ? 40 : 18) + bounce);
      ctx.fillText('斩!', e.x, e.y - e.radius - (e.elite ? 40 : 18) + bounce);
      ctx.restore();
    }

    // Mini HP bar
    if (e.hp < e.maxHp) {
      const bw = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 5);
      ctx.fillStyle = e.executeReady ? '#facc15' : e.elite ? '#fb923c' : '#fb7185';
      ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 11, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, timeSec: number, beatIndex: number): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    const pulse = 1 + (beatIndex === 3 ? 0.08 : 0) + Math.sin(timeSec * 5) * 0.03;

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, b.radius * 0.72, b.radius * 0.96, b.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    if (b.lilyMarked) {
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + timeSec;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(Math.cos(a + 0.3) * b.radius * 1.1, Math.sin(a + 0.3) * b.radius * 0.7, Math.cos(a) * b.radius * 1.35, Math.sin(a) * b.radius * 0.9);
        ctx.stroke();
      }
    }

    ctx.scale(pulse, pulse);
    const flash = b.hitFlash > 0;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;

    const kind: BossKind = b.kind;
    if (kind === 'tuba_giant') {
      ctx.fillStyle = flash ? '#fff' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.ellipse(0, -b.radius * 0.62, b.radius * 0.56, b.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (kind === 'charcoal_knight') {
      ctx.fillStyle = flash ? '#fff' : '#44403c';
      ctx.beginPath();
      ctx.roundRect(-42, -46, 84, 86, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-38, -2, 76, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-24, -22, 48, 11);
    } else {
      ctx.fillStyle = flash ? '#fff' : b.phase === 2 ? '#9333ea' : '#be123c';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(56, 36);
      ctx.lineTo(0, 50);
      ctx.lineTo(-56, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(-14, -70);
      ctx.lineTo(0, -52);
      ctx.lineTo(14, -70);
      ctx.lineTo(26, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (b.shield > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPickups(
    ctx: CanvasRenderingContext2D,
    pickups: PickupEntity[],
    timeSec: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): void {
    for (const p of pickups) {
      if (p.x < camX - 40 || p.x > camX + viewW + 40 || p.y < camY - 40 || p.y > camY + viewH + 40) continue;
      const bob = Math.sin(timeSec * 5 + p.bobPhase) * 3.5;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      if (p.kind === 'xp') {
        ctx.fillStyle = p.value >= 25 ? '#fbbf24' : '#60a5fa';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.value >= 25 ? 8.5 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const emoji =
          p.kind === 'skewer' ? '🍢' : p.kind === 'chili' ? '🌶️' : p.kind === 'charred' ? '🔥' : p.kind === 'relic_orb' ? '🎁' : '🎫';
        ctx.fillText(emoji, 0, 0);
      }
      ctx.restore();
    }
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    projs: ProjectileEntity[],
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    timeSec: number
  ): void {
    for (const p of projs) {
      if (p.x < camX - 50 || p.x > camX + viewW + 50 || p.y < camY - 50 || p.y > camY + viewH + 50) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.parried) {
        // Golden homing counter-bolt (300% DMG!)
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.parryable) {
        // High-contrast pulsing purple-crimson PARRYABLE orb!
        const pulse = 1 + Math.sin(timeSec * 16 + p.id) * 0.16;
        ctx.scale(pulse, pulse);
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ff1e6a';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-2, -2, p.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'baton_ray') {
        ctx.fillStyle = '#fff0f3';
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.6, p.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'starlight') {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? p.radius * 1.25 : p.radius * 0.52;
          const a = (k * Math.PI) / 5;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'deadeye_note') {
        ctx.fillStyle = '#8b5cf6';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('♪', 0, 0);
        ctx.fillText('♪', 0, 0);
      } else if (p.kind === 'ticket_blade') {
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-12, -6, 24, 12, 3);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'coal_lob') {
        ctx.fillStyle = '#7c2d12';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawLasers(ctx: CanvasRenderingContext2D, lasers: LaserBeam[]): void {
    for (const l of lasers) {
      const alpha = Math.max(0, l.life / l.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * (0.65 + alpha * 0.5);
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(2, l.width * 0.34);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawOperaSpotlights(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { viewW, viewH, camX, camY, spotlights } = scene;
    if (this.lightMaskCanvas.width !== viewW || this.lightMaskCanvas.height !== viewH) {
      this.lightMaskCanvas.width = viewW;
      this.lightMaskCanvas.height = viewH;
    }
    const lc = this.lightMaskCanvas.getContext('2d')!;
    lc.clearRect(0, 0, viewW, viewH);
    lc.fillStyle = 'rgba(20, 8, 24, 0.56)';
    lc.fillRect(0, 0, viewW, viewH);
    lc.globalCompositeOperation = 'destination-out';
    for (const sp of spotlights) {
      const sx = sp.x - camX;
      const sy = sp.y - camY;
      const grad = lc.createRadialGradient(sx, sy, sp.radius * 0.25, sx, sy, sp.radius);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = grad;
      lc.beginPath();
      lc.arc(sx, sy, sp.radius, 0, Math.PI * 2);
      lc.fill();
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightMaskCanvas, 0, 0);

    // Subtle golden spotlight ring outline
    ctx.save();
    for (const sp of spotlights) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sp.x - camX, sp.y - camY, sp.radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
      ctx.font = 'bold 12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ 聚光灯 +60%伤害', sp.x - camX, sp.y - camY - sp.radius * 0.8 + 18);
    }
    ctx.restore();
  }

  private drawOverheadBubbles(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    for (const bub of scene.overheadBubbles) {
      const target = bub.character === 'phoebe' ? scene.phoebe : scene.phrolova;
      const t = 1 - bub.life / bub.maxLife;
      const pop = t < 0.14 ? t / 0.14 : t > 0.85 ? (1 - t) / 0.15 : 1;
      const scale = 0.3 + 0.7 * Math.sin(Math.min(1, pop) * (Math.PI / 2));
      ctx.save();
      ctx.translate(target.x, target.y - 122);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#fffcf4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-38, -38, 76, 76, 18);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(this.assets.emotes[bub.character][bub.emote as EmoteIndex], -32, -32, 64, 64);
      ctx.restore();
    }
  }

  private drawCursorReticle(ctx: CanvasRenderingContext2D, x: number, y: number, beatPhase: number, beatIndex: number): void {
    const r = 13 + (beatIndex === 3 ? (1 - beatPhase) * 6 : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = beatIndex === 3 ? '#e11d48' : '#fff9ed';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawScreenAtmosphere(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    if (!scene.overdriveActive) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, scene.viewW - 10, scene.viewH - 10);
    ctx.restore();
  }

  private drawOffscreenIndicators(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const targets: Array<{ x: number; y: number; color: string; label: string }> = [];
    if (scene.boss) targets.push({ x: scene.boss.x, y: scene.boss.y, color: '#e11d48', label: 'BOSS' });
    if (scene.captureEvent) targets.push({ x: scene.captureEvent.x, y: scene.captureEvent.y, color: '#facc15', label: '抢点' });

    for (const tg of targets) {
      const sx = tg.x - scene.camX;
      const sy = tg.y - scene.camY;
      const pad = 48;
      if (sx > pad && sx < scene.viewW - pad && sy > pad && sy < scene.viewH - pad) continue;
      const ang = Math.atan2(sy - scene.viewH / 2, sx - scene.viewW / 2);
      const ix = Math.max(pad, Math.min(scene.viewW - pad, scene.viewW / 2 + Math.cos(ang) * (scene.viewW * 0.44)));
      const iy = Math.max(pad + 60, Math.min(scene.viewH - pad - 60, scene.viewH / 2 + Math.sin(ang) * (scene.viewH * 0.38)));
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = tg.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
