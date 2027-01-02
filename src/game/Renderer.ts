import type { LoadedAssets } from '../engine/AssetLoader';
import {
  mapBossEchoToActionId,
  type ActionSpriteManager,
  type BossActionPose,
  type HeroActionPose,
} from '../engine/ActionSpriteManager';
import type { CameraDirector } from '../engine/CameraDirector';
import type { ParticleSystem } from '../engine/ParticleSystem';
import { PostProcessLayer } from '../engine/PostProcessLayer';
import type { SpriteAnimState } from '../engine/SpriteAnimator';
import { StaticMapCache } from '../engine/StaticMapCache';
import type { VFXEngine } from '../engine/VFXEngine';
import { resolveActiveMapTheme, type SelectableMapId } from './MapRegistry';
import type { WorkshopWeatherOverride } from '../modes/CustomStageWorkshop';
import {
  WORLD_H,
  WORLD_W,
  type BiomeStage,
  type CharacterId,
  type CoopSlot,
  type EmoteIndex,
  type PhoebeStance,
  type SkinId,
  type SonataId,
  type VfxQuality,
  type WeaponId,
} from './types';
import { SONATA_CATALOG } from '../systems/EchoSonata';
import { DYNAMIC_TITLE_MAP } from '../systems/Achievements';
import { WEAPON_CATALOG } from './CosmeticsCatalog';
import type {
  ArenaObstacle,
  CharacterEntity,
  DataPortal,
  EchoEnemyEntity,
  FissureVent,
  FloatingEchoDrop,
  GrappleAnchor,
  GrappleState,
  GroundZone,
  HecatePhantomEntity,
  JumpPad,
  LaserBeam,
  LilyNode,
  LowGravZone,
  MirrorRingEntity,
  OverheadEmoteBubble,
  PicnicPad,
  PickupEntity,
  ProjectileEntity,
  QuickSwapGhost,
  ShockwaveRing,
  Spotlight,
  StellarDomainEntity,
} from './Entities';

export interface SoloHeroRenderItem {
  char: CharacterId;
  entity: CharacterEntity;
  anim: SpriteAnimState;
  skinId: SkinId;
  weaponId: WeaponId | null;
  actionPose: HeroActionPose;
  facingLeft: boolean;
  weaponSwing: number;
  aimAngle: number;
  haloColor?: string;
  trailColor?: string;
  shieldActive: boolean;
  gliding: boolean;
  stamina: number;
  berserkActive: boolean;
  activeSonata5?: SonataId | null;
  equippedTitleId?: string | null;
}

export interface CoopHeroRenderItem {
  slot: CoopSlot;
  isLocal: boolean;
  char: CharacterId;
  skinId: SkinId;
  weaponId: WeaponId | null;
  entity: CharacterEntity;
  anim: SpriteAnimState;
  actionPose: HeroActionPose;
  facingLeft: boolean;
  weaponSwing: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  stance: PhoebeStance;
  reincarnation: boolean;
  gliding: boolean;
  stamina: number;
  shieldActive: boolean;
  berserkActive?: boolean;
  grappleActive: boolean;
  downedSec?: number;
  rescueProgress?: number;
  haloColor?: string;
  trailColor?: string;
  activeSonata5?: SonataId | null;
  equippedTitleId?: string | null;
}

export interface RenderScene {
  timeSec: number;
  alpha: number;
  beatPulse: number;
  beatPulseRing?: { active: boolean; pulse: number; bassEnergy: number; inWindow: boolean };
  ghostSample?: { x: number; y: number; char: CharacterId; pose: HeroActionPose; facingLeft: boolean; label: string } | null;
  bbqSmokeSec?: number;
  weatherOverride?: WorkshopWeatherOverride;
  vfxQuality: VfxQuality;
  isMobilePerf: boolean;
  teammateVfxOpacity: number;
  lockedTargetPos: { x: number; y: number; radius: number; isBoss: boolean } | null;
  coopView?: {
    localSlot: CoopSlot;
    players: CoopHeroRenderItem[];
    p1: CoopHeroRenderItem;
    p2?: CoopHeroRenderItem;
    p3?: CoopHeroRenderItem;
    hideTeammates?: boolean;
  };
  vfx: VFXEngine;
  actionSprites: ActionSpriteManager;
  camera: CameraDirector;
  selectedMapId: SelectableMapId;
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
  soloLeader: SoloHeroRenderItem;
  soloPartner: SoloHeroRenderItem;
  stellarDomain: StellarDomainEntity | null;
  phoebe: CharacterEntity;
  phoebeAnim: SpriteAnimState;
  phoebeStance: PhoebeStance;
  phoebeSkinId: SkinId;
  phoebeWeaponId: WeaponId | null;
  phoebeActionPose: HeroActionPose;
  phoebeFacingLeft: boolean;
  phoebeWeaponSwing: number; // 0..1 active swing/charge animation
  phoebeAimAngle: number;
  phoebeShieldActive: boolean;
  phoebeHaloColor?: string;
  phoebeTrailColor?: string;
  phrolova: CharacterEntity;
  phrolovaAnim: SpriteAnimState;
  phrolovaReincarnation: boolean;
  phrolovaSkinId: SkinId;
  phrolovaWeaponId: WeaponId | null;
  phrolovaActionPose: HeroActionPose;
  phrolovaFacingLeft: boolean;
  phrolovaWeaponSwing: number;
  phrolovaAimAngle: number;
  phrolovaHaloColor?: string;
  phrolovaTrailColor?: string;
  phrolovaMaestroActive: boolean;
  mirrorRings: MirrorRingEntity[];
  hecatePhantom: HecatePhantomEntity | null;
  trioHecateActive: boolean;
  dualHecateS6Active?: boolean;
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
  jumpPads: JumpPad[];
  dataPortals: DataPortal[];
  lowGravZones: LowGravZone[];
  quickSwapGhosts: QuickSwapGhost[];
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

function lerpPos(prev: number | undefined, cur: number, alpha: number): number {
  if (prev === undefined) return cur;
  const d = cur - prev;
  if (d > 240 || d < -240) return cur;
  return prev + d * alpha;
}

type SortEntryKind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
interface SortDrawEntry {
  y: number;
  kind: SortEntryKind;
  ref: unknown;
}

export class Renderer {
  private readonly mapCache = new StaticMapCache();
  private readonly sortPool: SortDrawEntry[] = [];
  private readonly sortActive: SortDrawEntry[] = [];
  private lightMaskCanvas: HTMLCanvasElement;
  private readonly postProcess = new PostProcessLayer();

  constructor(private readonly assets: LoadedAssets) {
    this.lightMaskCanvas = document.createElement('canvas');
    // Pre-bake Stage 1 initial viewport chunks & pre-warm Y-sort slot pool (zero render closures!)
    this.mapCache.prepareTheme(resolveActiveMapTheme('classic_auto', 1));
    for (let i = 0; i < 280; i++) {
      this.sortPool.push({ y: 0, kind: 0, ref: null });
    }
  }

  public getLastVisibleChunks(): number {
    return this.mapCache.lastVisibleChunks;
  }

  private pushSort(y: number, kind: SortEntryKind, ref: unknown): void {
    const idx = this.sortActive.length;
    let slot = this.sortPool[idx];
    if (!slot) {
      slot = { y: 0, kind: 0, ref: null };
      this.sortPool.push(slot);
    }
    slot.y = y;
    slot.kind = kind;
    slot.ref = ref;
    this.sortActive.push(slot);
  }

