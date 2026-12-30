import type { LoadedAssets } from '../engine/AssetLoader';
import type { CameraDirector } from '../engine/CameraDirector';
import type { ParticleSystem } from '../engine/ParticleSystem';
import { PostProcessLayer } from '../engine/PostProcessLayer';
import type { SpriteAnimState } from '../engine/SpriteAnimator';
import type { VFXEngine } from '../engine/VFXEngine';
import {
  WORLD_H,
  WORLD_W,
  type BiomeStage,
  type CharacterId,
  type EmoteIndex,
  type PhoebeStance,
  type SkinId,
  type VfxQuality,
  type WeaponId,
} from './types';
import { WEAPON_CATALOG } from './CosmeticsCatalog';
import type {
  ArenaObstacle,
  CharacterEntity,
  EchoEnemyEntity,
  FissureVent,
  FloatingEchoDrop,
  GrappleAnchor,
  GrappleState,
  GroundZone,
  HecatePhantomEntity,
  LaserBeam,
  LilyNode,
  MirrorRingEntity,
  OverheadEmoteBubble,
  PicnicPad,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
  Spotlight,
} from './Entities';

export interface RenderScene {
  timeSec: number;
  beatPulse: number;
  vfxQuality: VfxQuality;
  vfx: VFXEngine;
  camera: CameraDirector;
  biomeStage: BiomeStage;
  arenaRingRadius: number;
  arenaRingActive: boolean;
  timeFreezeActive: boolean;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  activeHeroX: number;
  activeHeroY: number;
  showParryPrompt: boolean;
  viewW: number;
  viewH: number;
  leaderId: CharacterId;
  phoebe: CharacterEntity;
  phoebeAnim: SpriteAnimState;
  phoebeStance: PhoebeStance;
  phoebeSkinId: SkinId;
  phoebeWeaponId: WeaponId | null;
  phoebeHaloColor?: string;
  phoebeTrailColor?: string;
  phrolova: CharacterEntity;
  phrolovaAnim: SpriteAnimState;
  phrolovaReincarnation: boolean;
  phrolovaSkinId: SkinId;
  phrolovaWeaponId: WeaponId | null;
  phrolovaHaloColor?: string;
  phrolovaTrailColor?: string;
  phrolovaMaestroActive: boolean;
  mirrorRings: MirrorRingEntity[];
  hecatePhantom: HecatePhantomEntity | null;
  trioHecateActive: boolean;
  lilyNodes: LilyNode[];
  lilyChainActive: boolean;
  phoebeGliding: boolean;
  phoebeStamina: number;
  aegisReady: boolean;
  grappleAnchors: GrappleAnchor[];
  grappleState: GrappleState | null;
  grappleLockTarget: { x: number; y: number; isBossPlunge: boolean } | null;
  intermissionActive: boolean;
  arenaHalfW: number;
  arenaHalfH: number;
  towerChoosingDoor: boolean;
  inSpotlight: boolean;
  obstacles: ArenaObstacle[];
  picnicPads: PicnicPad[];
  fissures: FissureVent[];
  spotlights: Spotlight[];
  enemies: EchoEnemyEntity[];
  boss: EchoEnemyEntity | null;
  echoDrops: FloatingEchoDrop[];
  groundZones: GroundZone[];
  projectiles: ProjectileEntity[];
  pickups: PickupEntity[];
  shockwaves: ShockwaveRing[];
  lasers: LaserBeam[];
  overheadBubbles: OverheadEmoteBubble[];
  mouseWorldX: number;
  mouseWorldY: number;
  isPlaying: boolean;
}

const INK = '#4d362c';

export class Renderer {
  private grassPattern: CanvasPattern | null = null;
  private emberPattern: CanvasPattern | null = null;
  private operaPattern: CanvasPattern | null = null;
  private lightMaskCanvas: HTMLCanvasElement;
  private readonly postProcess = new PostProcessLayer();

  constructor(private readonly assets: LoadedAssets) {
    this.lightMaskCanvas = document.createElement('canvas');
    this.buildPatterns();
  }

  private buildPatterns(): void {
    const tmp = document.createElement('canvas').getContext('2d')!;
    // 1. Lagunna sunlit meadow
    const gc = document.createElement('canvas');
    gc.width = 256;
    gc.height = 256;
    const gg = gc.getContext('2d')!;
    gg.fillStyle = '#a6d482';
    gg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = (i * 71) % 256;
      const y = (i * 113) % 256;
      gg.fillStyle = i % 3 === 0 ? 'rgba(204,238,156,0.45)' : 'rgba(138,192,108,0.32)';
      gg.beginPath();
      gg.arc(x, y, 24 + (i % 18), 0, Math.PI * 2);
      gg.fill();
    }
    for (let i = 0; i < 10; i++) {
      const x = (i * 97 + 20) % 256;
      const y = (i * 53 + 12) % 256;
      gg.fillStyle = i % 2 === 0 ? '#fff5c8' : '#ffd7e2';
      gg.beginPath();
      gg.arc(x, y, 3, 0, Math.PI * 2);
      gg.fill();
    }
    this.grassPattern = tmp.createPattern(gc, 'repeat');

