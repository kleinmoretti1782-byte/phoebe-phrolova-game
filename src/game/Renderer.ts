import type { LoadedAssets } from '../engine/AssetLoader';
import type { ParticleSystem } from '../engine/ParticleSystem';
import type { SpriteAnimState } from '../engine/SpriteAnimator';
import {
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BossKind,
  type EmoteIndex,
} from './types';
import type {
  BossEntity,
  CharacterEntity,
  EnemyEntity,
  GroundZone,
  LaserBeam,
  OrbitSkewer,
  OverheadEmoteBubble,
  PicnicProp,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
} from './Entities';
import type { TetherState } from './TetherPhysics';

export interface RenderScene {
  timeSec: number;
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
  overdriveActive: boolean;
  overdriveRatio: number;
  hyperRatio: number;
  conductorRatio: number;
  shieldReady: boolean;
  props: PicnicProp[];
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
  private grassTileCanvas: HTMLCanvasElement;

  constructor(private readonly assets: LoadedAssets) {
    this.grassTileCanvas = this.createGrassTile();
  }

  private createGrassTile(): HTMLCanvasElement {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;

    // Soft sunlit meadow green base — matches the fresh cel-shaded storybook cover art!
    g.fillStyle = '#a8d585';
    g.fillRect(0, 0, size, size);

    // Subtle painterly warm sunlit patches
    const patches = [
      { x: 48, y: 52, r: 58, col: 'rgba(196, 232, 148, 0.45)' },
      { x: 185, y: 140, r: 64, col: 'rgba(192, 229, 144, 0.40)' },
      { x: 120, y: 220, r: 48, col: 'rgba(146, 198, 114, 0.35)' },
      { x: 220, y: 40, r: 44, col: 'rgba(142, 194, 110, 0.30)' },
    ];
    for (const p of patches) {
      const grad = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      grad.addColorStop(0, p.col);
      grad.addColorStop(1, 'rgba(168, 213, 133, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
    }

    // Tiny hand-drawn grass tufts & clover dots (seeded deterministically)
    let s = 4219;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      g.strokeStyle = rand() > 0.45 ? 'rgba(98, 148, 72, 0.42)' : 'rgba(220, 245, 178, 0.52)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x - 3, y - 6, x - 5, y - 9);
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 2, y - 7, x + 5, y - 10);
      g.stroke();
    }

    // Tiny wildflower dots
    for (let i = 0; i < 9; i++) {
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

  render(ctx: CanvasRenderingContext2D, scene: RenderScene, particles: ParticleSystem): void {
    const { viewW, viewH, camX, camY, shakeX, shakeY } = scene;
    if (!this.grassPattern) {
      this.grassPattern = ctx.createPattern(this.grassTileCanvas, 'repeat');
    }

    ctx.save();
    // Base lush outer meadow tone
    ctx.fillStyle = '#89be6d';
    ctx.fillRect(0, 0, viewW, viewH);

    // Apply camera transform
    ctx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));