  render(ctx: CanvasRenderingContext2D, scene: RenderScene, particles: ParticleSystem): void {
    const { viewW, viewH, camX, camY, shakeX, shakeY, biomeStage, vfx, camera, beatPulse, vfxQuality, isMobilePerf, alpha } = scene;
    const zoom = camera.zoom;
    const mapTheme = resolveActiveMapTheme(scene.selectedMapId, biomeStage);
    const bloomCtx = this.postProcess.prepareBloomPass(viewW, viewH, vfxQuality, isMobilePerf);

    ctx.save();
    ctx.fillStyle = mapTheme.clearColor;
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

    // Engine 2.0 Static 512x512 Chunk Cache with Viewport Frustum Culling!
    this.mapCache.renderVisibleChunks(ctx, mapTheme, camX, camY, viewW, viewH, zoom);

    // Rinascita Carnival: smooth sunset -> neon night plaza ambience transition!
    if (mapTheme.supportsNeonTransition && scene.isPlaying) {
      const neonT = Math.max(0, Math.min(1, (scene.timeSec - 15) / 65));
      if (neonT > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(22, 10, 52, ${(neonT * 0.42).toFixed(3)})`;
        ctx.fillRect(camX - 120, camY - 120, viewW + 240, viewH + 240);
        ctx.strokeStyle = `rgba(244, 114, 182, ${(neonT * (0.45 + beatPulse * 0.35)).toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(WORLD_W / 2, WORLD_H / 2, 240, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(neonT * 0.45).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(WORLD_W / 2, WORLD_H / 2, 480, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // VFX 4.0 Pooled Snow / Starfield Footprints directly over cached floor!
    vfx.renderFootprints(ctx);

    // Low-Gravity Star Leap Zones (Black Shores · Tethys Star Sea)
    for (let i = 0; i < scene.lowGravZones.length; i++) {
      const lz = scene.lowGravZones[i];
      ctx.save();
      ctx.translate(lz.x, lz.y);
      ctx.fillStyle = 'rgba(129, 140, 248, 0.14)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, lz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const innerR = (scene.timeSec * 55 + i * 55) % lz.radius;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '900 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ 低重力星跃区', 0, lz.radius - 14);
      ctx.restore();
    }

    // Jump Pads (Rinascita Carnival & Tethys Star Sea)
    for (let i = 0; i < scene.jumpPads.length; i++) {
      const jp = scene.jumpPads[i];
      vfx.drawGlow(ctx, 'cyan', jp.x, jp.y, 44, 0.55 + beatPulse * 0.2);
      ctx.save();
      ctx.translate(jp.x, jp.y);
      ctx.fillStyle = 'rgba(14, 116, 144, 0.68)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, jp.radius, jp.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const bounceY = Math.sin(scene.timeSec * 7 + i) * 4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, 4 + bounceY); ctx.lineTo(0, -8 + bounceY); ctx.lineTo(12, 4 + bounceY);
      ctx.moveTo(-9, 12 + bounceY); ctx.lineTo(0, 2 + bounceY); ctx.lineTo(9, 12 + bounceY);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('弹射跳板', 0, jp.radius * 0.62 + 13);
      ctx.restore();
    }

    // Bi-Directional Data Portals (Black Shores · Tethys Star Sea)
    for (let i = 0; i < scene.dataPortals.length; i++) {
      const dp = scene.dataPortals[i];
      vfx.drawGlow(ctx, dp.pairId === 1 ? 'cyan' : 'purple', dp.x, dp.y, 56, 0.72);
      ctx.save();
      ctx.translate(dp.x, dp.y);
      ctx.rotate(scene.timeSec * (dp.pairId === 1 ? 1.8 : -1.8));
      ctx.strokeStyle = dp.color;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, dp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, dp.radius * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`◈ 传送门 ${dp.pairId === 1 ? 'A' : 'B'}`, dp.x, dp.y + dp.radius + 13);
      ctx.restore();
    }

    // Phrolova Maestro Domain Expansion: Mirrored Crimson Stage + flowing glowing staves!
    if (vfx.curtainOpen > 0.02) {
      vfx.drawCrimsonOperaStage(ctx, camX, camY, viewW, viewH, scene.timeSec, beatPulse, vfx.curtainOpen, false);
      if (bloomCtx) {
        vfx.drawCrimsonOperaStage(bloomCtx, camX, camY, viewW, viewH, scene.timeSec, beatPulse, vfx.curtainOpen * 0.85, true);
      }
    }

    // VFX 3.0 Persistent Ground Decals (glass cracks, burnt staves, scattered lily petals, craters)
    vfx.renderGroundDecals(ctx);

    // Mobile Smart Soft Lock-On Star Ring beneath locked enemy!
    if (scene.lockedTargetPos) {
      const lt = scene.lockedTargetPos;
      const r = (lt.isBoss ? 56 : Math.max(30, lt.radius + 14)) + Math.sin(scene.timeSec * 8) * 3;
      ctx.save();
      ctx.translate(lt.x, lt.y + 8);
      ctx.scale(1, 0.48);
      ctx.rotate(scene.timeSec * 1.6);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.moveTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10));
        ctx.lineTo(Math.cos(a) * (r + 12), Math.sin(a) * (r + 12));
      }
      ctx.stroke();
      ctx.restore();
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
    ctx.strokeStyle = mapTheme.borderColor;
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
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.45 + 0.55 * lr), 0, Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'music_bud') {
        const pulse = 1 + (1 - lr) * 0.45;
        ctx.translate(z.x, z.y);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = `rgba(255,42,85,${0.32 + (1 - lr) * 0.42})`;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 0, 0);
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
      } else if (z.kind === 'tidal_vortex') {
        // Lorelei Deep-Sea Tidal Vortex (zero blur: swirling sapphire arcs + orbiting pearl bubbles!)
        ctx.save();
        ctx.translate(z.x, z.y);
        const friendly = z.owner === 'friendly';
        ctx.fillStyle = friendly ? `rgba(56, 189, 248, ${0.26 * lr})` : `rgba(30, 64, 175, ${0.34 * lr})`;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(scene.timeSec * (friendly ? 2.4 : -2.8));
        ctx.strokeStyle = friendly ? '#7dd3fc' : '#38bdf8';
        ctx.lineWidth = 4;
        for (let k = 0; k < 3; k++) {
          const sa = (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius * (0.45 + k * 0.22), sa, sa + 1.55);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        for (let b = 0; b < 6; b++) {
          const ba = (b * Math.PI) / 3 + scene.timeSec * 1.4;
          const br = z.radius * (0.35 + ((b * 17) % 50) / 100);
          ctx.beginPath();
          ctx.arc(Math.cos(ba) * br, Math.sin(ba) * br, 5 + (b % 3) * 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        if (bloomCtx) vfx.drawGlow(bloomCtx, 'cyan', z.x, z.y, z.radius * 0.85, 0.55 * lr);
      } else if (z.kind === 'time_stasis') {
        // Jué Golden Clockwork Time-Stasis Field (zero blur: rotating Roman dial + clock hands!)
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.18 * lr})`;
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.9 * lr})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.75 * lr})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * lr})`;
        for (let t = 0; t < 12; t++) {
          const a = (t * Math.PI) / 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * z.radius * 0.82, Math.sin(a) * z.radius * 0.82);
          ctx.lineTo(Math.cos(a) * z.radius * 0.96, Math.sin(a) * z.radius * 0.96);
          ctx.stroke();
        }
        const minA = scene.timeSec * 2.2;
        const hrA = scene.timeSec * 0.55;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(minA) * z.radius * 0.72, Math.sin(minA) * z.radius * 0.72);
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(hrA) * z.radius * 0.45, Math.sin(hrA) * z.radius * 0.45);
        ctx.stroke();
        ctx.restore();
        if (bloomCtx) vfx.drawGlow(bloomCtx, 'gold', z.x, z.y, z.radius * 0.78, 0.45 * lr);
      } else if (z.kind === 'jue_lightning_pillar') {
        // Jué Sky Lightning Pillar (first 65% telegraph ring -> final 35% blazing vertical cyan-gold thunderbolt!)
        const prog = 1 - lr;
        ctx.save();
        ctx.fillStyle = prog > 0.65 ? 'rgba(254, 240, 138, 0.42)' : 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = prog > 0.65 ? '#fef08a' : '#38bdf8';
        ctx.lineWidth = prog > 0.65 ? 4 : 2.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * Math.min(1, prog / 0.65), 0, Math.PI * 2);
        ctx.stroke();
        if (prog > 0.65) {
          const beamAlpha = Math.max(0, 1 - (prog - 0.65) / 0.35);
          ctx.globalAlpha = beamAlpha;
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(z.x - z.radius * 0.42, z.y - 520, z.radius * 0.84, 520);
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(z.x - z.radius * 0.18, z.y - 520, z.radius * 0.36, 520);
          if (bloomCtx) vfx.drawGlow(bloomCtx, 'cyan', z.x, z.y - 120, z.radius * 1.5, 0.85 * beamAlpha);
        }
        ctx.restore();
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