    // 2. Incinerated Lament Wasteland (Stage 2)
    const ec = document.createElement('canvas');
    ec.width = 256;
    ec.height = 256;
    const eg = ec.getContext('2d')!;
    eg.fillStyle = '#6f4b3c';
    eg.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = -32; x < 288; x += 64) {
        eg.fillStyle = (x + y) % 128 === 0 ? '#7d5544' : '#634133';
        eg.beginPath();
        eg.roundRect(x + off + 2, y + 2, 60, 28, 6);
        eg.fill();
      }
    }
    eg.strokeStyle = 'rgba(251, 146, 60, 0.25)';
    eg.lineWidth = 3;
    eg.beginPath();
    eg.moveTo(20, 40);
    eg.lineTo(120, 95);
    eg.lineTo(220, 180);
    eg.stroke();
    this.emberPattern = tmp.createPattern(ec, 'repeat');

    // 3. Midnight Spider-Lily Opera Stage (Stage 3)
    const oc = document.createElement('canvas');
    oc.width = 256;
    oc.height = 256;
    const og = oc.getContext('2d')!;
    og.fillStyle = '#29182c';
    og.fillRect(0, 0, 256, 256);
    og.strokeStyle = 'rgba(218, 165, 86, 0.14)';
    og.lineWidth = 2;
    og.beginPath();
    og.moveTo(0, 128);
    og.lineTo(128, 0);
    og.lineTo(256, 128);
    og.lineTo(128, 256);
    og.closePath();
    og.stroke();
    this.operaPattern = tmp.createPattern(oc, 'repeat');
  }

  render(ctx: CanvasRenderingContext2D, scene: RenderScene, particles: ParticleSystem): void {
    const { viewW, viewH, camX, camY, shakeX, shakeY, biomeStage, vfx, camera, beatPulse, vfxQuality } = scene;
    const zoom = camera.zoom;
    const bloomCtx = this.postProcess.prepareBloomPass(viewW, viewH, vfxQuality);

    ctx.save();
    ctx.fillStyle = biomeStage === 3 ? '#180d1b' : biomeStage === 2 ? '#4d3328' : '#85ba6a';
    ctx.fillRect(0, 0, viewW, viewH);

    // Apply spring-damped zoom centered on viewport + camera translate + directional shake
    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-viewW * 0.5, -viewH * 0.5);
    ctx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));

    if (bloomCtx) {
      bloomCtx.save();
      bloomCtx.translate(viewW * 0.5, viewH * 0.5);
      bloomCtx.scale(zoom, zoom);
      bloomCtx.translate(-viewW * 0.5, -viewH * 0.5);
      bloomCtx.translate(Math.round(-camX + shakeX), Math.round(-camY + shakeY));
    }

    // Floor pattern
    const pat = biomeStage === 3 ? this.operaPattern : biomeStage === 2 ? this.emberPattern : this.grassPattern;
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Phrolova Maestro Domain Expansion: Mirrored Crimson Stage + flowing glowing staves!
    if (vfx.curtainOpen > 0.02) {
      vfx.drawCrimsonOperaStage(ctx, camX, camY, viewW, viewH, scene.timeSec, beatPulse, vfx.curtainOpen, false);
      if (bloomCtx) {
        vfx.drawCrimsonOperaStage(bloomCtx, camX, camY, viewW, viewH, scene.timeSec, beatPulse, vfx.curtainOpen * 0.85, true);
      }
    }

    // Picnic boost pads
    for (const p of scene.picnicPads) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = biomeStage === 3 ? '#4c1d3d' : '#fff7e6';
      ctx.strokeStyle = 'rgba(225,29,72,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(225,29,72,0.16)';
      for (let y = -p.h / 2; y < p.h / 2; y += 26) ctx.fillRect(-p.w / 2, y, p.w, 13);
      ctx.restore();
    }

    // Dynamic arena fence border (compact 1400x1400 in Reverse Tower!)
    ctx.save();
    ctx.strokeStyle = biomeStage === 3 ? '#be123c' : biomeStage === 2 ? '#ea580c' : '#b9895b';
    ctx.lineWidth = 10;
    const fx = WORLD_W / 2 - scene.arenaHalfW - 20;
    const fy = WORLD_H / 2 - scene.arenaHalfH - 20;
    ctx.beginPath();
    ctx.roundRect(fx, fy, scene.arenaHalfW * 2 + 40, scene.arenaHalfH * 2 + 40, 40);
    ctx.stroke();
    ctx.restore();

    // Reverse Tower 3 glowing North Reward Doors when floor cleared!
    if (scene.towerChoosingDoor) {
      const doors = [
        { dx: -180, label: '调谐融合门', col: 'gold' as const, stroke: '#fde047' },
        { dx: 0, label: '金色蜕变门', col: 'purple' as const, stroke: '#c084fc' },
        { dx: 180, label: '烤串补给门', col: 'orange' as const, stroke: '#fb923c' },
      ];
      for (const d of doors) {
        const px = WORLD_W / 2 + d.dx;
        const py = WORLD_H / 2 - 220;
        vfx.drawGlow(ctx, d.col, px, py, 64, 0.72);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = '#2d1c2e';
        ctx.strokeStyle = d.stroke;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-36, -54, 72, 108, 36);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '900 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, 0, 6);
        ctx.restore();
      }
    }

    // Stage 2 fissures
    if (biomeStage >= 2) {
      for (const f of scene.fissures) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.fillStyle = f.state === 'fire' ? '#ea580c' : f.state === 'warn' ? 'rgba(250,204,21,0.55)' : '#292524';
        ctx.strokeStyle = f.state === 'warn' ? '#fde047' : INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-f.w / 2, -f.h / 2, f.w, f.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Stage 3 shrinking burning ring
    if (scene.arenaRingActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(159, 18, 57, 0.36)';
      ctx.beginPath();
      ctx.rect(-400, -400, WORLD_W + 800, WORLD_H + 800);
      ctx.arc(WORLD_W / 2, WORLD_H / 2, Math.max(120, scene.arenaRingRadius), 0, Math.PI * 2, true);
      ctx.fill();
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, WORLD_H / 2, Math.max(120, scene.arenaRingRadius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Phoebe Mirror Rings (up to 3 simultaneous with 【三重折射棱镜阵】!) -> pre-baked Gothic Rose Window!
    for (const m of scene.mirrorRings) {
      vfx.drawGothicRoseWindow(ctx, m.x, m.y, m.radius, scene.timeSec, beatPulse, false);
      if (bloomCtx) {
        vfx.drawGothicRoseWindow(bloomCtx, m.x, m.y, m.radius, scene.timeSec, beatPulse, true);
      }
    }

    // 【彼岸雷链交响】High-voltage crimson-gold lightning chains connecting any 2 blooming lily nodes!
    if (scene.lilyChainActive && scene.lilyNodes.length >= 2) {
      const drawChains = (targetCtx: CanvasRenderingContext2D, isBloom: boolean) => {
        targetCtx.save();
        targetCtx.lineCap = 'round';
        for (let i = 0; i < scene.lilyNodes.length; i++) {
          for (let j = i + 1; j < scene.lilyNodes.length; j++) {
            const a = scene.lilyNodes[i];
            const b = scene.lilyNodes[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) > 540) continue;
            targetCtx.strokeStyle = isBloom ? '#ff2a55' : '#fde047';
            targetCtx.lineWidth = isBloom ? 7 : 3;
            targetCtx.beginPath();
            targetCtx.moveTo(a.x, a.y - 10);
            for (let s = 1; s < 5; s++) {
              const t = s / 5;
              const jx = Math.sin(scene.timeSec * 36 + s * 7 + i * 3) * 14;
              const jy = Math.cos(scene.timeSec * 30 + s * 5 + j * 4) * 14;
              targetCtx.lineTo(a.x + (b.x - a.x) * t + jx, a.y + (b.y - a.y) * t - 10 + jy);
            }
            targetCtx.lineTo(b.x, b.y - 10);
            targetCtx.stroke();
          }
        }
        targetCtx.restore();
      };
      drawChains(ctx, false);
      if (bloomCtx) drawChains(bloomCtx, true);
    }

    // Arena Grapple Anchors (`T` key zip points + smart lock reticle!)
    for (const a of scene.grappleAnchors) {
      const locked = scene.grappleLockTarget !== null && !scene.grappleLockTarget.isBossPlunge && Math.hypot(a.x - scene.grappleLockTarget.x, a.y - scene.grappleLockTarget.y) < 10;
      vfx.drawGlow(ctx, locked ? 'gold' : 'cyan', a.x, a.y - 10, locked ? 46 : 32, locked ? 0.85 : 0.52);
      ctx.save();
      ctx.translate(a.x, a.y - 10);
      ctx.rotate(scene.timeSec * (locked ? 2.4 : 0.8));
      ctx.strokeStyle = locked ? '#fde047' : '#38bdf8';
      ctx.lineWidth = locked ? 3.5 : 2.5;
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.restore();
      if (locked) {
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(a.x - 42, a.y - 50, 84, 24, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = '900 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('[T] 钩锁', a.x, a.y - 38);
        ctx.restore();
      }
      if (bloomCtx) vfx.drawGlow(bloomCtx, locked ? 'gold' : 'cyan', a.x, a.y - 10, locked ? 52 : 34, 0.72);
    }

    // Smart-lock Boss Plunge Reticle!
    if (scene.grappleLockTarget?.isBossPlunge) {
      const bt = scene.grappleLockTarget;
      ctx.save();
      ctx.translate(bt.x, bt.y);
      ctx.strokeStyle = scene.phoebeTrailColor ?? '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 44 + Math.sin(scene.timeSec * 14) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-62, -68, 124, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[T] 下落猛击!', 0, -55);
      ctx.restore();
    }

    // Active Grapple Light Cable!
    if (scene.grappleState) {
      const hero = scene.leaderId === 'phoebe' ? scene.phoebe : scene.phrolova;
      ctx.save();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(hero.x, hero.y - 18);
      ctx.lineTo(scene.grappleState.targetX, scene.grappleState.targetY);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      if (bloomCtx) {
        bloomCtx.save();
        bloomCtx.strokeStyle = '#38bdf8';
        bloomCtx.lineWidth = 10;
        bloomCtx.beginPath();
        bloomCtx.moveTo(hero.x, hero.y - 18);
        bloomCtx.lineTo(scene.grappleState.targetX, scene.grappleState.targetY);
        bloomCtx.stroke();
        bloomCtx.restore();
      }
    }

    // Ground zones
    for (const z of scene.groundZones) {
      const lr = Math.max(0, Math.min(1, z.life / z.maxLife));
      ctx.save();
      if (z.kind === 'lamentation_domain' || z.kind === 'enemy_fire') {
        ctx.fillStyle = z.owner === 'friendly' ? `rgba(249,115,22,${0.28 * lr})` : `rgba(220,38,38,${0.32 * lr})`;
        ctx.strokeStyle = z.owner === 'friendly' ? '#fde047' : '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (z.kind === 'finale_vortex') {
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.fillStyle = `rgba(19, 0, 14, ${0.72 * lr})`;
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.rotate(scene.timeSec * 2.5);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3;
        ctx.setLineDash([22, 16]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        if (bloomCtx) vfx.drawGlow(bloomCtx, 'crimson', z.x, z.y, z.radius * 0.95, 0.72 * lr);
      } else if (z.kind === 'ice_slow' || z.kind === 'frost_sweep') {
        ctx.fillStyle = `rgba(125,211,252,${0.34 * lr})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'hecate_petal_bomb' || z.kind === 'boss_red_circle') {
        const prog = 1 - lr;
        ctx.fillStyle = 'rgba(225,29,72,0.18)';
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(225,29,72,0.34)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * prog, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Shockwaves (main + bloom halo)
    for (const r of scene.shockwaves) {
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (bloomCtx) {
        bloomCtx.save();
        bloomCtx.globalAlpha = Math.max(0, (1 - t) * 0.78);
        bloomCtx.strokeStyle = r.color;
        bloomCtx.lineWidth = r.lineWidth * (1.25 - t * 0.45);
        bloomCtx.beginPath();
        bloomCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        bloomCtx.stroke();
        bloomCtx.restore();
      }
    }

    // Warm Lantern Mobile Skewer Rest Stall during 2:00 / 4:00 intermission!
    if (scene.intermissionActive) {
      const sx = WORLD_W / 2;
      const sy = WORLD_H / 2 - 20;
      vfx.drawGlow(ctx, 'orange', sx, sy, 148, 0.72);
      if (bloomCtx) vfx.drawGlow(bloomCtx, 'orange', sx, sy, 170, 0.8);
      ctx.save();
      ctx.translate(sx, sy);
      // Wooden cart canopy
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-68, -22, 136, 44, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-78, -62, 156, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 16px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍢 拉古那移动烤串摊', 0, -40);
      // Warm hanging lanterns
      for (const lx of [-62, 0, 62]) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(lx, -22, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating bond line between active leader & partner
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(scene.phoebe.x, scene.phoebe.y - 16);
    ctx.lineTo(scene.phrolova.x, scene.phrolova.y - 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Absorbable Floating Echo Drops (`[F] 吸收声骸` with proximity glow!)
    for (const d of scene.echoDrops) {
      this.drawEchoDrop(ctx, d, scene.timeSec, scene.activeHeroX, scene.activeHeroY);
    }

    // Pickups
    for (const p of scene.pickups) {
      if (p.x < camX - 40 || p.x > camX + viewW + 40 || p.y < camY - 40 || p.y > camY + viewH + 40) continue;
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(scene.timeSec * 5 + p.bobPhase) * 3);
      if (p.kind === 'xp') {
        ctx.fillStyle = '#60a5fa';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.kind === 'skewer' ? '🍢' : '🎫', 0, 0);
      }
      ctx.restore();
    }

    // Depth-sorted entities: obstacles, echo enemies, boss, hecate phantom, heroes
    const list: Array<{ y: number; fn: () => void }> = [];
    for (const ob of scene.obstacles) {
      if (ob.broken || ob.minStage > biomeStage) continue;
      list.push({ y: ob.y, fn: () => this.drawObstacle(ctx, ob, scene.timeSec) });
    }
    for (const e of scene.enemies) {
      if (e.x < camX - 120 || e.x > camX + viewW + 120 || e.y < camY - 120 || e.y > camY + viewH + 120) continue;
      list.push({ y: e.y, fn: () => this.drawEchoEnemy(ctx, e, scene.timeSec, vfx, scene.showParryPrompt) });
    }
    if (scene.boss) {
      const b = scene.boss;
      list.push({ y: b.y, fn: () => this.drawEchoEnemy(ctx, b, scene.timeSec, vfx, scene.showParryPrompt) });
    }
    if (scene.hecatePhantom) {
      const h = scene.hecatePhantom;
      list.push({ y: h.y - 20, fn: () => this.drawHecatePhantom(ctx, h, scene.timeSec, vfx, 1.0) });
      // 【三重奏赫卡忒】2 flanking mini sub-Hecates!
      if (scene.trioHecateActive) {
        const subL = { ...h, x: h.x - 92, y: h.y + 18 };
        const subR = { ...h, x: h.x + 92, y: h.y + 18 };
        list.push({ y: subL.y - 20, fn: () => this.drawHecatePhantom(ctx, subL, scene.timeSec, vfx, 0.6) });
        list.push({ y: subR.y - 20, fn: () => this.drawHecatePhantom(ctx, subR, scene.timeSec, vfx, 0.6) });
      }
    }
    list.push({ y: scene.phoebe.y, fn: () => this.drawHero(ctx, 'phoebe', scene.phoebe, scene.phoebeAnim, scene) });
    list.push({ y: scene.phrolova.y, fn: () => this.drawHero(ctx, 'phrolova', scene.phrolova, scene.phrolovaAnim, scene) });
    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.fn();

    // Bloom-layer glow halos for heroes, Frazzle starbursts, and yellow-white parry rings!
    if (bloomCtx) {
      vfx.drawHeroOrbitalHalo(bloomCtx, scene.phoebe.x, scene.phoebe.y, 'phoebe', scene.phoebeStance, false, scene.timeSec, beatPulse, true, scene.phoebeHaloColor);
      vfx.drawHeroOrbitalHalo(bloomCtx, scene.phrolova.x, scene.phrolova.y, 'phrolova', 'none', scene.phrolovaReincarnation, scene.timeSec, beatPulse, true, scene.phrolovaHaloColor);
      const drawEnemyBloom = (e: EchoEnemyEntity) => {
        if (e.x < camX - 100 || e.x > camX + viewW + 100 || e.y < camY - 100 || e.y > camY + viewH + 100) return;
        if (e.frazzleStacks > 0) vfx.drawFrazzleStarburst(bloomCtx, e.x, e.y, e.frazzleStacks, scene.timeSec, true);
        if (e.parryWindowTimer > 0) {
          vfx.drawGlow(bloomCtx, 'gold', e.x, e.y - (e.isBoss ? 66 : 36), e.isBoss ? 86 : 54, 0.72);
        }
      };
      for (let i = 0; i < scene.enemies.length; i++) drawEnemyBloom(scene.enemies[i]);
      if (scene.boss) drawEnemyBloom(scene.boss);
      if (scene.hecatePhantom) {
        bloomCtx.save();
        bloomCtx.strokeStyle = '#ff2a55';
        bloomCtx.lineWidth = 10;
        bloomCtx.beginPath();
        bloomCtx.arc(scene.hecatePhantom.x, scene.hecatePhantom.y - 74, 86, 0, Math.PI * 2);
        bloomCtx.stroke();
        bloomCtx.restore();
      }
    }

    // World-space VFX 2.0 (Stained Dome, Spider Lilies, Echo Q Projections, Ribbons, Rifts, Pillars!)
    vfx.renderWorldVFX(ctx, this.assets, scene.timeSec, false);
    if (bloomCtx) vfx.renderWorldVFX(bloomCtx, this.assets, scene.timeSec, true);

    // Lasers & Projectiles (echoed to bloom layer!)
    for (const l of scene.lasers) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, l.life / l.maxLife);
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(2, l.width * 0.35);
      ctx.stroke();
      ctx.restore();
      if (bloomCtx) {
        bloomCtx.save();
        bloomCtx.globalAlpha = Math.max(0, l.life / l.maxLife);
        bloomCtx.strokeStyle = l.color;
        bloomCtx.lineWidth = l.width * 2.2;
        bloomCtx.lineCap = 'round';
        bloomCtx.beginPath();
        bloomCtx.moveTo(l.x1, l.y1);
        bloomCtx.lineTo(l.x2, l.y2);
        bloomCtx.stroke();
        bloomCtx.restore();
      }
    }
    this.drawProjectiles(ctx, scene.projectiles, camX, camY, viewW, viewH, scene.timeSec);
    if (bloomCtx) this.drawProjectilesBloom(bloomCtx, scene.projectiles, camX, camY, viewW, viewH);

    particles.render(ctx);
    particles.renderAmbientPetals(ctx, camX, camY, viewW, viewH);

    // Overhead emote bubbles
    for (const bub of scene.overheadBubbles) {
      const target = bub.character === 'phoebe' ? scene.phoebe : scene.phrolova;
      ctx.save();
      ctx.translate(target.x, target.y - 122);
      ctx.fillStyle = '#fffcf4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-36, -36, 72, 72, 16);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(this.assets.emotes[bub.character][bub.emote as EmoteIndex], -30, -30, 60, 60);
      ctx.restore();
    }

    particles.renderTexts(ctx);
    ctx.restore();
    if (bloomCtx) bloomCtx.restore();

    // Stage 3 moving Opera Spotlights
    if (biomeStage === 3) this.drawOperaSpotlights(ctx, scene);

    // Dual-pass Offscreen Bloom additive composite!
    this.postProcess.compositeBloom(ctx, viewW, viewH, vfxQuality, beatPulse);

    // 0.6s Perfect Dodge blue-white Time Freeze vignette!
    if (scene.timeFreezeActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(147, 197, 253, 0.22)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, viewW - 8, viewH - 8);
      ctx.restore();
    }

    // Screen-space VFX 2.0 Overlays (Opera Curtains, Shatter Cracks, Liberation Cut-ins!)
    vfx.renderScreenOverlays(ctx, this.assets, viewW, viewH);

    // Chromatic Aberration Tear pulse
    const chroma = camera.getActiveChroma();
    if (chroma > 0) {
      this.postProcess.applyChromaticAberration(ctx.canvas, ctx, viewW, viewH, chroma, vfxQuality);
    }

    // Impact Frames, Comic Speed Lines, Screen-Space Ripples & Beat Edge Pulse
    this.postProcess.renderImpactAndRipples(ctx, camera, viewW, viewH, beatPulse, vfx.curtainOpen > 0.2);

    // Offscreen pointer arrows (Boss / Red-120 / Shiny!)
    if (scene.isPlaying) this.drawOffscreenPointers(ctx, scene);
  }

  private drawEchoDrop(ctx: CanvasRenderingContext2D, d: FloatingEchoDrop, timeSec: number, heroX: number, heroY: number): void {
    const bob = Math.sin(timeSec * 4.5 + d.bobPhase) * 6;
    const isGold = d.echo.rarity === 'gold';
    const near = Math.hypot(heroX - d.x, heroY - d.y) < 165;
    const pulse = near ? 1.12 + Math.sin(timeSec * 10) * 0.06 : 1;
    ctx.save();
    ctx.translate(d.x, d.y + bob);
    ctx.scale(pulse, pulse);
    // Glowing phantom aura
    const grad = ctx.createRadialGradient(0, -14, 4, 0, -14, near ? 56 : 42);
    grad.addColorStop(0, d.echo.shiny ? 'rgba(244,114,182,0.82)' : isGold ? 'rgba(250,204,21,0.8)' : 'rgba(192,132,252,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -14, near ? 56 : 42, 0, Math.PI * 2);
    ctx.fill();

    const img = this.assets.echoes[d.echo.id];
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, -28, -44, 56, 56);
    ctx.globalAlpha = 1;
    const label = `[F] 吸收声骸 ${d.echo.shiny ? '🌈' : ''}${d.echo.cost}C`;
    const pw = 122;
    ctx.fillStyle = near ? '#fde047' : 'rgba(255,252,244,0.94)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-pw / 2, 12, pw, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 11px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 23);
    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, ob: ArenaObstacle, timeSec: number): void {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    if (ob.kind === 'pillar') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(4, 16, ob.radius, ob.radius * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6d3d1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.arc(-8, -8, ob.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const lit = ob.fuseTimer > 0;
      ctx.fillStyle = lit && Math.floor(timeSec * 20) % 2 === 0 ? '#fde047' : '#e11d48';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-20, -24, 40, 48, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💎', 0, 0);
    }
    ctx.restore();
  }

  private drawHecatePhantom(ctx: CanvasRenderingContext2D, h: HecatePhantomEntity, timeSec: number, vfx: VFXEngine, scale = 1.0): void {
    ctx.save();
    ctx.translate(h.x, h.y + Math.sin(timeSec * 4) * 10);
    ctx.scale(scale, scale);
    // Pre-baked crimson glow sprite instead of costly ctx.shadowBlur!
    vfx.drawGlow(ctx, 'crimson', 0, -75, 118, 0.72);
    ctx.globalAlpha = 0.74;
    const img = this.assets.echoes.nightmare_hecate;
    ctx.drawImage(img, -95, -170, 190, 190);
    ctx.globalAlpha = 1;
    if (h.slashAnim > 0) {
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, -60, 125, h.slashAngle - 1.1, h.slashAngle + 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawEchoEnemy(ctx: CanvasRenderingContext2D, e: EchoEnemyEntity, timeSec: number, vfx: VFXEngine, showParryPrompt = false): void {
    // Disguised Chest Mimic looks like a glowing golden treasure box until close!
    if (e.mimicDisguised) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const glow = 0.55 + Math.sin(timeSec * 6) * 0.25;
      ctx.strokeStyle = `rgba(250, 204, 21, ${glow})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -4, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧰', 0, -4);
      ctx.restore();
      return;
    }

    const drawSize = e.isBoss ? 156 : e.isRed120 ? 116 : e.isElite ? 104 : 74;
    const bob = e.staggerTimer > 0 ? 10 : Math.sin(timeSec * 6 + e.wobblePhase) * 4;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 10, drawSize * 0.36, drawSize * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lv.120 Red-Name dark crimson lightning aura (pre-baked glow sprite, zero shadowBlur!)
    if (e.isRed120) {
      vfx.drawGlow(ctx, 'crimson', 0, -drawSize * 0.4, drawSize * 0.72, 0.65);
      ctx.save();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = timeSec * 7 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 32, -20 + Math.sin(a) * 20);
        ctx.lineTo(Math.cos(a + 0.3) * 56, -40 + Math.sin(a + 0.3) * 35);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shiny (异相闪光) rainbow star aura (pre-baked glow sprite, zero shadowBlur!)
    if (e.isShiny) {
      const hue = Math.floor(timeSec * 220) % 360;
      vfx.drawGlow(ctx, Math.floor(timeSec * 4) % 2 === 0 ? 'purple' : 'gold', 0, -drawSize * 0.4, drawSize * 0.7, 0.72);
      ctx.save();
      ctx.strokeStyle = `hsl(${hue}, 95%, 65%)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.4, drawSize * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Yellow-White Double Parry Ring (SIGNATURE Wuthering Waves Telegraph!)
    if (e.parryWindowTimer > 0) {
      const prog = 1 - Math.max(0, e.parryWindowTimer / Math.max(0.01, e.parryWindowMax));
      const targetR = drawSize * 0.42;
      const outerR = targetR + (1 - prog) * 76;
      ctx.save();
      ctx.translate(0, -drawSize * 0.42);
      // Inner golden target ring
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, targetR, 0, Math.PI * 2);
      ctx.stroke();
      // Shrinking white ring
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      if (showParryPrompt) {
        const py = -outerR - 22;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-64, py - 12, 128, 24, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = '900 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('[Space] 逆势回击!', 0, py);
      } else {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.font = '900 14px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('弹!', 0, -outerR - 6);
        ctx.fillText('弹!', 0, -outerR - 6);
      }
      ctx.restore();
    }

    // Draw Echo Sprite PNG! (Zero ctx.filter — uses pre-baked element glow sprites!)
    const img = this.assets.echoes[e.echoId];
    ctx.save();
    ctx.translate(0, bob);
    if (e.staggerTimer > 0) {
      ctx.scale(1.12, 0.78);
    }
    if (e.echoId === 'prism' && e.prismElement) {
      vfx.drawGlow(ctx, e.prismElement === 'spectro' ? 'gold' : 'purple', 0, -drawSize * 0.42, drawSize * 0.65, 0.7);
    }
    if (e.freezeTimer > 0) {
      vfx.drawGlow(ctx, 'cyan', 0, -drawSize * 0.42, drawSize * 0.62, 0.65);
    }
    ctx.drawImage(img, -drawSize / 2, -drawSize + 14, drawSize, drawSize);
    if (e.freezeTimer > 0) {
      ctx.fillStyle = 'rgba(125,211,252,0.32)';
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.42, drawSize * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.42, drawSize * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Spectro Frazzle rotating starburst sigil on main canvas (blazing holy crown at 10 stacks!)
    if (e.frazzleStacks > 0) {
      // Drawn inside entity-local ctx (translated to e.x, e.y)
      // Wait: drawEchoEnemy receives ctx, e, timeSec — let's draw crisp starburst directly via inline path
      const maxed = e.frazzleStacks >= 10;
      const sr = (maxed ? 36 : 18 + e.frazzleStacks * 1.4) * (1 + Math.sin(timeSec * (maxed ? 12 : 7)) * 0.12);
      ctx.save();
      ctx.translate(0, -28);
      ctx.rotate(timeSec * (maxed ? 2.4 : 1.1));
      ctx.strokeStyle = maxed ? '#fef08a' : '#fde047';
      ctx.fillStyle = maxed ? 'rgba(254,240,138,0.3)' : 'rgba(253,224,71,0.14)';
      ctx.lineWidth = maxed ? 3 : 1.8;
      ctx.beginPath();
      const spk = maxed ? 8 : 4;
      for (let k = 0; k < spk * 2; k++) {
        const pr = k % 2 === 0 ? sr : sr * 0.36;
        const a = (k * Math.PI) / spk;
        if (k === 0) ctx.moveTo(Math.cos(a) * pr, Math.sin(a) * pr);
        else ctx.lineTo(Math.cos(a) * pr, Math.sin(a) * pr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Overhead status tags: Lv.120 red badge, Shiny, Prism immunity, Frazzle stacks, Stagger!
    let topY = -drawSize + 4;
    if (e.isRed120) {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-34, topY - 22, 68, 19, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Lv.120 高危', 0, topY - 9);
      topY -= 22;
    } else if (e.isShiny) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-28, topY - 20, 56, 17, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`异相 ${Math.ceil(e.shinyLifeSec)}s`, 0, topY - 8);
      topY -= 20;
    }
    if (e.echoId === 'prism' && e.prismElement) {
      ctx.fillStyle = e.prismElement === 'spectro' ? '#facc15' : '#a855f7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(e.prismElement === 'spectro' ? '免衍射(切弗洛洛)' : '免湮灭(切菲比)', 0, topY - 6);
      ctx.fillText(e.prismElement === 'spectro' ? '免衍射(切弗洛洛)' : '免湮灭(切菲比)', 0, topY - 6);
    }
    if (e.frazzleStacks > 0) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(`✦光噪×${e.frazzleStacks}`, 0, topY + 14);
      ctx.fillText(`✦光噪×${e.frazzleStacks}`, 0, topY + 14);
    }
    if (e.staggerTimer > 0) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.font = '900 15px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('破韧瘫痪! +50%伤', 0, topY - 12);
      ctx.fillText('破韧瘫痪! +50%伤', 0, topY - 12);
    }

    // HP Bar + White Vibration Strength Toughness Bar (for non-boss elites/mobs)
    if (!e.isBoss && (e.hp < e.maxHp || e.maxVibration > 0 || e.isRed120)) {
      const bw = e.isRed120 ? 78 : e.isElite ? 64 : 46;
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(-bw / 2, 16, bw, 6);
      ctx.fillStyle = e.isRed120 ? '#ff1744' : '#fb7185';
      ctx.fillRect(-bw / 2 + 1, 17, (bw - 2) * Math.max(0, e.hp / e.maxHp), 4);
      if (e.maxVibration > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fillRect(-bw / 2, 23, bw, 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-bw / 2 + 1, 24, (bw - 2) * Math.max(0, e.vibration / e.maxVibration), 2);
      }
    }
    ctx.restore();
  }

  private drawHero(
    ctx: CanvasRenderingContext2D,
    char: CharacterId,
    entity: CharacterEntity,
    anim: SpriteAnimState,
    scene: RenderScene
  ): void {
    const isLeader = scene.leaderId === char;
    const spSet = this.assets.sprites[char];
    const skinId = char === 'phoebe' ? scene.phoebeSkinId : scene.phrolovaSkinId;
    const isDefaultSkin = skinId === 'phoebe_default' || skinId === 'phrolova_default';
    const skinImg = isDefaultSkin ? null : this.assets.skins[skinId];
    const targetH = isLeader ? 108 : 92;

    for (const a of entity.afterimages) {
      const sp = spSet[a.view];
      const dw = targetH * (sp.width / sp.height);
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.life * 0.45);
      ctx.translate(a.x, a.y + 12);
      if (a.flipX) ctx.scale(-1, 1);
      ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(entity.x, entity.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 12, isLeader ? 26 : 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D tilted orbital starlight / musical rune halo!
    scene.vfx.drawHeroOrbitalHalo(
      ctx,
      0,
      0,
      char,
      scene.phoebeStance,
      scene.phrolovaReincarnation,
      scene.timeSec,
      scene.beatPulse,
      false,
      char === 'phoebe' ? scene.phoebeHaloColor : scene.phrolovaHaloColor
    );
    if (isLeader) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 42, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const hoverOff = char === 'phoebe' && scene.phoebeGliding ? -16 + Math.sin(scene.timeSec * 12) * 3 : 0;
    if (char === 'phoebe' && scene.phoebeGliding) {
      // Glowing flying golden broom-staff under Phoebe!
      ctx.save();
      ctx.translate(0, hoverOff + 6);
      ctx.strokeStyle = scene.phoebeTrailColor ?? '#fde047';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-42, 4);
      ctx.lineTo(42, -4);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      scene.vfx.drawGlow(ctx, 'gold', 0, hoverOff + 4, 46, 0.75);
    }

    // 【大草帽绝对领域】golden protective shield ring when ready!
    if (isLeader && scene.aegisReady) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -34, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Curved golden stamina arc beside Phoebe when gliding or recharging!
    if (char === 'phoebe' && (scene.phoebeGliding || scene.phoebeStamina < 99)) {
      const ratio = Math.max(0, Math.min(1, scene.phoebeStamina / 100));
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -28, 52, -0.75, 0.75);
      ctx.stroke();
      ctx.strokeStyle = ratio > 0.25 ? '#fde047' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -28, 52, -0.75, -0.75 + ratio * 1.5);
      ctx.stroke();
      ctx.restore();
    }

    if (entity.invulnTimer > 0 && Math.floor(scene.timeSec * 18) % 2 === 0) ctx.globalAlpha = 0.65;
    ctx.translate(0, 12 + anim.hopY + hoverOff);
    ctx.rotate(anim.tiltRad);
    ctx.scale(anim.flipX ? -anim.scaleX : anim.scaleX, anim.scaleY);

    const sp = skinImg ?? spSet[anim.view];
    const dw = targetH * (sp.width / Math.max(1, sp.height));
    ctx.drawImage(sp, -dw / 2, -targetH, dw, targetH);
    ctx.restore();

    // Floating Mini Weapon Icon gently bobbing beside hero!
    const wid = char === 'phoebe' ? scene.phoebeWeaponId : scene.phrolovaWeaponId;
    if (wid) {
      const wImg = this.assets.weapons[wid];
      const wDef = WEAPON_CATALOG[wid];
      const wx = entity.x + (char === 'phoebe' ? -42 : 42);
      const wy = entity.y - 52 + hoverOff + Math.sin(scene.timeSec * 3.8 + (char === 'phoebe' ? 0 : 1.7)) * 6;
      scene.vfx.drawGlow(ctx, wDef.rarity === 5 ? 'gold' : 'cyan', wx, wy, 24, 0.55);
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(Math.sin(scene.timeSec * 2.1) * 0.14);
      ctx.drawImage(wImg, -19, -19, 38, 38);
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projs: ProjectileEntity[], camX: number, camY: number, viewW: number, viewH: number, timeSec: number): void {
    for (const p of projs) {
      if (p.x < camX - 50 || p.x > camX + viewW + 50 || p.y < camY - 50 || p.y > camY + viewH + 50) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'skewer_meteor') {
        ctx.font = '34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🍢', 0, 0);
      } else if (p.kind === 'starflare_heavy') {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? p.radius * 1.6 : p.radius * 0.6;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'havoc_slash' || p.kind === 'echo_sword') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.4, -0.9, 0.9);
        ctx.stroke();
      } else if (p.parryable) {
        const s = 1 + Math.sin(timeSec * 16 + p.id) * 0.14;
        ctx.scale(s, s);
        ctx.fillStyle = '#e879f9';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawProjectilesBloom(ctx: CanvasRenderingContext2D, projs: ProjectileEntity[], camX: number, camY: number, viewW: number, viewH: number): void {
    for (const p of projs) {
      if (p.x < camX - 50 || p.x > camX + viewW + 50 || p.y < camY - 50 || p.y > camY + viewH + 50) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'havoc_slash' || p.kind === 'echo_sword') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.4, -0.95, 0.95);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.parryable ? '#e879f9' : p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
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
      const grad = lc.createRadialGradient(sp.x - camX, sp.y - camY, sp.radius * 0.25, sp.x - camX, sp.y - camY, sp.radius);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = grad;
      lc.beginPath();
      lc.arc(sp.x - camX, sp.y - camY, sp.radius, 0, Math.PI * 2);
      lc.fill();
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightMaskCanvas, 0, 0);
  }

  private drawOffscreenPointers(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const targets: Array<{ x: number; y: number; color: string }> = [];
    if (scene.boss) targets.push({ x: scene.boss.x, y: scene.boss.y, color: '#e11d48' });
    for (const e of scene.enemies) {
      if (e.isRed120) targets.push({ x: e.x, y: e.y, color: '#dc2626' });
      else if (e.isShiny) targets.push({ x: e.x, y: e.y, color: '#facc15' });
    }
    for (const t of targets) {
      const sx = t.x - scene.camX;
      const sy = t.y - scene.camY;
      if (sx > 40 && sx < scene.viewW - 40 && sy > 40 && sy < scene.viewH - 40) continue;
      const ang = Math.atan2(sy - scene.viewH / 2, sx - scene.viewW / 2);
      const ix = Math.max(44, Math.min(scene.viewW - 44, scene.viewW / 2 + Math.cos(ang) * scene.viewW * 0.44));
      const iy = Math.max(54, Math.min(scene.viewH - 54, scene.viewH / 2 + Math.sin(ang) * scene.viewH * 0.38));
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