    // 1. Meadow grass tile
    if (this.grassPattern) {
      ctx.fillStyle = this.grassPattern;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 2. Picnic blankets & ground flower decorations
    this.drawGroundProps(ctx, scene.props, camX, camY, viewW, viewH);

    // 3. Soft storybook wooden garden fence around arena perimeter
    this.drawArenaFence(ctx);

    // 4. Ground zones (VIP field, burn puddles, BBQ grill, boss telegraphs & safe zones)
    this.drawGroundZones(ctx, scene.groundZones, scene.timeSec, scene.beatPhase);

    // 5. Shockwave rings on ground
    for (let i = 0; i < scene.shockwaves.length; i++) {
      const r = scene.shockwaves[i];
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Phrolova Beat Resonance Ring right on the ground (clear diegetic beat cue!)
    if (scene.isPlaying) {
      this.drawPhrolovaBeatRing(ctx, scene);
    }

    // 7. Emotion Resonance Tether (behind/between both heroes!)
    this.drawTether(ctx, scene);

    // 8. Pickups (XP notes, skewers, chili, charred skewers, tickets)
    this.drawPickups(ctx, scene.pickups, scene.timeSec, camX, camY, viewW, viewH);

    // 9. Depth-sorted characters, enemies, boss, and orbiting skewers
    const drawList: Array<{ y: number; fn: () => void }> = [];

    for (let i = 0; i < scene.enemies.length; i++) {
      const e = scene.enemies[i];
      if (e.x < camX - 90 || e.x > camX + viewW + 90 || e.y < camY - 90 || e.y > camY + viewH + 90) continue;
      drawList.push({ y: e.y, fn: () => this.drawEnemy(ctx, e, scene.timeSec, scene.beatIndex) });
    }

    if (scene.boss) {
      const b = scene.boss;
      drawList.push({ y: b.y, fn: () => this.drawBoss(ctx, b, scene.timeSec, scene.beatIndex) });
    }

    drawList.push({
      y: scene.phoebe.y,
      fn: () => this.drawHero(ctx, 'phoebe', scene.phoebe, scene.phoebeAnim, scene),
    });

    drawList.push({
      y: scene.phrolova.y,
      fn: () => this.drawHero(ctx, 'phrolova', scene.phrolova, scene.phrolovaAnim, scene),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) drawList[i].fn();

    // 10. Orbiting skewers around Phoebe
    this.drawOrbitSkewers(ctx, scene.phoebe, scene.orbitSkewers, scene.timeSec);

    // 11. Lasers (Duet Overdrive / Duet Resonator / Final Boss rotating beams)
    this.drawLasers(ctx, scene.lasers);

    // 12. Projectiles
    this.drawProjectiles(ctx, scene.projectiles, camX, camY, viewW, viewH);

    // 13. Particles & drifting petals
    particles.render(ctx);
    particles.renderAmbientPetals(ctx, camX, camY, viewW, viewH);

    // 14. Perimeter trees/bushes overlapping edges
    this.drawPerimeterTrees(ctx, scene.props, camX, camY, viewW, viewH);

    // 15. Overhead Emote Bubbles (`1`~`6` or dramatic event reactions!)
    this.drawOverheadBubbles(ctx, scene);

    // 16. Floating Damage Texts
    particles.renderTexts(ctx);

    // 17. Subtle cursor aiming reticle in world space
    if (scene.isPlaying && scene.showCursorReticle) {
      this.drawCursorReticle(ctx, scene.mouseWorldX, scene.mouseWorldY, scene.beatPhase, scene.beatIndex);
    }

    ctx.restore();

    // 18. Screen-space overlays (soft sunlit corners / Overdrive golden-crimson stage border / edge pointers)
    this.drawScreenAtmosphere(ctx, scene);
    if (scene.isPlaying) {
      this.drawOffscreenIndicators(ctx, scene);
    }
  }

  private drawGroundProps(
    ctx: CanvasRenderingContext2D,
    props: PicnicProp[],
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): void {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.kind === 'tree' || p.kind === 'bush') continue;
      if (p.x < camX - 240 || p.x > camX + viewW + 240 || p.y < camY - 240 || p.y > camY + viewH + 240) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);

      if (p.kind === 'blanket') {
        const bw = 200;
        const bh = 148;
        // Soft ground shadow
        ctx.fillStyle = 'rgba(77, 54, 44, 0.14)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2 + 5, -bh / 2 + 6, bw, bh, 14);
        ctx.fill();

        // Warm cream base
        ctx.fillStyle = '#fff5e0';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
        ctx.fill();

        // Gingham check stripes (rose-red or soft sky-blue matching the duo!)
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
        ctx.clip();
        ctx.fillStyle = p.colorVariant === 0 ? 'rgba(219, 86, 102, 0.25)' : 'rgba(104, 152, 232, 0.25)';
        const cell = 25;
        for (let y = -bh / 2; y < bh / 2; y += cell * 2) {
          ctx.fillRect(-bw / 2, y, bw, cell);
        }
        for (let x = -bw / 2; x < bw / 2; x += cell * 2) {
          ctx.fillRect(x, -bh / 2, cell, bh);
        }
        ctx.restore();

        // Cute stitched border
        ctx.strokeStyle = 'rgba(77, 54, 44, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
        ctx.stroke();
      } else if (p.kind === 'flowers') {
        const colors = ['#fff5d6', '#ffc4d6', '#d4e8ff', '#ffe294'];
        const c = colors[p.colorVariant % colors.length];
        for (let k = 0; k < 3; k++) {
          const ox = (k - 1) * 14;
          const oy = k % 2 === 0 ? -4 : 5;
          ctx.fillStyle = c;
          for (let pet = 0; pet < 5; pet++) {
            const a = (pet * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(ox + Math.cos(a) * 4.5, oy + Math.sin(a) * 4.5, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#f5b942';
          ctx.beginPath();
          ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'lily_patch') {
        // Decorative miniature spider-lily accent
        ctx.strokeStyle = '#c94356';
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 7; k++) {
          const a = (k * Math.PI * 2) / 7;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(a + 0.25) * 9, Math.sin(a + 0.25) * 9, Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.stroke();
        }
        ctx.fillStyle = '#f78897';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawArenaFence(ctx: CanvasRenderingContext2D): void {
    const x0 = WORLD_MARGIN - 24;
    const y0 = WORLD_MARGIN - 24;
    const w = WORLD_W - (WORLD_MARGIN - 24) * 2;
    const h = WORLD_H - (WORLD_MARGIN - 24) * 2;

    ctx.save();
    // Outer soft lawn border shade
    ctx.strokeStyle = 'rgba(77, 54, 44, 0.25)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 42);
    ctx.stroke();

    // Warm wooden picket fence rail
    ctx.strokeStyle = '#b9895b';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 42);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 42);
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
    viewH: number
  ): void {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.kind !== 'tree' && p.kind !== 'bush') continue;
      if (p.x < camX - 110 || p.x > camX + viewW + 110 || p.y < camY - 110 || p.y > camY + viewH + 110) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      const r = p.kind === 'tree' ? 52 : 34;

      // Shadow
      ctx.fillStyle = 'rgba(77, 54, 44, 0.16)';
      ctx.beginPath();
      ctx.ellipse(6, 14, r * 0.96, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      const fills = ['#78b85c', '#69a853', '#84c567'];
      ctx.fillStyle = fills[p.colorVariant % fills.length];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sunlit crown highlight
      ctx.fillStyle = 'rgba(218, 245, 168, 0.48)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.25, r * 0.46, 0, Math.PI * 2);
      ctx.fill();

      if (p.kind === 'bush') {
        ctx.fillStyle = p.colorVariant === 0 ? '#ffbfd0' : '#fff3b0';
        ctx.beginPath();
        ctx.arc(-10, -4, 4.5, 0, Math.PI * 2);
        ctx.arc(11, 5, 4, 0, Math.PI * 2);
        ctx.arc(3, -12, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawGroundZones(
    ctx: CanvasRenderingContext2D,
    zones: GroundZone[],
    timeSec: number,
    beatPhase: number
  ): void {
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      const lifeRatio = Math.max(0, Math.min(1, z.life / z.maxLife));
      ctx.save();

      if (z.kind === 'burn') {
        const pulse = 1 + Math.sin(timeSec * 12 + z.id) * 0.08;
        const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius * pulse);
        grad.addColorStop(0, `rgba(255, 152, 36, ${0.46 * lifeRatio})`);
        grad.addColorStop(0.7, `rgba(234, 88, 12, ${0.32 * lifeRatio})`);
        grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'grill') {
        // Hell BBQ Symphony giant crimson-flame grill mandala!
        ctx.translate(z.x, z.y);
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, z.radius);
        grad.addColorStop(0, `rgba(255, 196, 61, ${0.52 * lifeRatio})`);
        grad.addColorStop(0.65, `rgba(225, 29, 72, ${0.38 * lifeRatio})`);
        grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();

        // Grill grate lines
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.85, 0, Math.PI * 2);
        ctx.clip();
        ctx.rotate(timeSec * 0.45);
        ctx.strokeStyle = `rgba(77, 54, 44, ${0.35 * lifeRatio})`;
        ctx.lineWidth = 4;
        for (let offset = -z.radius; offset <= z.radius; offset += 24) {
          ctx.beginPath();
          ctx.moveTo(offset, -z.radius);
          ctx.lineTo(offset, z.radius);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = `rgba(251, 146, 60, ${0.85 * lifeRatio})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.86, 0, Math.PI * 2);
        ctx.stroke();
      } else if (z.kind === 'vip_field') {
        // Moving VIP Picnic Sanctuary!
        ctx.translate(z.x, z.y);
        const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(255, 244, 204, 0.24)');
        grad.addColorStop(0.85, 'rgba(244, 114, 182, 0.16)');
        grad.addColorStop(1, 'rgba(244, 114, 182, 0.02)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(219, 39, 119, 0.65)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([14, 10]);
        ctx.rotate(timeSec * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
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

        // Falling basket silhouette shadow
        const basketY = z.y - (1 - prog) * 190;
        ctx.font = '38px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧺', z.x, basketY);
      } else if (z.kind === 'boss_telegraph_circle') {
        const prog = 1 - lifeRatio;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * prog, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'boss_fire_line' && z.x2 !== undefined && z.y2 !== undefined) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.42 + Math.sin(timeSec * 16) * 0.18})`;
        ctx.lineWidth = z.radius * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(z.x2, z.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 210, 74, ${0.85 * lifeRatio})`;
        ctx.lineWidth = Math.max(4, z.radius * 0.85);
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

        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 16px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('安全区', z.x, z.y + 5);
      } else if (z.kind === 'lily_blast_echo') {
        ctx.fillStyle = `rgba(225, 29, 72, ${0.32 * lifeRatio})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * (1.2 - lifeRatio * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawPhrolovaBeatRing(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { phrolova, beatPhase, beatIndex, anyBeatUnlocked, overdriveActive } = scene;
    const isTargetBeat = overdriveActive || anyBeatUnlocked || beatIndex === 3;
    const shrink = 1 - beatPhase; // 1 -> 0 over each beat
    const targetR = 46;
    const approachR = targetR + shrink * 54;

    ctx.save();
    ctx.translate(phrolova.x, phrolova.y + 6);

    // Base target circle
    ctx.strokeStyle = isTargetBeat
      ? overdriveActive
        ? 'rgba(250, 204, 21, 0.92)'
        : 'rgba(201, 67, 86, 0.88)'
      : 'rgba(255, 250, 238, 0.55)';
    ctx.lineWidth = isTargetBeat ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, targetR, targetR * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Shrinking beat cue ring
    ctx.strokeStyle = isTargetBeat ? '#ff385c' : 'rgba(245, 185, 66, 0.65)';
    ctx.lineWidth = isTargetBeat ? 4 : 2;
    ctx.globalAlpha = 0.25 + (1 - shrink) * 0.75;
    ctx.beginPath();
    ctx.ellipse(0, 0, approachR, approachR * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Beat number dots around Phrolova
    for (let b = 0; b < 4; b++) {
      const a = Math.PI * 0.2 + (b * Math.PI * 0.6) / 3;
      const dx = Math.cos(a) * 58;
      const dy = Math.sin(a) * 34;
      const active = b === beatIndex;
      ctx.globalAlpha = 1;
      ctx.fillStyle = b === 3 ? (active ? '#ff2a55' : '#e11d48') : active ? '#fbbf24' : '#fff7e6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, active ? 6.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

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

    const { tetherState, tetherVibAmp, tetherVibPhase, tetherLaserMode, overdriveActive } = scene;
    const activeGlow = tetherState === 'taut' || tetherState === 'danger' || tetherState === 'overdrive';

    const drawRibbon = (offset: number, color: string, width: number, phaseShift: number, ampScale: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const segs = 22;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const envelope = Math.sin(t * Math.PI);
        const wave = Math.sin(t * 10 + tetherVibPhase + phaseShift) * tetherVibAmp * ampScale * envelope;
        const px = x1 + dx * t + nx * (wave + offset * envelope);
        const py = y1 + dy * t + ny * (wave + offset * envelope);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };

    ctx.save();
    if (overdriveActive || tetherLaserMode) {
      // Three crossing golden-crimson high-energy beams!
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 16;
      drawRibbon(-16, 'rgba(251, 191, 36, 0.8)', 6, 0, 0.9);
      drawRibbon(0, '#fff7cc', 9, 1.5, 0.4);
      drawRibbon(16, 'rgba(225, 29, 72, 0.85)', 6, 3.1, 0.9);
    } else if (tetherState === 'danger') {
      // Stretched warning glow!
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 12;
      drawRibbon(0, '#fb7185', 8, 0, 1.15);
      drawRibbon(0, '#fff2b2', 3.5, Math.PI, 0.7);
    } else if (tetherState === 'taut') {
      // Taut resonance: golden light intertwined with crimson musical staff line!
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 10;
      drawRibbon(4, 'rgba(245, 185, 66, 0.92)', 5.5, 0, 0.9);
      drawRibbon(-4, 'rgba(201, 67, 86, 0.92)', 4.5, Math.PI, 0.9);
      drawRibbon(0, '#fffdf5', 2, 0.8, 0.35);
    } else {
      // Relaxed gentle slack string
      drawRibbon(0, 'rgba(245, 185, 66, 0.55)', 3.5, 0, 0.6);
      drawRibbon(0, 'rgba(201, 67, 86, 0.5)', 2.5, Math.PI, 0.6);
    }

    // Floating musical spark nodes along the taut string
    if (activeGlow) {
      ctx.shadowBlur = 0;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 1; i <= 3; i++) {
        const t = (i / 4 + (scene.timeSec * 0.45) % 0.25);
        if (t > 0.94) continue;
        const px = x1 + dx * t + nx * Math.sin(t * 8 + tetherVibPhase) * 6;
        const py = y1 + dy * t + ny * Math.sin(t * 8 + tetherVibPhase) * 6;
        ctx.fillStyle = i % 2 === 0 ? '#fff5b8' : '#ffd1dc';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeText(i % 2 === 0 ? '♪' : '✦', px, py);
        ctx.fillText(i % 2 === 0 ? '♪' : '✦', px, py);
      }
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

    // 1. Phoebe Dash Afterimages
    if (entity.afterimages.length > 0) {
      for (let i = 0; i < entity.afterimages.length; i++) {
        const imgRec = entity.afterimages[i];
        const sp = spriteSet[imgRec.view];
        const aspect = sp.width / sp.height;
        const dw = targetH * aspect;
        ctx.save();
        ctx.globalAlpha = Math.max(0, imgRec.life * 0.42);
        ctx.translate(imgRec.x, imgRec.y + 12);
        if (imgRec.flipX) ctx.scale(-1, 1);
        ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(entity.x, entity.y);

    // 2. Soft oval foot shadow
    ctx.fillStyle = 'rgba(77, 54, 44, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 26 * (1 - Math.abs(anim.hopY) * 0.015), 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Phoebe troublemaker sparkle aura at high Hyper
    if (char === 'phoebe' && scene.hyperRatio > 0.5) {
      const a = 0.25 + (scene.hyperRatio - 0.5) * 0.6;
      ctx.strokeStyle = `rgba(250, 204, 21, ${a})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 10, 34 + Math.sin(scene.timeSec * 8) * 4, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Giant Sunhat Shield ring if ready
    if (char === 'phoebe' && scene.shieldReady) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -32, 48 + Math.sin(scene.timeSec * 4) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Overdrive halo
    if (scene.overdriveActive) {
      const grad = ctx.createRadialGradient(0, -30, 6, 0, -30, 56);
      grad.addColorStop(0, char === 'phoebe' ? 'rgba(255, 230, 102, 0.45)' : 'rgba(244, 63, 94, 0.42)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -30, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Sprite with squash & stretch, hop, and invuln blink
    const blink = entity.invulnTimer > 0 && Math.floor(scene.timeSec * 18) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.65;

    ctx.translate(0, 12 + anim.hopY);
    ctx.rotate(anim.tiltRad);
    ctx.scale(anim.flipX ? -anim.scaleX : anim.scaleX, anim.scaleY);

    const sp = spriteSet[anim.view];
    const aspect = sp.width / sp.height;
    const dw = targetH * aspect;
    ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);

    // Hit flash tint
    if (entity.hitFlash > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(255, 255, 255, ${entity.hitFlash * 0.7})`;
      ctx.fillRect(-dw / 2, -targetH, dw, targetH);
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.restore();

    // Dizzy stars overhead if Phoebe ate a charred skewer!
    if (char === 'phoebe' && entity.charredDizzyTimer > 0) {
      ctx.save();
      ctx.translate(entity.x, entity.y - 84);
      for (let i = 0; i < 3; i++) {
        const a = scene.timeSec * 6 + (i * Math.PI * 2) / 3;
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💫', Math.cos(a) * 20, Math.sin(a) * 7);
      }
      ctx.restore();
    }
  }

  private drawOrbitSkewers(
    ctx: CanvasRenderingContext2D,
    phoebe: CharacterEntity,
    skewers: OrbitSkewer[],
    timeSec: number
  ): void {
    for (let i = 0; i < skewers.length; i++) {
      const sk = skewers[i];
      const sx = phoebe.x + Math.cos(sk.angle) * sk.radius;
      const sy = phoebe.y - 18 + Math.sin(sk.angle) * sk.radius * 0.85;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sk.angle + Math.PI / 2 + Math.sin(timeSec * 12) * 0.1);
      // Warm glow halo
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.7)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      // Hand-drawn kebab skewer
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();
      ctx.strokeStyle = '#d9b382';
      ctx.lineWidth = 2;
      ctx.stroke();

      const meatCols = ['#b45309', '#16a34a', '#c2410c', '#9a3412'];
      for (let m = 0; m < 4; m++) {
        ctx.fillStyle = meatCols[m];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-12 + m * 7.5, -5.5, 7, 11, 2.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    timeSec: number,
    beatIndex: number
  ): void {
    const bob = Math.sin(timeSec * 7 + e.wobblePhase) * 3.5;
    const flash = e.hitFlash > 0;
    const scale = e.elite ? 1.25 : 1;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Shadow
    ctx.fillStyle = 'rgba(77, 54, 44, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.65, e.radius * 0.85, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spider-lily mark underneath marked enemies!
    if (e.lilyMarked) {
      const lilyPulse = beatIndex === 3 ? 1.28 : 1 + Math.sin(timeSec * 8) * 0.1;
      ctx.save();
      ctx.translate(0, 6);
      ctx.scale(lilyPulse, lilyPulse * 0.72);
      ctx.strokeStyle = beatIndex === 3 ? '#ff1744' : '#e11d48';
      ctx.lineWidth = beatIndex === 3 ? 3 : 2.2;
      for (let p = 0; p < 8; p++) {
        const a = (p * Math.PI * 2) / 8 + timeSec * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a + 0.35) * 18, Math.sin(a + 0.35) * 18, Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Elite golden ring
    if (e.elite) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, e.radius * 0.55, e.radius * 1.05, e.radius * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, bob);
    ctx.scale(scale, scale);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;

    if (e.kind === 'greedy_slime') {
      ctx.fillStyle = flash ? '#fff' : e.slowTimer > 0 ? '#7dd3fc' : '#f472b6';
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.quadraticCurveTo(-20, -16, 0, -18);
      ctx.quadraticCurveTo(20, -16, 18, 12);
      ctx.quadraticCurveTo(0, 16, -18, 12);
      ctx.fill();
      ctx.stroke();
      // Eyes & hungry tongue
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-6, -2, 2.6, 0, Math.PI * 2);
      ctx.arc(6, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(0, 5, 4, 0, Math.PI);
      ctx.fill();
    } else if (e.kind === 'offkey_ghost') {
      ctx.fillStyle = flash ? '#fff' : '#c4b5fd';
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
      // Silly off-key face
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-5, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(6, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6d28d9';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♭', 15, -14);
    } else if (e.kind === 'charcoal_bomb') {
      ctx.fillStyle = flash ? '#fff' : '#57534e';
      ctx.beginPath();
      ctx.roundRect(-16, -15, 32, 28, 9);
      ctx.fill();
      ctx.stroke();
      // Glowing ember cracks
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(-1, 0);
      ctx.lineTo(8, -4);
      ctx.stroke();
      // Fuse spark
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -18, 4.5 + Math.sin(timeSec * 20) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Angry eyes
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-5, -1, 2.5, 0, Math.PI * 2);
      ctx.arc(5, -1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'queue_shield') {
      // Armored crowd-cutter with directional front shield!
      ctx.fillStyle = flash ? '#fff' : '#64748b';
      ctx.beginPath();
      ctx.arc(0, -2, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Front wooden barrier arc facing player
      const ang = Math.atan2(e.facingY, e.facingX);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -2, 24, ang - 0.85, ang + 0.85);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, 27, ang - 0.85, ang + 0.85);
      ctx.stroke();
      // Grumpy face
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-6, -5, 3, 0, Math.PI * 2);
      ctx.arc(6, -5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-6, -5, 1.5, 0, Math.PI * 2);
      ctx.arc(6, -5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // metronome_imp: triangular ticking imp dashing strictly on beat!
      ctx.fillStyle = flash ? '#fff' : e.beatDashTimer > 0 ? '#fb7185' : '#eab308';
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(17, 14);
      ctx.lineTo(-17, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Swinging pendulum needle
      const swing = Math.sin(timeSec * 12) * 0.7;
      ctx.save();
      ctx.translate(0, 8);
      ctx.rotate(swing);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -26);
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(0, -20, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Stun indicator
    if (e.stunTimer > 0) {
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', Math.sin(timeSec * 10) * 12, -28);
    }

    // Mini HP bar when damaged
    if (e.hp < e.maxHp) {
      const bw = 34;
      ctx.fillStyle = 'rgba(77,54,44,0.65)';
      ctx.fillRect(-bw / 2, -e.radius - 12, bw, 5);
      ctx.fillStyle = e.elite ? '#facc15' : '#fb7185';
      ctx.fillRect(-bw / 2 + 1, -e.radius - 11, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
    }

    ctx.restore();
  }

  private drawBoss(
    ctx: CanvasRenderingContext2D,
    b: BossEntity,
    timeSec: number,
    beatIndex: number
  ): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    const pulse = 1 + (beatIndex === 3 ? 0.08 : 0) + Math.sin(timeSec * 5) * 0.03;

    // Dramatic ground shadow
    ctx.fillStyle = 'rgba(77, 54, 44, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, b.radius * 0.72, b.radius * 0.96, b.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spider-lily boss mark
    if (b.lilyMarked) {
      ctx.save();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + timeSec;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(Math.cos(a + 0.3) * b.radius * 1.1, Math.sin(a + 0.3) * b.radius * 0.7, Math.cos(a) * b.radius * 1.35, Math.sin(a) * b.radius * 0.9);
        ctx.stroke();
      }
      ctx.restore();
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
      // Tuba bell horn on top
      ctx.fillStyle = flash ? '#fff' : '#fcd34d';
      ctx.beginPath();
      ctx.ellipse(0, -b.radius * 0.62, b.radius * 0.56, b.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, -b.radius * 0.62, b.radius * 0.36, b.radius * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Goofy angry eyes
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-18, -4, 10, 0, Math.PI * 2);
      ctx.arc(18, -4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-16, -2, 5, 0, Math.PI * 2);
      ctx.arc(16, -2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'charcoal_knight') {
      ctx.fillStyle = flash ? '#fff' : '#44403c';
      ctx.beginPath();
      ctx.roundRect(-42, -46, 84, 86, 22);
      ctx.fill();
      ctx.stroke();
      // Crimson patrol sash & visor glow
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-38, -2, 76, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-24, -22, 48, 11);
      // Giant spatula lance
      ctx.save();
      ctx.rotate(Math.sin(timeSec * 4) * 0.22 + 0.4);
      ctx.fillStyle = '#a8a29e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(36, -54, 14, 72);
      ctx.strokeRect(36, -54, 14, 72);
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(28, -82, 30, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // finale_maestro: dramatic 2-phase conductor king
      const capeColor = b.phase === 2 ? '#9333ea' : '#be123c';
      ctx.fillStyle = flash ? '#fff' : capeColor;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(56, 36);
      ctx.lineTo(0, 50);
      ctx.lineTo(-56, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden crown
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(-18, -68);
      ctx.lineTo(-6, -50);
      ctx.lineTo(0, -74);
      ctx.lineTo(6, -50);
      ctx.lineTo(18, -68);
      ctx.lineTo(26, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing face
      ctx.fillStyle = b.phase === 2 ? '#fef08a' : '#fff5eb';
      ctx.beginPath();
      ctx.arc(0, -14, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.phase === 2 ? '#dc2626' : INK;
      ctx.beginPath();
      ctx.arc(-9, -15, 4.5, 0, Math.PI * 2);
      ctx.arc(9, -15, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sonic Shield bubble (must break with Beat Downbeat!)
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
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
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
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cozy glow disk under special snack/ticket pickups
        ctx.fillStyle =
          p.kind === 'skewer'
            ? 'rgba(251, 191, 36, 0.35)'
            : p.kind === 'chili'
              ? 'rgba(239, 68, 68, 0.35)'
              : p.kind === 'charred'
                ? 'rgba(120, 113, 108, 0.45)'
                : 'rgba(244, 114, 182, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const emoji =
          p.kind === 'skewer' ? '🍢' : p.kind === 'chili' ? '🌶️' : p.kind === 'charred' ? '🔥' : '🎫';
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
    viewH: number
  ): void {
    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      if (p.x < camX - 50 || p.x > camX + viewW + 50 || p.y < camY - 50 || p.y > camY + viewH + 50) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'baton_ray') {
        ctx.fillStyle = '#fff0f3';
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.65, p.radius * 0.72, 0, 0, Math.PI * 2);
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
        ctx.fillStyle = '#be123c';
        ctx.fillRect(-4, -3, 8, 6);
      } else if (p.kind === 'skewer_throw') {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(16, 0);
        ctx.stroke();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.roundRect(-9, -6, 18, 12, 3);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'flame_breath') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Enemy / boss orbs
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(-p.radius * 0.3, -p.radius * 0.3, p.radius * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawLasers(ctx: CanvasRenderingContext2D, lasers: LaserBeam[]): void {
    for (let i = 0; i < lasers.length; i++) {
      const l = lasers[i];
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, l.width * 0.34);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawOverheadBubbles(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    for (let i = 0; i < scene.overheadBubbles.length; i++) {
      const bub = scene.overheadBubbles[i];
      const target = bub.character === 'phoebe' ? scene.phoebe : scene.phrolova;
      const t = 1 - bub.life / bub.maxLife;
      const pop = t < 0.14 ? t / 0.14 : t > 0.85 ? (1 - t) / 0.15 : 1;
      const scale = 0.3 + 0.7 * Math.sin(Math.min(1, pop) * (Math.PI / 2));

      ctx.save();
      ctx.translate(target.x, target.y - 122);
      ctx.scale(scale, scale);

      // Cute speech bubble frame
      ctx.fillStyle = '#fffcf4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-38, -38, 76, 76, 18);
      ctx.fill();
      ctx.stroke();
      // Bubble tail
      ctx.beginPath();
      ctx.moveTo(-8, 37);
      ctx.lineTo(0, 49);
      ctx.lineTo(8, 37);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const img = this.assets.emotes[bub.character][bub.emote as EmoteIndex];
      ctx.drawImage(img, -32, -32, 64, 64);
      ctx.restore();
    }
  }

  private drawCursorReticle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    beatPhase: number,
    beatIndex: number
  ): void {
    const r = 13 + (beatIndex === 3 ? (1 - beatPhase) * 6 : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = beatIndex === 3 ? '#e11d48' : '#fff9ed';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawScreenAtmosphere(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { viewW, viewH, overdriveActive, timeSec } = scene;
    // Soft warm vignette framing the sunlit meadow
    const grad = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.34,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.7
    );
    grad.addColorStop(0, 'rgba(255, 250, 235, 0)');
    grad.addColorStop(
      1,
      overdriveActive
        ? `rgba(201, 67, 86, ${0.28 + Math.sin(timeSec * 10) * 0.06})`
        : 'rgba(65, 92, 52, 0.24)'
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Duet Overdrive golden-star & crimson spider-lily stage frame!
    if (overdriveActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, viewW - 10, viewH - 10);
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, viewW - 24, viewH - 24);
      ctx.restore();
    }
  }

  private drawOffscreenIndicators(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { boss, camX, camY, viewW, viewH } = scene;
    if (!boss) return;
    const sx = boss.x - camX;
    const sy = boss.y - camY;
    const pad = 48;
    if (sx > pad && sx < viewW - pad && sy > pad && sy < viewH - pad) return;

    const cx = viewW / 2;
    const cy = viewH / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ix = Math.max(pad, Math.min(viewW - pad, cx + Math.cos(ang) * (viewW * 0.44)));
    const iy = Math.max(pad + 50, Math.min(viewH - pad - 60, cy + Math.sin(ang) * (viewH * 0.4)));

    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