    // Floating bond line between active leader & partner (1P) OR Dual Resonance Light Tether when 2P are close!
    if (!scene.coopView) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(scene.soloLeader.entity.x, scene.soloLeader.entity.y - 16);
      ctx.lineTo(scene.soloPartner.entity.x, scene.soloPartner.entity.y - 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (!scene.coopView.hideTeammates) {
      const players = scene.coopView.players;
      for (let i = 0; i < players.length; i++) {
        for (let j = i + 1; j < players.length; j++) {
          const a = players[i];
          const b = players[j];
          const d = Math.hypot(a.entity.x - b.entity.x, a.entity.y - b.entity.y);
          if (d <= 340 && (a.downedSec ?? 0) <= 0 && (b.downedSec ?? 0) <= 0) {
            const tetherAlpha = Math.max(0.18, (1 - d / 340) * 0.72);
            const mx = (a.entity.x + b.entity.x) * 0.5;
            const my = (a.entity.y + b.entity.y) * 0.5 - 24 + Math.sin(scene.timeSec * 8 + i + j) * 9;
            ctx.save();
            ctx.globalAlpha = tetherAlpha;
            const grad = ctx.createLinearGradient(a.entity.x, a.entity.y - 20, b.entity.x, b.entity.y - 20);
            grad.addColorStop(0, a.slot === 'p1' ? '#38bdf8' : a.slot === 'p2' ? '#f472b6' : '#4ade80');
            grad.addColorStop(0.5, '#fde047');
            grad.addColorStop(1, b.slot === 'p2' ? '#f472b6' : '#4ade80');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 3.5 + beatPulse * 2;
            ctx.beginPath();
            ctx.moveTo(a.entity.x, a.entity.y - 20);
            ctx.quadraticCurveTo(mx, my, b.entity.x, b.entity.y - 20);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Local MP3 Dynamic Beat Pulse Ring under active hero feet (zero blur!)
    if (scene.beatPulseRing?.active) {
      this.drawLocalMusicBeatRing(ctx, scene.activeHeroX, scene.activeHeroY, scene.beatPulseRing, scene.timeSec);
    }

    // Hologram Strategy Ghost Replay translucent golden racer silhouette!
    if (scene.ghostSample) {
      this.drawHologramGhost(ctx, scene.ghostSample, scene.timeSec, scene.actionSprites);
    }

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

    // VFX 4.0 Ultimate / Boss Phase 2 Background Dimming (45% battlefield brightness; heroes & skills stay 100% lit!)
    vfx.renderDomainDimOverlay(ctx, camX, camY, viewW, viewH);

    // Shorekeeper's 3-Stage Evolving Astrolabe Stellar Domain (glows brightly above dimmed floor!)
    if (scene.stellarDomain) {
      const sd = scene.stellarDomain;
      vfx.renderStellarDomain(ctx, sd.x, sd.y, sd.radius, sd.stage, scene.timeSec, beatPulse, false);
      if (bloomCtx) vfx.renderStellarDomain(bloomCtx, sd.x, sd.y, sd.radius, sd.stage, scene.timeSec, beatPulse, true);
    }

    // Depth-sorted entities (Zero-Closure pre-allocated sort buffer + fixed-step interpolation!)
    this.sortActive.length = 0;
    for (let i = 0; i < scene.obstacles.length; i++) {
      const ob = scene.obstacles[i];
      if (ob.broken || ob.minStage > biomeStage) continue;
      this.pushSort(ob.y, 0, ob);
    }
    for (let i = 0; i < scene.quickSwapGhosts.length; i++) {
      const gh = scene.quickSwapGhosts[i];
      this.pushSort(gh.y, 8, gh);
    }
    for (let i = 0; i < scene.enemies.length; i++) {
      const e = scene.enemies[i];
      const ex = lerpPos(e.prevX, e.x, alpha);
      const ey = lerpPos(e.prevY, e.y, alpha);
      if (ex < camX - 120 || ex > camX + viewW + 120 || ey < camY - 120 || ey > camY + viewH + 120) continue;
      this.pushSort(ey, 1, e);
    }
    if (scene.boss) {
      this.pushSort(lerpPos(scene.boss.prevY, scene.boss.y, alpha), 1, scene.boss);
    }
    if (scene.hecatePhantom) {
      const h = scene.hecatePhantom;
      this.pushSort(h.y - 20, 2, h);
      if (scene.dualHecateS6Active) {
        this.pushSort(h.y - 16, 9, h);
      }
      if (scene.trioHecateActive) {
        this.pushSort(h.y - 2, 3, h);
        this.pushSort(h.y - 2, 4, h);
      }
    }
    if (scene.coopView) {
      for (const pl of scene.coopView.players) {
        this.pushSort(lerpPos(pl.entity.prevY, pl.entity.y, alpha), 5, pl);
      }
    } else {
      this.pushSort(lerpPos(scene.soloLeader.entity.prevY, scene.soloLeader.entity.y, alpha), 6, scene.soloLeader);
      this.pushSort(lerpPos(scene.soloPartner.entity.prevY, scene.soloPartner.entity.y, alpha), 7, scene.soloPartner);
    }
    this.sortActive.sort((a, b) => a.y - b.y);
    for (let i = 0; i < this.sortActive.length; i++) {
      const item = this.sortActive[i];
      switch (item.kind) {
        case 0:
          this.drawObstacle(ctx, item.ref as ArenaObstacle, scene.timeSec);
          break;
        case 1:
          this.drawEchoEnemy(ctx, item.ref as EchoEnemyEntity, scene.timeSec, vfx, scene.showParryPrompt, scene.actionSprites, alpha);
          break;
        case 2:
          this.drawHecatePhantom(ctx, item.ref as HecatePhantomEntity, scene.timeSec, vfx, 1.0);
          break;
        case 3: {
          const h = item.ref as HecatePhantomEntity;
          ctx.save(); ctx.translate(-92, 18);
          this.drawHecatePhantom(ctx, h, scene.timeSec, vfx, 0.6);
          ctx.restore();
          break;
        }
        case 4: {
          const h = item.ref as HecatePhantomEntity;
          ctx.save(); ctx.translate(92, 18);
          this.drawHecatePhantom(ctx, h, scene.timeSec, vfx, 0.6);
          ctx.restore();
          break;
        }
        case 5:
          this.drawCoopHero(ctx, item.ref as CoopHeroRenderItem, scene);
          break;
        case 6:
          this.drawHero(ctx, scene.soloLeader, true, scene);
          break;
        case 7:
          this.drawHero(ctx, scene.soloPartner, false, scene);
          break;
        case 8:
          this.drawQuickSwapGhost(ctx, item.ref as QuickSwapGhost, scene);
          break;
        case 9: {
          // Phrolova S6: Twin Left-Flanking Hecate Phantom (full crimson pincer twin!)
          const h = item.ref as HecatePhantomEntity;
          ctx.save();
          ctx.translate(-108, -8);
          this.drawHecatePhantom(ctx, h, scene.timeSec + 0.45, vfx, 0.92);
          ctx.restore();
          break;
        }
      }
    }

    // Bloom-layer glow halos for heroes, Frazzle starbursts, and yellow-white parry rings!
    if (bloomCtx) {
      if (scene.coopView) {
        for (const pl of scene.coopView.players) {
          vfx.drawHeroOrbitalHalo(bloomCtx, pl.entity.x, pl.entity.y, pl.char, pl.stance, pl.reincarnation, scene.timeSec, beatPulse, true, pl.haloColor);
        }
      } else {
        const sl = scene.soloLeader;
        const sp = scene.soloPartner;
        vfx.drawHeroOrbitalHalo(bloomCtx, sl.entity.x, sl.entity.y, sl.char, scene.phoebeStance, scene.phrolovaReincarnation, scene.timeSec, beatPulse, true, sl.haloColor);
        vfx.drawHeroOrbitalHalo(bloomCtx, sp.entity.x, sp.entity.y, sp.char, scene.phoebeStance, scene.phrolovaReincarnation, scene.timeSec, beatPulse, true, sp.haloColor);
      }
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

    // World-space VFX 3.0 (Stained Dome, Spider Lilies, Echo Q Projections, 3-layer Ribbons, Swords, Requiem Cross!)
    vfx.renderWorldVFX(ctx, this.assets, scene.timeSec, false, scene.actionSprites);
    if (bloomCtx) vfx.renderWorldVFX(bloomCtx, this.assets, scene.timeSec, true, scene.actionSprites);

    // 3-Layer Anime Lasers & Projectiles (echoed to bloom layer, respecting teammateVfxOpacity!)
    for (const l of scene.lasers) {
      const a = Math.max(0, l.life / l.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      // Layer 1: Dark comic edge outline
      ctx.strokeStyle = l.owner === 'friendly' ? '#2e1024' : '#3a0414';
      ctx.lineWidth = l.width * 1.28;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      // Layer 2: Theme color stream
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * 0.88;
      ctx.stroke();
      // Layer 3: Blazing white core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, l.width * 0.3);
      ctx.stroke();
      ctx.restore();
      if (bloomCtx) {
        bloomCtx.save();
        bloomCtx.globalAlpha = a;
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
    this.drawProjectiles(ctx, scene.projectiles, camX, camY, viewW, viewH, scene.timeSec, scene.leaderId, scene.teammateVfxOpacity, alpha, scene.coopView?.localSlot);
    if (bloomCtx) this.drawProjectilesBloom(bloomCtx, scene.projectiles, camX, camY, viewW, viewH, alpha);

    particles.render(ctx);
    const activeWeather =
      scene.weatherOverride && scene.weatherOverride !== 'auto'
        ? scene.weatherOverride
        : mapTheme.weather;
    particles.renderAmbientPetals(ctx, camX, camY, viewW, viewH, activeWeather);

    // Overhead emote bubbles (works for all 4 heroes in 1P, 2P & 3P!)
    for (const bub of scene.overheadBubbles) {
      const target = scene.coopView
        ? ((bub.coopSlot === 'p3' ? scene.coopView.p3?.entity : bub.coopSlot === 'p2' ? scene.coopView.p2?.entity : scene.coopView.p1.entity) ?? scene.coopView.p1.entity)
        : (bub.character === scene.soloPartner.char ? scene.soloPartner.entity : scene.soloLeader.entity);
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

    // Screen-space VFX 3.0 Overlays (Opera Curtains, Shatter Cracks, Single & Dual Cut-ins!)
    vfx.renderScreenOverlays(ctx, this.assets, viewW, viewH, scene.actionSprites);

    // Chromatic Aberration Tear pulse
    const chroma = camera.getActiveChroma();
    if (chroma > 0) {
      this.postProcess.applyChromaticAberration(ctx.canvas, ctx, viewW, viewH, chroma, vfxQuality);
    }

    // Impact Frames, Comic Speed Lines, Screen-Space Ripples & Beat Edge Pulse
    this.postProcess.renderImpactAndRipples(ctx, camera, viewW, viewH, beatPulse, vfx.curtainOpen > 0.2);

    // 2P PvPvE BBQ Grease Smoke Screen Perimeter (zero blur, center 55% stays crystal clear for parry!)
    if ((scene.bbqSmokeSec ?? 0) > 0) {
      this.drawBbqSmokePerimeter(ctx, viewW, viewH, scene.bbqSmokeSec!, scene.timeSec);
    }

    // Offscreen pointer arrows (Boss / Red-120 / Shiny + 2P/3P Co-op Teammates!)
    if (scene.isPlaying) {
      this.drawOffscreenPointers(ctx, scene);
      if (scene.coopView && !scene.coopView.hideTeammates) this.drawCoopTeammatePointer(ctx, scene);
    }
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
    } else if (ob.kind === 'firework_barrel') {
      const lit = ob.fuseTimer > 0;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 22, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit && Math.floor(timeSec * 22) % 2 === 0 ? '#fef08a' : '#dc2626';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-22, -26, 44, 50, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-20, -6, 40, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎆', 0, -1);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.fillText(lit ? '即将引爆!' : '烟花桶', 0, 34);
    } else if (ob.kind === 'ice_pillar') {
      ctx.fillStyle = 'rgba(14,116,144,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 22, 26, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.88)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(22, -14);
      ctx.lineTo(18, 22);
      ctx.lineTo(-18, 22);
      ctx.lineTo(-22, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(0, -34); ctx.lineTo(8, -10); ctx.lineTo(0, 16); ctx.lineTo(-8, -10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#075985';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄ 寒冰柱', 0, 34);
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

  /** v3.3 M2: Quick-Swap Ghost (真·合轴残影) — strictly uses worn skinId (ZERO flashback!). */
  private drawQuickSwapGhost(ctx: CanvasRenderingContext2D, gh: QuickSwapGhost, scene: RenderScene): void {
    const a = Math.max(0, Math.min(1, gh.life / gh.maxLife));
    const poseImg = scene.actionSprites.getHeroFrame(gh.skinId, gh.pose);
    const activeImg = poseImg ?? this.assets.skins[gh.skinId];
    const targetH = 118;
    const drawAspect = activeImg.width / Math.max(1, activeImg.height);
    const dw = Math.min(targetH * 1.45, targetH * drawAspect);
    const dh = dw / Math.max(0.25, drawAspect);

    ctx.save();
    ctx.translate(gh.x, gh.y);
    scene.vfx.drawGlow(ctx, gh.char === 'phoebe' ? 'gold' : 'crimson', 0, -44, 68, a * 0.72);
    ctx.strokeStyle = gh.haloColor;
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = a * 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 12, 46 * (1.15 - a * 0.2), 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.42 + a * 0.45;
    ctx.translate(0, 12 - Math.sin(a * Math.PI) * 10);
    ctx.scale(gh.facingLeft ? -1.04 : 1.04, 1.02);
    ctx.drawImage(activeImg, -dw / 2, -dh, dw, dh);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.fillStyle = gh.char === 'phoebe' ? '#fef08a' : '#fecdd3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gh.x - 36, gh.y - targetH - 18, 72, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('合轴残影', gh.x, gh.y - targetH - 9);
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

  private drawEchoEnemy(
    ctx: CanvasRenderingContext2D,
    e: EchoEnemyEntity,
    timeSec: number,
    vfx: VFXEngine,
    showParryPrompt = false,
    actionSprites?: ActionSpriteManager,
    alpha = 1
  ): void {
    const rx = lerpPos(e.prevX, e.x, alpha);
    const ry = lerpPos(e.prevY, e.y, alpha);
    // Disguised Chest Mimic looks like a glowing golden treasure box until close!
    if (e.mimicDisguised) {
      ctx.save();
      ctx.translate(rx, ry);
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

    const drawSize = e.isBoss ? (e.echoId === 'jue' ? 222 : 186) : e.isRed120 ? 116 : e.isElite ? 104 : 74;
    const elev = e.isBoss && e.staggerTimer <= 0
      ? Math.max(0, (e.echoId === 'jue' ? 26 : 14) + Math.sin(timeSec * 3.2 + e.wobblePhase) * 9)
      : 0;
    const bob = e.staggerTimer > 0 ? 12 : -elev + Math.sin(timeSec * 6 + e.wobblePhase) * 3;
    const shScale = Math.max(0.55, 1 - elev / 110);
    const shAlpha = Math.max(0.14, 0.29 - elev / 260);

    ctx.save();
    ctx.translate(rx, ry);

    // 2.5D Elevation-reactive Shadow
    ctx.fillStyle = `rgba(0,0,0,${shAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 12, drawSize * 0.36 * shScale, drawSize * 0.15 * shScale, 0, 0, Math.PI * 2);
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

    // Draw Echo Sprite PNG OR v3.2 4-Pose Hand-Painted Boss Action Frame!
    const bossActionId = e.isBoss ? mapBossEchoToActionId(e.echoId) : null;
    let bossPose: BossActionPose = 'idle';
    if (e.isBoss) {
      if (e.staggerTimer > 0) bossPose = 'broken';
      else if (e.hp <= e.maxHp * 0.3 || e.phase >= 2) bossPose = 'phase2';
      else if (e.parryWindowTimer > 0 || e.laserActive || e.aiState === 'attack' || e.aiState === 'windup') bossPose = 'attack';
    }
    const img = (bossActionId && actionSprites?.getBossFrame(bossActionId, bossPose)) || this.assets.echoes[e.echoId];
    // Boss phase2 raging aura + electric arcs / Lorelei Day-Night aura / broken crystal tremor
    if (e.isBoss && e.echoId === 'lorelei') {
      ctx.save();
      ctx.strokeStyle = e.loreleiNightMode ? '#6366f1' : '#fde047';
      ctx.lineWidth = e.loreleiShieldHp && e.loreleiShieldHp > 0 ? 4.5 : 2.5;
      ctx.setLineDash(e.loreleiNightMode ? [10, 6] : []);
      ctx.beginPath();
      ctx.arc(0, -drawSize * 0.42, drawSize * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (e.isBoss && bossPose === 'phase2') {
      const auraCol =
        e.echoId === 'sentry_construct' || e.echoId === 'lorelei'
          ? 'cyan'
          : e.echoId === 'dragon_of_dirge'
            ? 'orange'
            : e.echoId === 'crownless'
              ? 'purple'
              : e.echoId === 'jue'
                ? 'gold'
                : 'crimson';
      vfx.drawGlow(ctx, auraCol, 0, -drawSize * 0.44, drawSize * 0.74, 0.58);
    }
    const brokenTremorX = e.isBoss && bossPose === 'broken' ? Math.sin(timeSec * 48) * 3 : 0;
    const bossW = drawSize * (img.width >= img.height ? 1 : img.width / Math.max(1, img.height));
    const bossH = drawSize * (img.height > img.width ? 1 : img.height / Math.max(1, img.width));
    ctx.save();
    ctx.translate(brokenTremorX, bob);
    if (e.staggerTimer > 0) {
      ctx.scale(1.1, 0.82);
    }
    if (e.echoId === 'prism' && e.prismElement) {
      vfx.drawGlow(ctx, e.prismElement === 'spectro' ? 'gold' : 'purple', 0, -drawSize * 0.42, drawSize * 0.65, 0.7);
    }
    if (e.freezeTimer > 0) {
      vfx.drawGlow(ctx, 'cyan', 0, -drawSize * 0.42, drawSize * 0.62, 0.65);
    }
    ctx.drawImage(img, -bossW / 2, -bossH + 14, bossW, bossH);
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
    item: SoloHeroRenderItem,
    isLeader: boolean,
    scene: RenderScene
  ): void {
    const { char, entity, anim, skinId, actionPose: pose, facingLeft, weaponSwing: wSwing, aimAngle } = item;
    const haloColor = item.haloColor ?? '#fde047';
    const teammateAlpha = isLeader ? 1 : Math.max(0.2, Math.min(1, scene.teammateVfxOpacity));

    // ZERO-FLASHBACK IRON RULE: ALWAYS fetch frame from THIS EXACT `skinId`!
    // Never fall back to `default` sprites for any non-default skin!
    const poseImg = scene.actionSprites.getHeroFrame(skinId, pose);
    const sameSkinStatic = this.assets.skins[skinId];
    const activeImg = poseImg ?? sameSkinStatic;
    const targetH = isLeader ? 122 : 102;

    // Afterimages reuse the exact same worn skin image (zero flashback!)
    for (const a of entity.afterimages) {
      const dw = targetH * (activeImg.width / Math.max(1, activeImg.height));
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.life * 0.36 * teammateAlpha);
      ctx.translate(a.x, a.y + 12);
      if (a.flipX) ctx.scale(-1, 1);
      ctx.drawImage(activeImg, -dw / 2, -targetH, dw, targetH);
      ctx.restore();
    }

    const airH = entity.airHeight ?? 0;
    const hitStun = entity.hitStunTimer ?? 0;
    const hoverOff =
      -airH +
      (item.gliding ? -22 + Math.sin(scene.timeSec * 12) * 3.5 :
      isLeader && scene.grappleState ? -26 : 0);
    const elev = Math.max(0, -hoverOff);
    const shScale = Math.max(0.32, 1 - elev / 170);
    const shAlpha = Math.max(0.09, 0.28 - elev / 340);

    const hx = lerpPos(entity.prevX, entity.x, scene.alpha) + (hitStun > 0 ? Math.sin(scene.timeSec * 90) * 5 : 0);
    const hy = lerpPos(entity.prevY, entity.y, scene.alpha);
    ctx.save();
    ctx.translate(hx, hy);

    // Airborne Plunge Slam world-space cue!
    if (isLeader && airH > 22 && !entity.plunging) {
      ctx.save();
      const py = hoverOff - targetH - 18;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-56, py - 10, 112, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[左键] 下落猛击!', 0, py);
      ctx.restore();
    }

    // 2.5D Elevation-reactive Soft Ground Shadow
    ctx.fillStyle = `rgba(0,0,0,${shAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 12, (isLeader ? 29 : 23) * shScale, 11 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Per-skin Rim Glow aura (pre-baked glow sprite, teammate VFX opacity respected!)
    const rimKey: 'gold' | 'cyan' | 'white' | 'crimson' | 'purple' | 'orange' =
      char === 'phoebe'
        ? (skinId === 'phoebe_starry_concerto' ? 'cyan' : 'gold')
        : char === 'zani'
          ? (skinId === 'zani_formal' ? 'crimson' : skinId === 'zani_legendary' ? 'gold' : 'orange')
          : char === 'shorekeeper'
            ? (skinId === 'shorekeeper_formal' ? 'purple' : skinId === 'shorekeeper_legendary' ? 'white' : 'cyan')
            : (skinId === 'phrolova_white_symphony' ? 'white' : skinId === 'phrolova_night_shadow' ? 'crimson' : 'purple');
    ctx.save();
    ctx.globalAlpha = teammateAlpha;
    scene.vfx.drawGlow(ctx, rimKey, 0, -42 + hoverOff, isLeader ? (item.berserkActive ? 74 : 58) : 44, item.berserkActive ? 0.52 : 0.34);
    ctx.restore();

    // 3D tilted orbital starlight / musical rune halo!
    ctx.save();
    ctx.globalAlpha = teammateAlpha;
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
      haloColor
    );
    ctx.restore();
    if (isLeader) {
      ctx.strokeStyle = item.berserkActive ? '#fb923c' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = item.berserkActive ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 42, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (item.activeSonata5) {
        this.drawSonataFivePieceAura(ctx, item.activeSonata5, scene.timeSec, hoverOff);
      }
    }

    // Phoebe Broom-Staff Glide
    if (char === 'phoebe' && item.gliding) {
      ctx.save();
      ctx.translate(0, hoverOff + 6);
      ctx.strokeStyle = item.trailColor ?? '#fde047';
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

    // Shorekeeper 【化蝶穿梭】 Butterfly Phase Glide wings & azure stardust!
    if (char === 'shorekeeper' && item.gliding) {
      const flap = Math.sin(scene.timeSec * 22) * 0.25;
      ctx.save();
      ctx.translate(0, -40 + hoverOff);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
      ctx.strokeStyle = item.haloColor ?? '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-34, -8, 28, 16, -0.45 + flap, 0, Math.PI * 2);
      ctx.ellipse(34, -8, 28, 16, 0.45 - flap, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      scene.vfx.drawGlow(ctx, 'cyan', 0, -34 + hoverOff, 54, 0.62);
    }

    // Zani 12s Greatsword Berserk Flame Halo!
    if (char === 'zani' && item.berserkActive) {
      ctx.save();
      ctx.translate(0, -36 + hoverOff);
      ctx.strokeStyle = skinId === 'zani_formal' ? '#ef4444' : '#f97316';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.rotate(scene.timeSec * 2.4);
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(scene.timeSec * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Character Protective Shields: Phoebe Hex Dome / Zani Flame Tower Shield / Shorekeeper Star Lattice!
    if (item.shieldActive) {
      ctx.save();
      ctx.translate(0, -40 + hoverOff);
      if (char === 'zani') {
        ctx.fillStyle = skinId === 'zani_formal' ? 'rgba(220, 38, 38, 0.24)' : 'rgba(249, 115, 22, 0.22)';
        ctx.strokeStyle = skinId === 'zani_formal' ? '#ef4444' : '#fde047';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(54, -36);
        ctx.lineTo(48, 34);
        ctx.lineTo(0, 62);
        ctx.lineTo(-48, 34);
        ctx.lineTo(-54, -36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (char === 'shorekeeper') {
        ctx.rotate(-scene.timeSec * 0.8);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? 68 : 54;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.rotate(scene.timeSec * 0.65);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = 68 + Math.sin(scene.timeSec * 10 + i) * 2.5;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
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

    // Curved stamina arc for Phoebe Broom Glide or Shorekeeper Butterfly Glide!
    if ((char === 'phoebe' || char === 'shorekeeper') && (item.gliding || item.stamina < 99)) {
      const ratio = Math.max(0, Math.min(1, item.stamina / 100));
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -28, 52, -0.75, 0.75);
      ctx.stroke();
      ctx.strokeStyle = ratio > 0.25 ? (char === 'shorekeeper' ? '#38bdf8' : '#fde047') : '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -28, 52, -0.75, -0.75 + ratio * 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // 2.5D physical velocity forward lean + breathing + squash & stretch
    const leanRad = Math.max(-0.14, Math.min(0.14, entity.vx / 2600));
    if (entity.invulnTimer > 0 && Math.floor(scene.timeSec * 18) % 2 === 0) ctx.globalAlpha = 0.65;
    ctx.translate(0, 12 + anim.hopY + hoverOff);
    ctx.rotate(anim.tiltRad * 0.45 + leanRad);
    ctx.scale(facingLeft ? -anim.scaleX : anim.scaleX, anim.scaleY);

    const drawAspect = activeImg.width / Math.max(1, activeImg.height);
    const dw = Math.min(targetH * 1.45, targetH * drawAspect);
    const dh = dw / Math.max(0.25, drawAspect);
    ctx.drawImage(activeImg, -dw / 2, -dh, dw, dh);
    ctx.restore();

    if (isLeader && item.equippedTitleId) {
      this.drawDynamicOverheadTitle(ctx, item.equippedTitleId, entity.x, entity.y - targetH - 18 + hoverOff, scene.timeSec);
    }

    // Dynamic Weapon Choreography (orbits / swings forward along aimAngle on attacks & skills!)
    const wid = item.weaponId;
    if (wid && this.assets.weapons[wid]) {
      const wImg = this.assets.weapons[wid];
      const wDef = WEAPON_CATALOG[wid];
      const swingAng = wSwing > 0
        ? aimAngle + Math.sin((1 - wSwing) * Math.PI * 1.35) * 1.05 - 0.35
        : (char === 'phoebe' || char === 'zani' ? Math.PI : 0);
      const orbitR = wSwing > 0 ? 52 + wSwing * 18 : 42;
      const wx = entity.x + Math.cos(swingAng) * orbitR;
      const wy = entity.y - 48 + hoverOff + Math.sin(swingAng) * orbitR * 0.45 + (wSwing > 0 ? 0 : Math.sin(scene.timeSec * 3.8 + (char === 'phoebe' ? 0 : 1.7)) * 6);
      ctx.save();
      ctx.globalAlpha = teammateAlpha;
      scene.vfx.drawGlow(ctx, wDef.rarity === 5 ? 'gold' : 'cyan', wx, wy, wSwing > 0 ? 34 : 24, wSwing > 0 ? 0.85 : 0.52);
      if (wSwing > 0.1) {
        ctx.strokeStyle = wDef.rarity === 5 ? '#fde047' : '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(entity.x, entity.y - 42 + hoverOff, orbitR + 8, aimAngle - 0.7, aimAngle + 0.7);
        ctx.stroke();
      }
      ctx.translate(wx, wy);
      ctx.rotate(wSwing > 0 ? aimAngle + 0.4 : Math.sin(scene.timeSec * 2.1) * 0.14);
      const ws = wSwing > 0 ? 48 : 38;
      ctx.drawImage(wImg, -ws / 2, -ws / 2, ws, ws);
      ctx.restore();
    }
  }

  private drawCoopHero(ctx: CanvasRenderingContext2D, item: CoopHeroRenderItem, scene: RenderScene): void {
    const { char, skinId, weaponId, entity, anim, actionPose, facingLeft, weaponSwing, aimAngle, isLocal, slot } = item;
    const teammateAlpha = isLocal ? 1 : Math.max(0.2, Math.min(1, scene.teammateVfxOpacity));
    const haloColor = item.haloColor ?? (slot === 'p1' ? '#38bdf8' : slot === 'p2' ? '#ff2a55' : '#22c55e');

    // ZERO-FLASHBACK: strictly fetch action frame for THIS player's exact equipped skinId!
    const poseImg = scene.actionSprites.getHeroFrame(skinId, actionPose);
    const activeImg = poseImg ?? this.assets.skins[skinId];
    const targetH = isLocal ? 122 : 114;

    for (const a of entity.afterimages) {
      const dw = targetH * (activeImg.width / Math.max(1, activeImg.height));
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.life * 0.36 * teammateAlpha);
      ctx.translate(a.x, a.y + 12);
      if (a.flipX) ctx.scale(-1, 1);
      ctx.drawImage(activeImg, -dw / 2, -targetH, dw, targetH);
      ctx.restore();
    }

    const airH = entity.airHeight ?? 0;
    const hitStun = entity.hitStunTimer ?? 0;
    const hoverOff =
      -airH +
      (char === 'phoebe' && item.gliding ? -22 + Math.sin(scene.timeSec * 12) * 3.5 :
      item.grappleActive ? -26 : 0);
    const elev = Math.max(0, -hoverOff);
    const shScale = Math.max(0.32, 1 - elev / 170);
    const shAlpha = Math.max(0.09, 0.28 - elev / 340);

    const hx = lerpPos(entity.prevX, entity.x, scene.alpha) + (hitStun > 0 ? Math.sin(scene.timeSec * 90) * 5 : 0);
    const hy = lerpPos(entity.prevY, entity.y, scene.alpha);
    ctx.save();
    ctx.translate(hx, hy);

    // Shadow
    ctx.fillStyle = `rgba(0,0,0,${shAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 12, 28 * shScale, 11 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Distinct P1 (Cyan-Gold) vs P2 (Crimson-Violet) vs P3 (Emerald-Mint) Foot Locator Ring (+ 5-pc Sonata Aura!)
    ctx.save();
    ctx.strokeStyle = slot === 'p1' ? '#38bdf8' : slot === 'p2' ? '#ff2a55' : '#22c55e';
    ctx.lineWidth = isLocal ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 42, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = slot === 'p1' ? '#fde047' : slot === 'p2' ? '#c084fc' : '#86efac';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 12, 48, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    if (item.activeSonata5) {
      ctx.save();
      ctx.globalAlpha = teammateAlpha;
      this.drawSonataFivePieceAura(ctx, item.activeSonata5, scene.timeSec, hoverOff);
      ctx.restore();
    }

    // Rim Glow & Orbital Halo scaled by teammateVfxOpacity
    ctx.save();
    ctx.globalAlpha = teammateAlpha;
    scene.vfx.drawGlow(ctx, slot === 'p1' ? 'cyan' : slot === 'p2' ? 'crimson' : 'gold', 0, -42 + hoverOff, 54, 0.34);
    scene.vfx.drawHeroOrbitalHalo(ctx, 0, 0, char, item.stance, item.reincarnation, scene.timeSec, scene.beatPulse, false, haloColor);
    ctx.restore();

    if ((char === 'phoebe' || char === 'shorekeeper') && item.gliding) {
      ctx.save();
      ctx.globalAlpha = teammateAlpha;
      if (char === 'shorekeeper') {
        const flap = Math.sin(scene.timeSec * 22) * 0.25;
        ctx.translate(0, -40 + hoverOff);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
        ctx.strokeStyle = item.haloColor ?? '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(-34, -8, 28, 16, -0.45 + flap, 0, Math.PI * 2);
        ctx.ellipse(34, -8, 28, 16, 0.45 - flap, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.translate(0, hoverOff + 6);
        ctx.strokeStyle = item.trailColor ?? '#fde047';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-42, 4);
        ctx.lineTo(42, -4);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (item.shieldActive) {
      ctx.save();
      ctx.globalAlpha = teammateAlpha;
      ctx.translate(0, -40 + hoverOff);
      ctx.rotate(char === 'zani' ? 0 : scene.timeSec * 0.65);
      ctx.fillStyle = char === 'zani' ? 'rgba(249, 115, 22, 0.24)' : char === 'shorekeeper' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(254, 240, 138, 0.16)';
      ctx.strokeStyle = char === 'zani' ? '#fb923c' : char === 'shorekeeper' ? '#7dd3fc' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 68 + Math.sin(scene.timeSec * 10 + i) * 2.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Overhead P1 / P2 Tag + Mini Teammate HP Bar + Downed 15s Ring & 2.5s Rescue Bar!
    const downedSec = item.downedSec ?? 0;
    const rescueProg = item.rescueProgress ?? 0;
    if (downedSec > 0) {
      const ratio = Math.max(0, Math.min(1, downedSec / 15));
      ctx.save();
      ctx.strokeStyle = 'rgba(220,38,38,0.35)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 4, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 4, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      if (rescueProg > 0.01) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 4, 51, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, rescueProg));
        ctx.stroke();
      }
      const promptY = -targetH - 28;
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-54, promptY - 12, 108, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isLocal ? `濒死 ${downedSec.toFixed(1)}s` : `[F] 长按救援 ${downedSec.toFixed(0)}s`, 0, promptY - 1);
      if (rescueProg > 0.01) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.beginPath();
        ctx.roundRect(-44, promptY + 13, 88, 8, 4);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.roundRect(-43, promptY + 14, Math.max(4, 86 * Math.min(1, rescueProg)), 6, 3);
        ctx.fill();
      }
      ctx.restore();
    }

    const tagY = -targetH + 2 + hoverOff;
    ctx.save();
    ctx.fillStyle = downedSec > 0 ? '#dc2626' : slot === 'p1' ? '#0284c7' : slot === 'p2' ? '#be123c' : '#15803d';
    ctx.strokeStyle = slot === 'p1' ? '#fde047' : slot === 'p2' ? '#fbcfe8' : '#bbf7d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, tagY - 18, 34, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(slot.toUpperCase(), 0, tagY - 10);
    if (!isLocal) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-22, tagY, 44, 5);
      ctx.fillStyle = downedSec > 0 ? '#ef4444' : '#4ade80';
      ctx.fillRect(-21, tagY + 1, 42 * Math.max(0, Math.min(1, item.hp / Math.max(1, item.maxHp))), 3);
    }
    ctx.restore();

    const leanRad = downedSec > 0 ? Math.sin(scene.timeSec * 6) * 0.14 : Math.max(-0.14, Math.min(0.14, entity.vx / 2600));
    if (downedSec > 0) ctx.globalAlpha = 0.72;
    else if (entity.invulnTimer > 0 && Math.floor(scene.timeSec * 18) % 2 === 0) ctx.globalAlpha = 0.65;
    ctx.translate(0, 12 + anim.hopY + hoverOff);
    ctx.rotate(anim.tiltRad * 0.45 + leanRad);
    ctx.scale(facingLeft ? -anim.scaleX : anim.scaleX, anim.scaleY);

    const drawAspect = activeImg.width / Math.max(1, activeImg.height);
    const dw = Math.min(targetH * 1.45, targetH * drawAspect);
    const dh = dw / Math.max(0.25, drawAspect);
    ctx.drawImage(activeImg, -dw / 2, -dh, dw, dh);
    ctx.restore();

    if (item.equippedTitleId && downedSec <= 0) {
      this.drawDynamicOverheadTitle(ctx, item.equippedTitleId, hx, hy - targetH - 28 + hoverOff, scene.timeSec);
    }

    if (weaponId) {
      const wImg = this.assets.weapons[weaponId];
      const wDef = WEAPON_CATALOG[weaponId];
      const swingAng = weaponSwing > 0
        ? aimAngle + Math.sin((1 - weaponSwing) * Math.PI * 1.35) * 1.05 - 0.35
        : (slot === 'p1' ? Math.PI : 0);
      const orbitR = weaponSwing > 0 ? 52 + weaponSwing * 18 : 42;
      const wx = entity.x + Math.cos(swingAng) * orbitR;
      const wy = entity.y - 48 + hoverOff + Math.sin(swingAng) * orbitR * 0.45 + (weaponSwing > 0 ? 0 : Math.sin(scene.timeSec * 3.8 + (slot === 'p1' ? 0 : 1.7)) * 6);
      ctx.save();
      ctx.globalAlpha = teammateAlpha;
      scene.vfx.drawGlow(ctx, wDef.rarity === 5 ? 'gold' : 'cyan', wx, wy, weaponSwing > 0 ? 34 : 24, weaponSwing > 0 ? 0.85 : 0.52);
      if (weaponSwing > 0.1) {
        ctx.strokeStyle = wDef.rarity === 5 ? '#fde047' : '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(entity.x, entity.y - 42 + hoverOff, orbitR + 8, aimAngle - 0.7, aimAngle + 0.7);
        ctx.stroke();
      }
      ctx.translate(wx, wy);
      ctx.rotate(weaponSwing > 0 ? aimAngle + 0.4 : Math.sin(scene.timeSec * 2.1) * 0.14);
      const ws = weaponSwing > 0 ? 48 : 38;
      ctx.drawImage(wImg, -ws / 2, -ws / 2, ws, ws);
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projs: ProjectileEntity[], camX: number, camY: number, viewW: number, viewH: number, timeSec: number, leaderId: CharacterId, teammateAlpha: number, alpha: number, localCoopSlot?: CoopSlot): void {
    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      const px = lerpPos(p.prevX, p.x, alpha);
      const py = lerpPos(p.prevY, p.y, alpha);
      if (px < camX - 50 || px > camX + viewW + 50 || py < camY - 50 || py > camY + viewH + 50) continue;
      ctx.save();
      if (localCoopSlot) {
        if (p.coopActor && p.coopActor !== 'enemy' && p.coopActor !== localCoopSlot) {
          ctx.globalAlpha = Math.max(0.2, Math.min(1, teammateAlpha));
        }
      } else if (p.owner !== 'enemy' && p.owner !== 'echo' && p.owner !== leaderId) {
        ctx.globalAlpha = Math.max(0.2, Math.min(1, teammateAlpha));
      }
      ctx.translate(px, py);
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
      } else if (p.kind === 'havoc_slash' || p.kind === 'echo_sword' || p.kind === 'zani_blaze_wave' || p.kind === 'star_wave') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.kind === 'zani_blaze_wave' ? 11 : 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.4, -0.95, 0.95);
        ctx.stroke();
        if (p.kind === 'zani_blaze_wave' || p.kind === 'star_wave') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else if (p.kind === 'star_butterfly') {
        const flap = Math.sin(timeSec * 24 + p.id) * 0.35;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-6, -2, 10, 6, -0.4 + flap, 0, Math.PI * 2);
        ctx.ellipse(6, -2, 10, 6, 0.4 - flap, 0, Math.PI * 2);
        ctx.fill();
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

  private drawProjectilesBloom(ctx: CanvasRenderingContext2D, projs: ProjectileEntity[], camX: number, camY: number, viewW: number, viewH: number, alpha: number): void {
    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      const px = lerpPos(p.prevX, p.x, alpha);
      const py = lerpPos(p.prevY, p.y, alpha);
      if (px < camX - 50 || px > camX + viewW + 50 || py < camY - 50 || py > camY + viewH + 50) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot);
      if (p.kind === 'havoc_slash' || p.kind === 'echo_sword' || p.kind === 'zani_blaze_wave' || p.kind === 'star_wave') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.kind === 'zani_blaze_wave' ? 18 : 14;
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

  /** Local MP3 Dynamic Beat Pulse Ring under hero feet (zero blur!) */
  private drawLocalMusicBeatRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    beat: { pulse: number; bassEnergy: number; inWindow: boolean },
    timeSec: number
  ): void {
    const r = 46 + beat.pulse * 24 + beat.bassEnergy * 12;
    ctx.save();
    ctx.translate(x, y + 6);
    ctx.scale(1, 0.56);
    ctx.strokeStyle = beat.inWindow ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 3 + beat.pulse * 4;
    ctx.globalAlpha = 0.45 + beat.pulse * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Inner audio equalizer ticks (12 radial bars synced to bass energy)
    const ticks = 12;
    for (let i = 0; i < ticks; i++) {
      const a = timeSec * 1.4 + (i * Math.PI * 2) / ticks;
      const bar = 6 + (beat.pulse * 14 + Math.abs(Math.sin(timeSec * 9 + i)) * 8 * (0.4 + beat.bassEnergy));
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.lineTo(Math.cos(a) * (r + bar), Math.sin(a) * (r + bar));
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Hologram Strategy Ghost Replay translucent golden speedrun silhouette */
  private drawHologramGhost(
    ctx: CanvasRenderingContext2D,
    ghost: { x: number; y: number; char: CharacterId; pose: HeroActionPose; facingLeft: boolean; label: string },
    timeSec: number,
    actionSprites: ActionSpriteManager
  ): void {
    const defaultSkin: SkinId =
      ghost.char === 'phoebe'
        ? 'phoebe_default'
        : ghost.char === 'phrolova'
          ? 'phrolova_default'
          : ghost.char === 'zani'
            ? 'zani_default'
            : 'shorekeeper_default';
    const img = actionSprites.getHeroFrame(defaultSkin, ghost.pose) ?? this.assets.skins[defaultSkin];
    const h = 114;
    const w = h * (img.width / Math.max(1, img.height));
    ctx.save();
    ctx.translate(ghost.x, ghost.y);

    // Golden translucent aura beneath ghost feet
    const pulse = 0.85 + Math.sin(timeSec * 8) * 0.15;
    const g = ctx.createRadialGradient(0, -34, 8, 0, -34, 62 * pulse);
    g.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    g.addColorStop(0.6, 'rgba(250, 204, 21, 0.2)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -34, 62 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Dashed golden speedrun ring
    ctx.save();
    ctx.scale(1, 0.45);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 14, 34, timeSec * 2, timeSec * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Translucent golden ghost sprite
    ctx.save();
    ctx.globalAlpha = 0.56;
    if (ghost.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h + 12, w, h);
    ctx.restore();

    // Floating Ghost label badge
    ctx.fillStyle = 'rgba(24, 16, 8, 0.82)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-48, -h - 14, 96, 19, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👻 幽灵残影', 0, -h - 4.5);
    ctx.restore();
  }

  /** 2P PvPvE BBQ Grease Smoke Perimeter Overlay (zero ctx.filter blur, center stays 100% clear!) */
  private drawBbqSmokePerimeter(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    smokeSec: number,
    timeSec: number
  ): void {
    const alpha = Math.min(0.86, smokeSec * 0.65);
    ctx.save();
    // 10 billowing translucent BBQ oil smoke puffs arranged ONLY around screen edges!
    const puffs = [
      { rx: 0.08, ry: 0.14, r: 195 },
      { rx: 0.28, ry: 0.08, r: 175 },
      { rx: 0.72, ry: 0.09, r: 185 },
      { rx: 0.92, ry: 0.16, r: 200 },
      { rx: 0.06, ry: 0.52, r: 185 },
      { rx: 0.94, ry: 0.54, r: 185 },
      { rx: 0.1, ry: 0.88, r: 210 },
      { rx: 0.34, ry: 0.93, r: 185 },
      { rx: 0.68, ry: 0.92, r: 190 },
      { rx: 0.91, ry: 0.86, r: 205 },
    ];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const cx = p.rx * viewW + Math.sin(timeSec * 2.2 + i * 1.4) * 22;
      const cy = p.ry * viewH + Math.cos(timeSec * 1.8 + i) * 16;
      const grad = ctx.createRadialGradient(cx, cy, p.r * 0.12, cx, cy, p.r);
      grad.addColorStop(0, `rgba(74, 52, 38, ${(alpha * 0.82).toFixed(2)})`);
      grad.addColorStop(0.55, `rgba(120, 84, 56, ${(alpha * 0.48).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(120, 84, 56, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Screen-edge directional indicators + circular avatars + mini HP bars for up to 2 offscreen teammates (2P & 3P)! */
  private drawCoopTeammatePointer(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    if (!scene.coopView) return;
    const me = scene.coopView.players.find((p) => p.slot === scene.coopView!.localSlot) ?? scene.coopView.p1;
    const mates = scene.coopView.players.filter((p) => p.slot !== me.slot);

    for (let mIdx = 0; mIdx < mates.length; mIdx++) {
      const mate = mates[mIdx];
      const sx = mate.entity.x - scene.camX;
      const sy = mate.entity.y - scene.camY;
      if (sx > 36 && sx < scene.viewW - 36 && sy > 48 && sy < scene.viewH - 48) continue;

      const ang = Math.atan2(sy - scene.viewH * 0.5, sx - scene.viewW * 0.5);
      const padX = 56;
      const padY = 66;
      const ix = Math.max(padX, Math.min(scene.viewW - padX, scene.viewW * 0.5 + Math.cos(ang) * (scene.viewW * 0.45)));
      const iy = Math.max(padY, Math.min(scene.viewH - padY, scene.viewH * 0.5 + Math.sin(ang) * (scene.viewH * 0.4) + (mIdx === 1 ? 18 : 0)));
      const distMeters = Math.max(1, Math.round(Math.hypot(mate.entity.x - me.entity.x, mate.entity.y - me.entity.y) / 48));
      const mateDowned = (mate.downedSec ?? 0) > 0;
      const accent = mateDowned ? '#ef4444' : mate.slot === 'p1' ? '#38bdf8' : mate.slot === 'p2' ? '#ff2a55' : '#22c55e';

      ctx.save();
      ctx.translate(ix, iy);
      if (mateDowned) {
        const pulse = 1 + Math.sin(scene.timeSec * 14) * 0.1;
        ctx.scale(pulse, pulse);
      }

      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(31, 0);
      ctx.lineTo(18, -9);
      ctx.lineTo(18, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = mateDowned ? '#fee2e2' : '#fffcf4';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.clip();
      const emImg = this.assets.emotes[mate.char][mateDowned ? 5 : 0];
      ctx.drawImage(emImg, -18, -18, 36, 36);
      ctx.restore();

      ctx.fillStyle = mateDowned ? '#dc2626' : mate.slot === 'p1' ? '#0284c7' : mate.slot === 'p2' ? '#be123c' : '#15803d';
      ctx.strokeStyle = mateDowned ? '#fde047' : '#ffffff';
      ctx.lineWidth = 1.5;
      const wTag = mateDowned ? 70 : 48;
      ctx.beginPath();
      ctx.roundRect(-wTag / 2, -28, wTag, 15, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 9px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mateDowned ? `⚠ 救援 ${Math.ceil(mate.downedSec!)}s` : `${mate.slot.toUpperCase()} · ${distMeters}m`, 0, -20.5);

      const hpPct = Math.max(0, Math.min(1, mate.hp / Math.max(1, mate.maxHp)));
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.beginPath();
      ctx.roundRect(-21, 22, 42, 6, 3);
      ctx.fill();
      ctx.fillStyle = hpPct > 0.35 ? '#4ade80' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-20, 23, Math.max(2, 40 * hpPct), 4, 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Lightweight zero-blur 5-Piece Sonata Set Aura Ring around the hero's feet & orbit.
   * Synchronized in both Solo and 2P Co-op!
   */
  private drawSonataFivePieceAura(
    ctx: CanvasRenderingContext2D,
    sonata: SonataId,
    timeSec: number,
    hoverOff: number
  ): void {
    const def = SONATA_CATALOG[sonata];
    if (!def) return;
    ctx.save();
    // 1. Ground rotating orbital rune ring
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.6;
    ctx.setLineDash(sonata === 'freezing_frost' ? [6, 4] : sonata === 'moonlit_clouds' ? [14, 7] : [10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 12, 52, 22, 0, timeSec * 1.8, timeSec * 1.8 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Orbiting elemental motes (4 nodes around waist/feet — zero shadowBlur!)
    const count = sonata === 'freezing_frost' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const a = timeSec * (sonata === 'moonlit_clouds' ? 2.1 : 2.8) + (i / count) * Math.PI * 2;
      const ox = Math.cos(a) * 48;
      const oy = -14 + hoverOff + Math.sin(a) * 18;
      ctx.fillStyle = def.particleColors[i % 3];
      ctx.beginPath();
      if (sonata === 'celestial_light' || sonata === 'freezing_frost') {
        // Crisp 4-point star / ice diamond
        const sz = sonata === 'freezing_frost' ? 5.5 : 6;
        ctx.moveTo(ox, oy - sz);
        ctx.lineTo(ox + sz * 0.65, oy);
        ctx.lineTo(ox, oy + sz);
        ctx.lineTo(ox - sz * 0.65, oy);
        ctx.closePath();
      } else {
        ctx.arc(ox, oy, sonata === 'sun_sinking_eclipse' ? 4.8 : 4.2, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Animated Gradient Colorful Title Pill displayed above the hero's head (zero blur!).
   */
  private drawDynamicOverheadTitle(
    ctx: CanvasRenderingContext2D,
    titleId: string,
    x: number,
    y: number,
    timeSec: number
  ): void {
    const def = DYNAMIC_TITLE_MAP[titleId];
    if (!def) return;
    ctx.save();
    ctx.font = '900 11px "PingFang SC", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = Math.max(88, ctx.measureText(def.name).width + 20);
    const pillH = 20;

    // Dark ink pill with theme glow outline
    ctx.fillStyle = 'rgba(24, 14, 34, 0.86)';
    ctx.strokeStyle = def.glowColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - pillH / 2, tw, pillH, 10);
    ctx.fill();
    ctx.stroke();

    // Animated shifting linear gradient text!
    const shift = Math.sin(timeSec * 2.8) * (tw * 0.35);
    const grad = ctx.createLinearGradient(x - tw * 0.55 + shift, y, x + tw * 0.55 + shift, y);
    grad.addColorStop(0, def.gradient[0]);
    grad.addColorStop(0.5, def.gradient[1]);
    grad.addColorStop(1, def.gradient[2]);
    ctx.fillStyle = grad;
    ctx.fillText(def.name, x, y + 0.5);
    ctx.restore();
  }
}
