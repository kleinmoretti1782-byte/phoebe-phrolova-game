import { loadGameAssets, type LoadedAssets } from '../engine/AssetLoader';
import { AudioBeatEngine } from '../engine/AudioBeatEngine';
import { GameLoop } from '../engine/GameLoop';
import { InputManager } from '../engine/InputManager';
import { ParticleSystem } from '../engine/ParticleSystem';
import { SeededRNG, getDailySeed } from '../engine/SeededRNG';
import { SpatialHash } from '../engine/SpatialHash';
import { SpriteAnimator, type SpriteAnimState } from '../engine/SpriteAnimator';
import { BANTER_LINES, BanterSystem, EMOTE_CATALOG } from './BanterSystem';
import { detectLassoClosure, pointInPolygon, resolveCircleRect, segmentIntersectsRect } from './CombatSystem';
import { DirectorSystem } from './DirectorSystem';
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
import { applyRunToMeta, loadMetaSave, loadSettings, saveMetaSave, saveSettings } from './MetaStorage';
import { Renderer } from './Renderer';
import { StyleSystem } from './StyleSystem';
import { TetherPhysics } from './TetherPhysics';
import {
  ALL_RELIC_IDS,
  ALL_WEAPON_IDS,
  BOSS_DEFS,
  EVOLUTIONS,
  RELICS,
  WEAPONS,
} from './UpgradePool';
import {
  AUTO_WEAPON_DMG_FACTOR,
  BIOME_DEFS,
  DIFFICULTY_DEFS,
  PARRY_RADIUS,
  RUN_DURATION_SEC,
  TETHER_YANK_DIST,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BeatJudgment,
  type BiomeBanner,
  type BiomeStage,
  type BossBanner,
  type BossKind,
  type DifficultyId,
  type EmoteIndex,
  type EvolutionId,
  type EvolutionToast,
  type GameMode,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type MetaSave,
  type RadarDot,
  type RelicId,
  type RunSummary,
  type UpgradeChoice,
  type WeaponId,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function distToSegmentSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: LoadedAssets | null = null;
  private renderer: Renderer | null = null;
  private readonly input = new InputManager();
  public readonly audio = new AudioBeatEngine();
  private readonly particles = new ParticleSystem(WORLD_W, WORLD_H);
  private readonly enemyHash = new SpatialHash<EnemyEntity>(96);
  private readonly queryBuf: EnemyEntity[] = [];
  private readonly director = new DirectorSystem();
  private readonly tether = new TetherPhysics();
  private readonly banter = new BanterSystem();
  private readonly style = new StyleSystem();
  private readonly phoebeAnim = new SpriteAnimator(true);
  private readonly phrolovaAnim = new SpriteAnimator(false);
  private lastPhoebeAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private lastPhrolovaAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private loop: GameLoop | null = null;
  private disposed = false;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  public phase: GamePhase = 'menu';
  public mode: GameMode = 'standard';
  public difficulty: DifficultyId = 'inferno';
  public biomeStage: BiomeStage = 1;
  public isEndless = false;
  public settings: GameSettings = loadSettings();
  public metaSave: MetaSave = loadMetaSave();
  private rng = new SeededRNG(getDailySeed());
  private currentSeed = getDailySeed();
  private isDailyChallenge = false;

  // World entities
  private props: PicnicProp[] = [];
  private obstacles: ArenaObstacle[] = [];
  private picnicPads: PicnicPad[] = [];
  private grillVents: GrillVent[] = [];
  private spotlights: Spotlight[] = [];
  private captureEvent: CaptureEventEntity | null = null;
  private lassoTrail: LassoTrailPoint[] = [];
  private lassoFlashes: LassoFlash[] = [];
  private lassoCooldown = 0;

  private phoebe: CharacterEntity = this.makeHero(WORLD_W / 2 - 72, WORLD_H / 2);
  private phrolova: CharacterEntity = this.makeHero(WORLD_W / 2 + 88, WORLD_H / 2 + 12);
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private projectiles: ProjectileEntity[] = [];
  private orbitSkewers: OrbitSkewer[] = [];
  private groundZones: GroundZone[] = [];
  private pickups: PickupEntity[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private lasers: LaserBeam[] = [];
  private overheadBubbles: OverheadEmoteBubble[] = [];

  // Progression & stats
  private timeSec = 0;
  private hp = 120;
  private maxHp = 120;
  private xp = 0;
  private xpNext = 52;
  private level = 1;
  private kills = 0;
  private runTickets = 0;
  private hyper = 0;
  private conductor = 0;
  private overdriveActive = false;
  private overdriveRemaining = 0;
  private overdriveDuration = 12;
  private shieldCd = 0;
  private reviveAvailable = false;
  private reviveUsed = false;
  private arenaRingRadius = 1480;
  private arenaRingActive = false;
  private arenaRingTickCd = 0;

  private weapons = new Map<WeaponId, number>();
  private relics = new Map<RelicId, number>();
  private evolutions = new Set<EvolutionId>();
  private defeatedBosses: BossKind[] = [];

  // Combat counters
  private combo = 0;
  private maxCombo = 0;
  private perfectCount = 0;
  private goodCount = 0;
  private missCount = 0;
  private lassoCount = 0;
  private slingshotHits = 0;
  private parryCount = 0;
  private executeCount = 0;
  private perfectDodges = 0;
  private captureClears = 0;
  private yankCount = 0;
  private charredCount = 0;
  private overdriveCount = 0;
  private damageTaken = 0;
  private phoebeDamage = 0;
  private phrolovaDamage = 0;
  private tetherDamage = 0;
  private lastJudgment: { kind: BeatJudgment; id: number; text: string; ttl: number } | null = null;
  private judgeId = 1;
  private xpCombo = 0;
  private xpComboReset = 0;
  private slingshotChargeRatio = 0;
  private inSpotlight = false;
  private onPicnicPad = false;

  // Timers & Juice
  private camX = WORLD_W / 2 - 640;
  private camY = WORLD_H / 2 - 360;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private batonCd = 0;
  private skewerThrowCd = 2.0;
  private basketCd = 4.2;
  private starlightCd = 1.5;
  private lilySeedCd = 1.7;
  private noteCd = 1.5;
  private ticketBladeCd = 1.9;
  private vipFieldId = -1;
  private lastBossBanner: BossBanner | null = null;
  private lastBiomeBanner: BiomeBanner | null = null;
  private lastEvolutionToast: EvolutionToast | null = null;
  private upgradeChoices: UpgradeChoice[] = [];
  private lockedChoiceIds = new Set<string>();
  private rerollCount = 0;
  private summary: RunSummary | null = null;
  private nextEntityId = 100000;
  private hudEmitTimer = 0;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onAssetsReady?: (assets: LoadedAssets) => void;

  private readonly onResize = (): void => {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    this.viewW = Math.max(320, parent.clientWidth);
    this.viewH = Math.max(240, parent.clientHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onAssetsReady?: (assets: LoadedAssets) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    this.onAssetsReady = onAssetsReady;

    this.audio.setSettings(this.settings);
    this.rebuildArena();
    this.onResize();
    window.addEventListener('resize', this.onResize);
    this.input.attach(this.canvas);
  }

  private rebuildArena(): void {
    const layout = this.director.generateArenaLayout(this.rng);
    this.props = layout.props;
    this.obstacles = layout.obstacles;
    this.picnicPads = layout.picnicPads;
    this.grillVents = layout.grillVents;
    this.spotlights = layout.spotlights;
  }

  async init(): Promise<void> {
    const assets = await loadGameAssets();
    if (this.disposed) return;
    this.assets = assets;
    this.renderer = new Renderer(assets);
    this.onAssetsReady?.(assets);

    this.loop = new GameLoop(
      (dt) => this.fixedUpdate(dt),
      (_alpha, frameDt) => this.render(frameDt)
    );
    this.loop.start();
    this.emitHud();
  }

  dispose(): void {
    this.disposed = true;
    this.loop?.stop();
    this.audio.dispose();
    this.input.detach();
    window.removeEventListener('resize', this.onResize);
  }

  getLoadedAssets(): LoadedAssets | null {
    return this.assets;
  }

  getInput(): InputManager {
    return this.input;
  }

  updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    saveSettings(this.settings);
    this.audio.setSettings(this.settings);
    this.emitHud();
  }

  setMetaSave(next: MetaSave): void {
    this.metaSave = next;
    saveMetaSave(next);
    this.emitHud();
  }

  setBiomeStage(stage: BiomeStage, announce = true): void {
    this.biomeStage = stage;
    if (announce) {
      const def = BIOME_DEFS[stage];
      this.lastBiomeBanner = {
        stage,
        name: def.name,
        subtitle: def.subtitle,
        ttl: 3.6,
        maxTtl: 3.6,
      };
      this.audio.playBiomeShift(stage);
      if (stage === 2) this.banter.triggerPair(1, 0, BANTER_LINES.biome2[0], 3.8, 1.4);
      if (stage === 3) this.banter.triggerPair(1, 2, BANTER_LINES.biome3[0], 3.8, 1.4);
      this.emitHud();
    }
  }

  private makeHero(x: number, y: number): CharacterEntity {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 22,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirY: 0,
      slingshotTimer: 0,
      slingshotPower: 0,
      slingshotHitIds: new Set(),
      invulnTimer: 0,
      hitFlash: 0,
      speedBoostTimer: 0,
      charredDizzyTimer: 0,
      afterimages: [],
    };
  }

  startRun(seed: string, mode: GameMode, isDaily = false, difficulty: DifficultyId = 'inferno', initialStage: BiomeStage = 1): void {
    this.audio.unlock();
    this.currentSeed = seed.trim().toUpperCase() || getDailySeed();
    this.mode = mode;
    this.difficulty = difficulty;
    this.biomeStage = initialStage;
    this.isEndless = mode === 'endless';
    this.isDailyChallenge = isDaily;
    this.rng = new SeededRNG(this.currentSeed);
    this.director.reset();
    this.tether.reset();
    this.banter.reset();
    this.style.reset();
    this.particles.clear();

    this.rebuildArena();
    this.captureEvent = null;
    this.lassoTrail = [];
    this.lassoFlashes = [];
    this.lassoCooldown = 0;

    this.phoebe = this.makeHero(WORLD_W / 2 - 72, WORLD_H / 2);
    this.phrolova = this.makeHero(WORLD_W / 2 + 88, WORLD_H / 2 + 12);
    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.orbitSkewers = [];
    this.groundZones = [];
    this.pickups = [];
    this.shockwaves = [];
    this.lasers = [];
    this.overheadBubbles = [];

    const up = this.metaSave.upgrades;
    this.maxHp = 120 + up.maxHp * 15;
    this.hp = this.maxHp;
    this.xp = 0;
    this.xpNext = 48;
    this.level = 1;
    this.kills = 0;
    this.runTickets = 0;
    this.hyper = 0;
    this.conductor = 0;
    this.overdriveActive = false;
    this.overdriveRemaining = 0;
    this.overdriveDuration = 12;
    this.shieldCd = 0;
    this.reviveAvailable = false;
    this.reviveUsed = false;
    this.arenaRingRadius = 1480;
    this.arenaRingActive = false;
    this.arenaRingTickCd = 0;

    this.weapons.clear();
    this.relics.clear();
    this.evolutions.clear();
    this.defeatedBosses = [];
    this.weapons.set('roast_skewer', 1);
    this.weapons.set('spider_lily', 1);
    this.rebuildOrbitSkewers();

    this.timeSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.lassoCount = 0;
    this.slingshotHits = 0;
    this.parryCount = 0;
    this.executeCount = 0;
    this.perfectDodges = 0;
    this.captureClears = 0;
    this.yankCount = 0;
    this.charredCount = 0;
    this.overdriveCount = 0;
    this.damageTaken = 0;
    this.phoebeDamage = 0;
    this.phrolovaDamage = 0;
    this.tetherDamage = 0;
    this.lastJudgment = null;
    this.lastBossBanner = null;
    this.lastBiomeBanner = initialStage > 1 ? { stage: initialStage, ...BIOME_DEFS[initialStage], ttl: 3.2, maxTtl: 3.2 } : null;
    this.lastEvolutionToast = null;
    this.upgradeChoices = [];
    this.lockedChoiceIds.clear();
    this.rerollCount = 0;
    this.summary = null;
    this.vipFieldId = -1;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.batonCd = 0;
    this.skewerThrowCd = 2.0;
    this.basketCd = 4.2;
    this.starlightCd = 1.4;
    this.lilySeedCd = 1.4;
    this.noteCd = 1.5;
    this.ticketBladeCd = 1.9;
    this.slingshotChargeRatio = 0;
    this.inSpotlight = false;
    this.onPicnicPad = false;

    this.camX = this.phoebe.x - this.viewW / 2;
    this.camY = this.phoebe.y - this.viewH / 2;
    this.phase = 'playing';
    this.input.clearPending();
    this.audio.setIntensity(initialStage >= 3 ? 'boss' : 'calm');
    this.audio.start();

    this.banter.triggerPair(0, 0, {
      phoebe: '绕圈绞杀！右键蓄力弹弓出发！',
      phrolova: '紫红弹幕进圈按空格弹反，低血斩杀！',
    }, 3.8, 1.2);

    // Welcoming tactical starter squad: 2 shield guards + 3 parryable choir ghosts so players immediately test v2.0!
    this.enemies.push(
      this.director.createEnemy('queue_shield', this.phoebe.x + 290, this.phoebe.y - 40, 0, difficulty, false, this.rng),
      this.director.createEnemy('queue_shield', this.phoebe.x + 290, this.phoebe.y + 45, 0, difficulty, false, this.rng),
      this.director.createEnemy('choir_ghost', this.phoebe.x - 290, this.phoebe.y - 80, 0, difficulty, false, this.rng),
      this.director.createEnemy('choir_ghost', this.phoebe.x - 310, this.phoebe.y + 10, 0, difficulty, false, this.rng),
      this.director.createEnemy('choir_ghost', this.phoebe.x - 290, this.phoebe.y + 95, 0, difficulty, false, this.rng),
      this.director.createEnemy('offkey_sniper', this.phoebe.x + 390, this.phoebe.y, 0, difficulty, false, this.rng)
    );
    this.emitHud();
  }

  continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.isEndless = true;
    this.arenaRingActive = false;
    this.phase = 'playing';
    this.summary = null;
    this.audio.resume();
    this.emitHud();
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.pause();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.audio.resume();
      this.input.clearPending();
      this.emitHud();
    }
  }

  returnToMenu(): void {
    this.phase = 'menu';
    this.audio.stop();
    this.enemies = [];
    this.boss = null;
    this.captureEvent = null;
    this.projectiles = [];
    this.groundZones = [];
    this.pickups = [];
    this.shockwaves = [];
    this.lasers = [];
    this.lassoTrail = [];
    this.lassoFlashes = [];
    this.biomeStage = 1;
    this.phoebe = this.makeHero(WORLD_W / 2 - 72, WORLD_H / 2);
    this.phrolova = this.makeHero(WORLD_W / 2 + 88, WORLD_H / 2 + 12);
    this.camX = WORLD_W / 2 - this.viewW / 2;
    this.camY = WORLD_H / 2 - this.viewH / 2;
    this.emitHud();
  }

  private getRelicLv(id: RelicId): number {
    return this.relics.get(id) ?? 0;
  }

  private getWeaponLv(id: WeaponId): number {
    return this.weapons.get(id) ?? 0;
  }

  private getStyleDmgMult(): number {
    const baton = this.getRelicLv('baton_rosin');
    const isHigh = this.style.rank === 'S' || this.style.rank === 'SSS';
    const spotMult = this.inSpotlight ? 1.6 : 1.0;
    return (isHigh && baton > 0 ? 1 + 0.55 * baton : 1) * spotMult;
  }

  private getCritChance(): number {
    const styleTier = this.style.getTier();
    return clamp(0.12 + styleTier.critBonus + (this.conductor / 100) * 0.2 + (this.inSpotlight ? 0.22 : 0), 0, 0.92);
  }

  private getCritMult(): number {
    return 1.65 + this.metaSave.upgrades.critPower * 0.12;
  }

  private getCooldownMult(): number {
    const stand = Math.pow(0.88, this.getRelicLv('sheet_music_stand'));
    const vip = this.evolutions.has('vip_picnic_seat') ? 0.58 : 1;
    const pad = this.onPicnicPad ? 0.78 : 1;
    return stand * vip * pad;
  }

  private getRerollCost(): number {
    return 10 + this.rerollCount * 8;
  }

  private getMaxYankDist(): number {
    return Math.max(220, TETHER_YANK_DIST - this.getRelicLv('stray_sparkle') * 28);
  }

  private fixedUpdate(dt: number): void {
    if (this.phase === 'menu') {
      this.timeSec += dt;
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX = WORLD_W / 2 - this.viewW / 2 + Math.sin(this.timeSec * 0.24) * 36;
      this.camY = WORLD_H / 2 - this.viewH / 2 + Math.cos(this.timeSec * 0.2) * 20;
      return;
    }

    const input = this.input.consume(dt);
    if (input.pausePressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
      return;
    }
    if (this.phase !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeMag *= 0.9;
      return;
    }

    this.timeSec += dt;
    this.shakeMag *= Math.pow(0.84, dt * 60);
    if (this.lassoCooldown > 0) this.lassoCooldown -= dt;
    if (this.xpComboReset > 0) {
      this.xpComboReset -= dt;
      if (this.xpComboReset <= 0) this.xpCombo = 0;
    }
    if (this.lastJudgment && (this.lastJudgment.ttl -= dt) <= 0) this.lastJudgment = null;
    if (this.lastBossBanner && (this.lastBossBanner.ttl -= dt) <= 0) this.lastBossBanner = null;
    if (this.lastBiomeBanner && (this.lastBiomeBanner.ttl -= dt) <= 0) this.lastBiomeBanner = null;
    if (this.lastEvolutionToast && (this.lastEvolutionToast.ttl -= dt) <= 0) this.lastEvolutionToast = null;

    if (input.emotePressed !== null) this.triggerEmoteHotkey(input.emotePressed);

    this.audio.setIntensity(this.overdriveActive ? 'overdrive' : this.boss || this.biomeStage === 3 ? 'boss' : 'calm');
    const beatPulse = this.audio.consumeBeatPulse();
    if (beatPulse.fired) this.onMusicalBeat(beatPulse.beatInBar);

    if (input.overdrivePressed && !this.overdriveActive && this.hyper >= 100 && this.conductor >= 100) {
      this.activateOverdrive();
    }
    if (this.overdriveActive) {
      this.overdriveRemaining -= dt;
      if (this.overdriveRemaining <= 0) {
        this.overdriveActive = false;
        this.hyper = 0;
        this.conductor = 0;
      }
    }

    if (this.getRelicLv('giant_sunhat') > 0 && this.shieldCd > 0) {
      this.shieldCd = Math.max(0, this.shieldCd - dt);
    }

    this.style.update(dt);

    // Check Picnic Boost Pad & Stage 3 Spotlight buffs
    this.onPicnicPad = this.picnicPads.some(
      (p) => Math.abs(this.phoebe.x - p.x) < p.w * 0.5 && Math.abs(this.phoebe.y - p.y) < p.h * 0.5
    );
    this.inSpotlight =
      this.biomeStage === 3 &&
      this.spotlights.some((sp) => Math.hypot(this.phoebe.x - sp.x, this.phoebe.y - sp.y) <= sp.radius * 0.9);

    // Update Phoebe movement, Slingshot Launch, Obstacle Collision & Lasso Trail
    this.slingshotChargeRatio = input.slingshotChargeRatio;
    this.updatePhoebe(dt, input.moveX, input.moveY, input.dashPressed, input.slingshotReleased, input.slingshotReleaseRatio);

    // Update camera
    const mouseWorldX = input.mouseScreenX + this.camX;
    const mouseWorldY = input.mouseScreenY + this.camY;
    const targetCamX = clamp(this.phoebe.x - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW));
    const targetCamY = clamp(this.phoebe.y - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6.5);

    // Update Tether Physics (anchors Phrolova during Right-Click Slingshot charge!)
    const tetherRes = this.tether.update(
      dt,
      this.phoebe,
      this.phrolova,
      mouseWorldX,
      mouseWorldY,
      this.overdriveActive,
      input.mouseDownRight,
      input.slingshotChargeRatio,
      this.getMaxYankDist()
    );
    this.phoebe.x = clamp(this.phoebe.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    this.phoebe.y = clamp(this.phoebe.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
    this.phrolova.x = clamp(this.phrolova.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    this.phrolova.y = clamp(this.phrolova.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
    this.resolveHeroObstacles(this.phoebe);
    this.resolveHeroObstacles(this.phrolova);

    if (tetherRes.yanked) {
      this.handleTetherYank(tetherRes.yankStartX, tetherRes.yankStartY, tetherRes.yankEndX, tetherRes.yankEndY);
    }

    // Animations
    const beatPhase = this.audio.getBeatPhase();
    this.lastPhoebeAnim = this.phoebeAnim.update(dt, this.phoebe.vx, this.phoebe.vy, beatPhase, this.phoebe.dashTimer > 0 || this.phoebe.slingshotTimer > 0);
    this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, this.phrolova.vx, this.phrolova.vy, beatPhase, false);

    // Rebuild enemy spatial hash
    this.enemyHash.clear();
    for (let i = 0; i < this.enemies.length; i++) this.enemyHash.insert(this.enemies[i]);

    // Update Lasso Ribbon & detect Lasso Closure ("画圈绞杀")
    this.updateLasso(dt);

    // Space: Beat Parry / Execute Downbeat
    if (input.beatPressed) this.handleBeatParryOrExecute();

    // Passive tether resonance damage & auto weapons (-35% dmg multiplier!)
    this.updateTetherDamage(dt);
    this.updateWeapons(dt, mouseWorldX, mouseWorldY, input.mouseDownLeft);

    // Update Stage 2 Grill Vents, Stage 3 Spotlights, Final Boss Shrinking Ring, Barrels, Capture Events
    this.updateArenaInteractives(dt);

    // Tactical Formation Director
    const spawnEvt = this.director.update(
      dt,
      this.timeSec,
      this.biomeStage,
      this.difficulty,
      this.enemies.length,
      this.boss !== null,
      this.captureEvent !== null,
      this.isEndless,
      this.phoebe.x,
      this.phoebe.y,
      this.hyper / 100,
      this.getRelicLv('vintage_ticket') * 0.25,
      this.rng
    );
    if (spawnEvt.enemies.length > 0) this.enemies.push(...spawnEvt.enemies);
    if (spawnEvt.captureEvent) {
      this.captureEvent = spawnEvt.captureEvent;
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 84, '限时抢点出现! 看雷达黄星!', {
        color: '#fde047',
        size: 20,
      });
    }
    if (spawnEvt.boss) {
      this.boss = spawnEvt.boss;
      const def = BOSS_DEFS[spawnEvt.boss.kind];
      this.lastBossBanner = {
        bossKind: def.kind,
        name: def.name,
        subtitle: def.subtitle,
        phoebeLine: def.phoebeIntro,
        phrolovaLine: def.phrolovaIntro,
        ttl: 4.5,
        maxTtl: 4.5,
      };
      this.banter.triggerPair(2, 2, { phoebe: def.phoebeIntro, phrolova: def.phrolovaIntro }, 4.2, 1.5);
      this.shakeMag = Math.max(this.shakeMag, 8);
      if (spawnEvt.boss.kind === 'finale_maestro') {
        this.arenaRingActive = true;
        this.arenaRingRadius = 1120;
      }
    }

    this.updateGroundZones(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);
    this.banter.update(dt, this.timeSec, this.hp / this.maxHp, this.overdriveActive);
    this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  public triggerEmoteHotkey(idx: EmoteIndex): void {
    this.overheadBubbles = [];
    this.overheadBubbles.push(
      { character: 'phoebe', emote: idx, life: 2.3, maxLife: 2.3 },
      { character: 'phrolova', emote: idx, life: 2.3, maxLife: 2.3 }
    );
    const pMeta = EMOTE_CATALOG.find((e) => e.char === 'phoebe' && e.index === idx);
    const rMeta = EMOTE_CATALOG.find((e) => e.char === 'phrolova' && e.index === idx);
    this.banter.triggerPair(idx, idx, { phoebe: pMeta?.quote ?? '', phrolova: rMeta?.quote ?? '' }, 2.4, 1.0);
    this.audio.playEmote('phoebe', idx);
    this.emitHud();
  }

  private resolveHeroObstacles(hero: CharacterEntity): void {
    for (const ob of this.obstacles) {
      if (ob.broken || ob.minStage > this.biomeStage) continue;
      if (ob.kind === 'fence' || ob.kind === 'crate') {
        const res = resolveCircleRect(hero.x, hero.y, hero.radius, ob.x, ob.y, ob.w, ob.h);
        if (res.hit) {
          hero.x += res.pushX;
          hero.y += res.pushY;
          if (hero.slingshotTimer > 0 && ob.kind === 'crate') {
            this.damageObstacle(ob, 999);
          }
        }
      } else {
        const dx = hero.x - ob.x;
        const dy = hero.y - ob.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const minD = hero.radius + ob.radius;
        if (d < minD) {
          if (ob.kind === 'barrel' && hero.slingshotTimer > 0) {
            this.igniteBarrel(ob, true);
          } else {
            hero.x += (dx / d) * (minD - d);
            hero.y += (dy / d) * (minD - d);
          }
        }
      }
    }
  }

  private damageObstacle(ob: ArenaObstacle, dmg: number): void {
    if (ob.broken || ob.minStage > this.biomeStage || ob.kind === 'fence' || ob.kind === 'boulder') return;
    if (ob.kind === 'barrel') {
      this.igniteBarrel(ob, false);
      return;
    }
    ob.hp -= dmg;
    ob.hitFlash = 0.12;
    if (ob.hp <= 0) {
      ob.broken = true;
      this.particles.burst(ob.x, ob.y, 12, { colors: ['#d99b52', '#fef08a', '#78350f'], shape: 'spark' });
      const dropSkewer = this.rng.chance(0.28 + this.metaSave.upgrades.skewerRate * 0.08);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: dropSkewer ? 'skewer' : 'ticket',
        x: ob.x,
        y: ob.y,
        vx: 0,
        vy: 0,
        value: dropSkewer ? 22 : 10,
        radius: 15,
        bobPhase: 0,
        magnetized: false,
        life: 24,
      });
      // Giant Sunhat relic unleashes thunder ring when smashing crates/shields!
      if (this.getRelicLv('giant_sunhat') > 0) {
        this.triggerShieldBreakWave(ob.x, ob.y);
      }
    }
  }

  private igniteBarrel(ob: ArenaObstacle, instant = false): void {
    if (ob.broken || ob.kind !== 'barrel') return;
    if (instant) {
      ob.fuseTimer = 0.05;
    } else if (ob.fuseTimer <= 0) {
      ob.fuseTimer = 0.5;
      this.particles.spawnDamage(ob.x, ob.y - 36, '引燃!', { color: '#fde047', size: 18 });
    }
  }

  private detonateBarrel(ob: ArenaObstacle): void {
    ob.broken = true;
    const blastR = 180;
    this.audio.playExplosion();
    this.shakeMag = Math.max(this.shakeMag, 12);
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 16, maxRadius: blastR, life: 0.45, maxLife: 0.45, color: '#f97316', lineWidth: 12 });
    this.particles.burst(ob.x, ob.y, 32, { colors: ['#f97316', '#fde047', '#dc2626', '#44403c'], speedMin: 90, speedMax: 360, shape: 'flame' });

    const hits = this.enemyHash.queryCircle(ob.x, ob.y, blastR, this.queryBuf);
    let caught = 0;
    for (const e of hits) {
      this.breakEnemyShield(e);
      this.damageEnemy(e, 165 + this.level * 18, 'duo', true, true);
      e.stunTimer = Math.max(e.stunTimer, 1.4);
      caught++;
    }
    if (this.boss && Math.hypot(this.boss.x - ob.x, this.boss.y - ob.y) <= blastR + this.boss.radius) {
      if (this.boss.shield > 0) this.boss.shield = Math.max(0, this.boss.shield - 260);
      this.damageBoss(this.boss, 240 + this.level * 22, 'duo', true);
      caught++;
    }
    // Chain-ignite nearby barrels!
    for (const other of this.obstacles) {
      if (!other.broken && other.kind === 'barrel' && other.id !== ob.id && Math.hypot(other.x - ob.x, other.y - ob.y) < blastR) {
        this.igniteBarrel(other, false);
      }
    }
    if (caught > 0) this.style.addAction('barrel', 36 + caught * 12);
    // Friendly hazard if standing right on top!
    if (Math.hypot(this.phoebe.x - ob.x, this.phoebe.y - ob.y) < blastR * 0.65 && this.phoebe.slingshotTimer <= 0) {
      this.damagePlayer(18);
    }
  }

  private breakEnemyShield(e: EnemyEntity): void {
    if (e.kind === 'queue_shield' && !e.shieldBroken) {
      e.shieldBroken = true;
      this.particles.spawnDamage(e.x, e.y - 42, '破盾!', { crit: true, color: '#fde047', size: 22 });
      if (this.getRelicLv('giant_sunhat') > 0) this.triggerShieldBreakWave(e.x, e.y);
    }
  }

  private triggerShieldBreakWave(x: number, y: number): void {
    const lv = this.getRelicLv('giant_sunhat');
    this.shockwaves.push({ x, y, radius: 14, maxRadius: 165, life: 0.35, maxLife: 0.35, color: '#38bdf8', lineWidth: 6 });
    const hits = this.enemyHash.queryCircle(x, y, 165, this.queryBuf);
    for (const e of hits) this.damageEnemy(e, 45 * lv, 'phoebe', false, true);
  }

  private updatePhoebe(
    dt: number,
    mx: number,
    my: number,
    dashPressed: boolean,
    slingshotReleased: boolean,
    slingshotReleaseRatio: number
  ): void {
    const p = this.phoebe;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.speedBoostTimer > 0) p.speedBoostTimer -= dt;
    if (p.charredDizzyTimer > 0) p.charredDizzyTimer -= dt;
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].life -= dt * 3.8;
      if (p.afterimages[i].life <= 0) p.afterimages.splice(i, 1);
    }

    const styleTier = this.style.getTier();
    const apronSlow = Math.pow(0.93, this.getRelicLv('bbq_apron'));
    const baseSpeed =
      252 *
      (1 + (this.hyper / 100) * 0.22 + styleTier.speedBonus + this.metaSave.upgrades.moveSpeed * 0.05) *
      apronSlow *
      (this.onPicnicPad ? 1.28 : 1) *
      (p.speedBoostTimer > 0 ? 1.38 : 1);

    // Trigger Right-Click Slingshot Launch!
    if (slingshotReleased && slingshotReleaseRatio >= 0.25) {
      const dx = this.phrolova.x - p.x;
      const dy = this.phrolova.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      p.dashDirX = dx / len;
      p.dashDirY = dy / len;
      p.slingshotPower = slingshotReleaseRatio;
      p.slingshotTimer = 0.24 + slingshotReleaseRatio * 0.16;
      p.slingshotHitIds.clear();
      p.invulnTimer = Math.max(p.invulnTimer, p.slingshotTimer + 0.1);
      this.audio.playSlingshotLaunch(slingshotReleaseRatio);
      this.phoebeAnim.triggerSquash(1.38, 0.72, 0.26);
      this.shakeMag = Math.max(this.shakeMag, 6);
      this.banter.triggerPair(3, 2, BANTER_LINES.slingshot[this.slingshotHits % BANTER_LINES.slingshot.length], 2.2, 0.6);
      this.addHyper(10);
    }

    // Active Slingshot Launch trajectory!
    if (p.slingshotTimer > 0) {
      const prevTimer = p.slingshotTimer;
      p.slingshotTimer -= dt;
      const spd = 760 + p.slingshotPower * 280;
      p.vx = p.dashDirX * spd;
      p.vy = p.dashDirY * spd;
      p.afterimages.push({ x: p.x, y: p.y, life: 0.9, flipX: this.phoebeAnim.flipX, view: this.phoebeAnim.view });

      // Double-mirror sticker relic: leave burning spider lilies along launch path!
      if (this.getRelicLv('stray_sparkle') > 0 && Math.floor(p.slingshotTimer * 25) !== Math.floor(prevTimer * 25)) {
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'burn',
          x: p.x,
          y: p.y,
          radius: 44,
          life: 1.6,
          maxLife: 1.6,
          damage: 24,
          tickCd: 0.2,
          owner: 'duo',
        });
      }

      // Smash & break shields on every enemy hit!
      const hits = this.enemyHash.queryCircle(p.x, p.y, 44, this.queryBuf);
      for (const e of hits) {
        if (p.slingshotHitIds.has(e.id)) continue;
        p.slingshotHitIds.add(e.id);
        this.slingshotHits++;
        this.breakEnemyShield(e);
        const dmg = (90 + p.slingshotPower * 95 + this.level * 14) * this.getStyleDmgMult();
        this.damageEnemy(e, dmg, 'phoebe', true, true);
        e.stunTimer = Math.max(e.stunTimer, 1.3);
        e.vx += p.dashDirX * 360;
        e.vy += p.dashDirY * 360;
        this.style.addAction('slingshot', 34);
        this.particles.burst(e.x, e.y, 10, { colors: ['#fde047', '#fb7185'], shape: 'star' });
        if (e.elite && this.getRelicLv('encore_bell') > 0) {
          this.hyper = 100;
          this.conductor = 100;
        }
      }
      if (this.boss && !p.slingshotHitIds.has(this.boss.id) && Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < this.boss.radius + 42) {
        p.slingshotHitIds.add(this.boss.id);
        this.slingshotHits++;
        if (this.boss.shield > 0) this.boss.shield = Math.max(0, this.boss.shield - 160);
        this.damageBoss(this.boss, (130 + p.slingshotPower * 120) * this.getStyleDmgMult(), 'phoebe', true);
        this.style.addAction('slingshot', 48);
        this.shakeMag = Math.max(this.shakeMag, 9);
      }

      // Slingshot landing shockwave if holding Encore Bell!
      if (p.slingshotTimer <= 0 && this.getRelicLv('encore_bell') > 0) {
        this.shockwaves.push({ x: p.x, y: p.y, radius: 16, maxRadius: 175, life: 0.35, maxLife: 0.35, color: '#facc15', lineWidth: 8 });
        for (const e of this.enemyHash.queryCircle(p.x, p.y, 175, this.queryBuf)) {
          this.damageEnemy(e, 75 + this.level * 10, 'phoebe', false, true);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return;
    }

    // Shift Dash (Flaming Ram if `spicy_cumin` held!)
    if (dashPressed && p.dashCooldown <= 0) {
      p.dashTimer = 0.21;
      p.dashCooldown =
        (1.05 + this.getRelicLv('spicy_cumin') * 0.28) * Math.pow(0.9, this.getRelicLv('sheet_music_stand'));
      p.invulnTimer = Math.max(p.invulnTimer, 0.3);
      if (mx !== 0 || my !== 0) {
        p.dashDirX = mx;
        p.dashDirY = my;
      } else {
        p.dashDirX = this.phoebeAnim.flipX ? -1 : 1;
        p.dashDirY = 0;
      }
      this.phoebeAnim.triggerSquash(1.28, 0.78, 0.22);
      this.addHyper(8);
      this.audio.playDash();
      this.checkNearMissDodge();
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * baseSpeed * 2.5;
      p.vy = p.dashDirY * baseSpeed * 2.5;
      p.afterimages.push({ x: p.x, y: p.y, life: 0.7, flipX: this.phoebeAnim.flipX, view: this.phoebeAnim.view });

      if (this.getRelicLv('spicy_cumin') > 0) {
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'burn',
          x: p.x,
          y: p.y,
          radius: 36,
          life: 2.2,
          maxLife: 2.2,
          damage: 22 * this.getRelicLv('spicy_cumin'),
          tickCd: 0.2,
          owner: 'phoebe',
        });
        for (const e of this.enemyHash.queryCircle(p.x, p.y, 40, this.queryBuf)) {
          this.damageEnemy(e, 32 * this.getRelicLv('spicy_cumin'), 'phoebe', false, true);
        }
      }
    } else {
      const targetVx = mx * baseSpeed;
      const targetVy = my * baseSpeed;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);
      p.vy += (targetVy - p.vy) * Math.min(1, dt * 14);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  private checkNearMissDodge(): void {
    let dodged = false;
    for (const pr of this.projectiles) {
      if ((pr.owner === 'enemy' || pr.owner === 'boss') && !pr.dodgeRewarded) {
        if (Math.hypot(pr.x - this.phoebe.x, pr.y - this.phoebe.y) < 78) {
          pr.dodgeRewarded = true;
          dodged = true;
        }
      }
    }
    if (dodged) {
      this.perfectDodges++;
      this.style.addAction('dodge', 42);
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 78, '极限闪避!', { crit: true, color: '#7dd3fc', size: 22 });
      const thermos = this.getRelicLv('picnic_thermos');
      if (thermos > 0) {
        this.hp = Math.min(this.maxHp, this.hp + 5 * thermos);
        this.addHyper(35);
      }
    }
  }

  private updateLasso(dt: number): void {
    // Expire flashes
    for (let i = this.lassoFlashes.length - 1; i >= 0; i--) {
      this.lassoFlashes[i].life -= dt;
      if (this.lassoFlashes[i].life <= 0) this.lassoFlashes.splice(i, 1);
    }

    // Record Phoebe path over last 2.5 seconds
    const last = this.lassoTrail[this.lassoTrail.length - 1];
    if (!last || Math.hypot(this.phoebe.x - last.x, this.phoebe.y - last.y) >= 22) {
      this.lassoTrail.push({ x: this.phoebe.x, y: this.phoebe.y - 10, t: this.timeSec });
    }
    while (this.lassoTrail.length > 0 && this.timeSec - this.lassoTrail[0].t > 2.5) {
      this.lassoTrail.shift();
    }

    if (this.lassoCooldown > 0) return;

    const minArea = 5200 * (1 + this.getRelicLv('metronome_weight') * 0.2);
    const closed = detectLassoClosure(this.lassoTrail, minArea);
    if (!closed) return;

    const tautLv = this.getRelicLv('taut_string');
    const extraPad = tautLv > 0 ? 110 * tautLv : 0;
    let caught: EnemyEntity[] = [];
    for (const e of this.enemies) {
      if (pointInPolygon(e.x, e.y, closed.polygon) || (extraPad > 0 && Math.hypot(e.x - closed.cx, e.y - closed.cy) <= extraPad)) {
        caught.push(e);
      }
    }
    const bossCaught =
      this.boss &&
      (pointInPolygon(this.boss.x, this.boss.y, closed.polygon) || Math.hypot(this.boss.x - closed.cx, this.boss.y - closed.cy) < 120 + extraPad);

    if (caught.length === 0 && !bossCaught) {
      // Clear tiny empty loop cleanly
      this.lassoTrail = [{ x: this.phoebe.x, y: this.phoebe.y - 10, t: this.timeSec }];
      return;
    }

    // TRIGGER LASSO CLOSURE ("彼岸花收网绞杀"!)
    this.lassoCount++;
    this.lassoCooldown = 0.65;
    this.lassoTrail = [{ x: this.phoebe.x, y: this.phoebe.y - 10, t: this.timeSec }];
    this.lassoFlashes.push({
      polygon: closed.polygon,
      cx: closed.cx,
      cy: closed.cy,
      life: 0.55,
      maxLife: 0.55,
      caughtCount: caught.length + (bossCaught ? 1 : 0),
    });

    const mult = (1 + caught.length * 0.16) * this.getStyleDmgMult() * (1 + tautLv * 0.45);
    const baseDmg = (95 + this.level * 16) * mult;

    this.audio.playLassoSnap(caught.length);
    this.hitstopTimer = 0.032;
    this.shakeMag = Math.max(this.shakeMag, 9);
    this.style.addAction('lasso', 48 + Math.min(80, caught.length * 14));
    this.addConductor(18 + caught.length * 3);
    this.banter.triggerPair(1, 2, BANTER_LINES.lasso[this.lassoCount % BANTER_LINES.lasso.length], 2.5, 0.9);
    this.overheadBubbles.push({ character: 'phrolova', emote: 2, life: 1.5, maxLife: 1.5 });

    // Pull ALL caught enemies violently to the center, strip ALL shields & explode!
    for (const e of caught) {
      e.x += (closed.cx - e.x) * 0.68;
      e.y += (closed.cy - e.y) * 0.68;
      this.breakEnemyShield(e);
      e.stunTimer = Math.max(e.stunTimer, 1.1);
      this.damageEnemy(e, baseDmg, 'tether', true, true);
    }
    if (bossCaught && this.boss) {
      if (this.boss.shield > 0) {
        this.boss.shield = Math.max(0, this.boss.shield - 220);
        this.particles.spawnDamage(this.boss.x, this.boss.y - 60, '绞杀破盾!', { crit: true, color: '#7dd3fc', size: 24 });
      }
      this.damageBoss(this.boss, baseDmg * 1.1, 'tether', true);
    }

    // Scorched string relic leaves burning ring!
    if (tautLv > 0) {
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'lasso_burn',
        x: closed.cx,
        y: closed.cy,
        radius: 135 + tautLv * 30,
        life: 3.4,
        maxLife: 3.4,
        damage: 28 * tautLv,
        tickCd: 0.25,
        owner: 'duo',
      });
    }
    // Magnet fork relic sucks nearby XP & skewers!
    if (this.getRelicLv('magnet_fork') > 0) {
      for (const pk of this.pickups) {
        if (Math.hypot(pk.x - closed.cx, pk.y - closed.cy) <= 320) pk.magnetized = true;
      }
    }
  }

  private handleBeatParryOrExecute(): void {
    // 1. Check nearby parryable purple-crimson enemy orbs around Phoebe OR Phrolova (115px!)
    let parriedCount = 0;
    const painkillerLv = this.getRelicLv('phrolova_painkiller');
    const weightLv = this.getRelicLv('metronome_weight');

    for (const pr of this.projectiles) {
      if ((pr.owner === 'enemy' || pr.owner === 'boss') && pr.parryable && !pr.parried) {
        const dp = Math.hypot(pr.x - this.phoebe.x, pr.y - this.phoebe.y);
        const dr = Math.hypot(pr.x - this.phrolova.x, pr.y - this.phrolova.y);
        if (dp <= PARRY_RADIUS || dr <= PARRY_RADIUS) {
          pr.owner = 'phrolova';
          pr.parried = true;
          pr.parryable = false;
          pr.kind = 'parried_bolt';
          pr.homing = true;
          pr.damage = Math.max(85, pr.damage * (3.0 + weightLv * 1.2)) * this.getStyleDmgMult();
          pr.pierce = weightLv > 0 ? 2 : 0;
          pr.life = 2.6;
          pr.maxLife = 2.6;
          pr.hitIds.clear();
          const near = this.boss ?? this.findNearestEnemy(pr.x, pr.y, 700);
          const ang = near ? Math.atan2(near.y - pr.y, near.x - pr.x) : Math.atan2(-pr.vy, -pr.vx);
          pr.vx = Math.cos(ang) * 620;
          pr.vy = Math.sin(ang) * 620;
          parriedCount++;
        }
      }
    }

    if (parriedCount > 0) {
      this.parryCount += parriedCount;
      this.combo += parriedCount;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.phoebe.dashCooldown = 0; // INSTANT DASH RESET!
      this.audio.playParrySuccess(parriedCount);
      this.hitstopTimer = 0.036;
      this.shakeMag = Math.max(this.shakeMag, 8.5);
      this.style.addAction('parry', 58 + parriedCount * 16);
      this.addConductor(22);
      this.addHyper(12);
      this.lastJudgment = { kind: 'parry', id: this.judgeId++, text: `弹反 ×${parriedCount}! 300%反击!`, ttl: 1.05 };
      this.banter.triggerPair(4, 2, BANTER_LINES.parry[this.parryCount % BANTER_LINES.parry.length], 2.4, 0.7);
      this.shockwaves.push({ x: this.phoebe.x, y: this.phoebe.y, radius: 18, maxRadius: 210, life: 0.35, maxLife: 0.35, color: '#facc15', lineWidth: 9 });
      if (painkillerLv > 0) {
        this.triggerDownbeatWave('perfect', true);
      }
      this.emitHud();
      return;
    }

    // 2. Otherwise judge standard 124 BPM beat wave + Execute marks!
    const anyBeat = this.overdriveActive || this.getRelicLv('sheet_music_stand') > 0;
    const extraWin = this.metaSave.upgrades.beatBonus * 15 + painkillerLv * 40;
    const res = this.audio.judgeBeat({
      forgiving: this.settings.forgivingBeat,
      anyBeatAllowed: anyBeat,
      extraWindowMs: extraWin,
    });

    if (res.judgment === 'perfect' || res.judgment === 'good') {
      const isP = res.judgment === 'perfect';
      if (isP) {
        this.perfectCount++;
        this.audio.playPerfect(this.combo);
        this.hitstopTimer = 0.022;
        this.addConductor(16);
      } else {
        this.goodCount++;
        this.audio.playGood();
        this.addConductor(9);
      }
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastJudgment = {
        kind: res.judgment,
        id: this.judgeId++,
        text: `${isP ? 'PERFECT!' : 'GOOD'} ×${this.combo}`,
        ttl: 0.9,
      };
      this.triggerDownbeatWave(res.judgment, false);
    } else {
      this.missCount++;
      this.combo = 0;
      this.audio.playMiss();
      this.lastJudgment = { kind: 'miss', id: this.judgeId++, text: '弹偏啦~', ttl: 0.75 };
      this.banter.setEmote('phrolova', 3, BANTER_LINES.missBeat[this.missCount % BANTER_LINES.missBeat.length].phrolova, 2.0, 0.4);
    }
    this.emitHud();
  }

  private triggerDownbeatWave(kind: 'perfect' | 'good', fromParryOrOverdrive: boolean): void {
    const isP = kind === 'perfect';
    const penalty = !fromParryOrOverdrive && this.getRelicLv('phrolova_painkiller') > 0 ? 0.8 : 1.0;
    const waveR = (isP ? 265 : 195) * (1 + (this.conductor / 100) * 0.25);
    const waveDmg = (isP ? 52 : 30) * (1 + (this.level - 1) * 0.12) * this.getStyleDmgMult() * penalty;

    this.shockwaves.push({
      x: this.phrolova.x,
      y: this.phrolova.y,
      radius: 26,
      maxRadius: waveR,
      life: 0.4,
      maxLife: 0.4,
      color: isP ? '#ff2a55' : '#f59e0b',
      lineWidth: isP ? 8 : 5,
    });

    // Execute ANY marked enemy <=25% HP inside wave reach!
    let executed = 0;
    for (const e of this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, waveR + 90, this.queryBuf)) {
      if (e.executeReady) {
        executed++;
        this.executeCount++;
        e.hp = 0;
        this.runTickets += 5 + this.getRelicLv('red_ribbon') * 8;
        if (this.getRelicLv('red_ribbon') > 0) {
          this.hp = Math.min(this.maxHp, this.hp + 6 * this.getRelicLv('red_ribbon'));
        }
        this.particles.spawnDamage(e.x, e.y - 26, '斩杀!', { crit: true, color: '#fde047', size: 26 });
        this.style.addAction('execute', 40);
      } else {
        this.damageEnemy(e, waveDmg, 'phrolova', isP, true);
      }
    }
    if (executed > 0) {
      this.audio.playExecute();
      this.lastJudgment = { kind: 'execute', id: this.judgeId++, text: `斩杀 ×${executed}!`, ttl: 0.95 };
    }

    if (this.boss && Math.hypot(this.boss.x - this.phrolova.x, this.boss.y - this.phrolova.y) <= waveR + this.boss.radius + (fromParryOrOverdrive ? 400 : 0)) {
      if (this.boss.shield > 0) {
        const sh = isP ? 160 : 85;
        this.boss.shield = Math.max(0, this.boss.shield - sh);
        if (this.boss.shield <= 0) {
          this.boss.state = 'stagger';
          this.boss.stateTimer = 2.6;
        }
      }
      this.damageBoss(this.boss, waveDmg * 1.15, 'phrolova', isP);
    }

    // Detonate Spider Lily marks!
    const lilyLv = this.getWeaponLv('spider_lily');
    const lilyR = 92 + lilyLv * 22;
    const lilyDmg = (44 + lilyLv * 22) * (isP ? 1.5 : 1.0) * this.getStyleDmgMult();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.lilyMarked && !fromParryOrOverdrive) continue;
      if (fromParryOrOverdrive && !e.lilyMarked && i % 3 !== 0) continue;
      e.lilyMarked = false;
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'lily_blast_echo',
        x: e.x,
        y: e.y,
        radius: lilyR,
        life: 0.28,
        maxLife: 0.28,
        damage: 0,
        tickCd: 9,
        owner: 'phrolova',
      });
      for (const n of this.enemyHash.queryCircle(e.x, e.y, lilyR, this.queryBuf)) {
        this.damageEnemy(n, lilyDmg, 'phrolova', isP, true);
        if (lilyLv >= 3) n.slowTimer = Math.max(n.slowTimer, 1.6);
      }
    }
    if (this.boss && this.boss.lilyMarked) {
      this.boss.lilyMarked = false;
      this.damageBoss(this.boss, lilyDmg * 1.4, 'phrolova', isP);
    }
  }

  private handleTetherYank(sx: number, sy: number, ex: number, ey: number): void {
    this.yankCount++;
    this.audio.playYank();
    this.shakeMag = Math.max(this.shakeMag, 6);
    this.banter.triggerPair(2, 1, BANTER_LINES.yank[this.yankCount % BANTER_LINES.yank.length], 2.5, 0.9);
    const dmg = (42 + this.level * 6) * this.getStyleDmgMult();
    for (const e of this.enemyHash.querySegment(sx, sy, ex, ey, 46, this.queryBuf)) {
      this.damageEnemy(e, dmg, 'tether', false, true);
      e.stunTimer = Math.max(e.stunTimer, 0.7);
    }
    this.addConductor(8);
  }

  private addHyper(amt: number): void {
    if (this.overdriveActive) return;
    this.hyper = clamp(this.hyper + amt, 0, 100);
  }

  private addConductor(amt: number): void {
    if (this.overdriveActive) return;
    this.conductor = clamp(this.conductor + amt, 0, 100);
  }

  private activateOverdrive(): void {
    this.overdriveActive = true;
    this.overdriveDuration = 12;
    this.overdriveRemaining = this.overdriveDuration;
    this.overdriveCount++;
    this.audio.playOverdriveStart();
    this.shakeMag = 10;
    this.banter.triggerPair(1, 2, BANTER_LINES.overdrive[0], 3.4, 1.6);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].owner === 'enemy' || this.projectiles[i].owner === 'boss') {
        this.projectiles.splice(i, 1);
      }
    }
    this.emitHud();
  }

  private onMusicalBeat(beatInBar: number): void {
    // 1. Beat-4 Assassin Warp AI (telegraph on Beat 3, warp on Beat 4!)
    for (const e of this.enemies) {
      if (e.kind !== 'metronome_assassin') continue;
      if (beatInBar === 2) {
        const backAng = Math.atan2(-this.phoebe.vy || 0, -this.phoebe.vx || -1);
        e.teleportTargetX = clamp(this.phoebe.x + Math.cos(backAng) * 85, WORLD_MARGIN + 40, WORLD_W - WORLD_MARGIN - 40);
        e.teleportTargetY = clamp(this.phoebe.y + Math.sin(backAng) * 85, WORLD_MARGIN + 40, WORLD_H - WORLD_MARGIN - 40);
        e.teleportWarnTimer = 0.5;
      } else if (beatInBar === 3 && e.teleportWarnTimer > 0) {
        e.x = e.teleportTargetX;
        e.y = e.teleportTargetY;
        e.teleportWarnTimer = 0;
        this.particles.ring(e.x, e.y, 8, 42, '#ff1744', 0.25);
      }
    }

    if (this.overdriveActive) this.triggerDownbeatWave('perfect', true);

    if (this.evolutions.has('duet_resonator')) {
      const mx = (this.phoebe.x + this.phrolova.x) / 2;
      const my = (this.phoebe.y + this.phrolova.y) / 2;
      for (let k = 0; k < 2; k++) {
        const ang = this.timeSec * 0.9 + beatInBar * 0.785 + (k * Math.PI) / 2;
        const x1 = mx - Math.cos(ang) * 780;
        const y1 = my - Math.sin(ang) * 780;
        const x2 = mx + Math.cos(ang) * 780;
        const y2 = my + Math.sin(ang) * 780;
        this.lasers.push({ x1, y1, x2, y2, color: k === 0 ? '#facc15' : '#fb7185', width: 14, life: 0.22, maxLife: 0.22, owner: 'friendly' });
        for (const e of this.enemyHash.querySegment(x1, y1, x2, y2, 22, this.queryBuf)) {
          this.damageEnemy(e, 34 + this.level * 4, 'duo', false, true);
        }
      }
    }

    if (this.evolutions.has('hell_bbq_symphony') && beatInBar === 3) {
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'grill',
        x: this.boss ? this.boss.x : this.phoebe.x,
        y: this.boss ? this.boss.y : this.phoebe.y,
        radius: 145,
        life: 3.2,
        maxLife: 3.2,
        damage: 24 + this.level * 4,
        tickCd: 0.1,
        owner: 'duo',
      });
    }
  }

  private updateArenaInteractives(dt: number): void {
    // 1. Barrel fuses
    for (const ob of this.obstacles) {
      if (ob.broken || ob.minStage > this.biomeStage) continue;
      if (ob.hitFlash > 0) ob.hitFlash -= dt;
      if (ob.kind === 'barrel' && ob.fuseTimer > 0) {
        ob.fuseTimer -= dt;
        if (ob.fuseTimer <= 0) this.detonateBarrel(ob);
      }
    }

    // 2. Stage 2 Periodic Grill Vents (blink yellow 1.5s -> fire 1.8s, HURTS BOTH!)
    if (this.biomeStage >= 2) {
      for (const v of this.grillVents) {
        v.cycleTimer += dt;
        const m = v.cycleTimer % 6.2;
        if (m < 2.9) v.state = 'idle';
        else if (m < 4.4) v.state = 'warn';
        else v.state = 'fire';

        if (v.state === 'fire') {
          v.tickCd -= dt;
          if (v.tickCd <= 0) {
            v.tickCd = 0.28;
            // Damage enemies inside vent!
            for (const e of this.enemies) {
              if (Math.abs(e.x - v.x) < v.w * 0.5 + e.radius && Math.abs(e.y - v.y) < v.h * 0.5 + e.radius) {
                this.damageEnemy(e, 48 + this.level * 5, 'duo', false, true);
              }
            }
            if (Math.abs(this.phoebe.x - v.x) < v.w * 0.5 + 12 && Math.abs(this.phoebe.y - v.y) < v.h * 0.5 + 12) {
              const burnMult = this.getRelicLv('bbq_apron') > 0 ? 0.5 : 1.0;
              this.damagePlayer(14 * burnMult);
            }
          }
        }
      }
    }

    // 3. Stage 3 Moving Stage Spotlights
    if (this.biomeStage === 3) {
      for (const sp of this.spotlights) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.x < WORLD_MARGIN + 220 || sp.x > WORLD_W - WORLD_MARGIN - 220) sp.vx *= -1;
        if (sp.y < WORLD_MARGIN + 220 || sp.y > WORLD_H - WORLD_MARGIN - 220) sp.vy *= -1;
      }
    }

    // 4. Final Boss Shrinking Burning Spider-Lily Ring!
    if (this.arenaRingActive) {
      this.arenaRingRadius = Math.max(460, this.arenaRingRadius - 14 * dt);
      const d = Math.hypot(this.phoebe.x - WORLD_W / 2, this.phoebe.y - WORLD_H / 2);
      if (d > this.arenaRingRadius) {
        this.arenaRingTickCd -= dt;
        if (this.arenaRingTickCd <= 0) {
          this.arenaRingTickCd = 0.5;
          this.damagePlayer(16);
        }
      }
    }

    // 5. Timed BBQ Capture Event!
    if (this.captureEvent) {
      const ev = this.captureEvent;
      ev.lifeSec -= dt;
      ev.inside = Math.hypot(this.phoebe.x - ev.x, this.phoebe.y - ev.y) <= ev.radius;
      if (ev.inside) {
        ev.progressSec += dt;
        ev.spawnTickCd -= dt;
        if (ev.spawnTickCd <= 0) {
          ev.spawnTickCd = 1.4;
          const a = this.rng.range(0, Math.PI * 2);
          this.enemies.push(
            this.director.createEnemy('choir_ghost', ev.x + Math.cos(a) * 280, ev.y + Math.sin(a) * 280, this.timeSec, this.difficulty, false, this.rng)
          );
        }
      }
      if (ev.progressSec >= ev.requiredSec) {
        this.captureClears++;
        this.audio.playCaptureComplete();
        this.banter.triggerPair(0, 4, BANTER_LINES.capture[0], 3.2, 1.0);
        this.hp = Math.min(this.maxHp, this.hp + 38);
        this.runTickets += Math.round(35 * (1 + this.getRelicLv('vintage_ticket') * 0.45));
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'relic_orb',
          x: ev.x,
          y: ev.y,
          vx: 0,
          vy: 0,
          value: 1,
          radius: 18,
          bobPhase: 0,
          magnetized: true,
          life: 20,
        });
        this.captureEvent = null;
      } else if (ev.lifeSec <= 0) {
        this.captureEvent = null;
      }
    }
  }

  private updateTetherDamage(dt: number): void {
    if (this.tether.state === 'relaxed') return;
    const dmg = (20 + this.level * 3) * this.getStyleDmgMult() * (this.overdriveActive ? 2.0 : 1);
    for (const e of this.enemyHash.querySegment(this.phoebe.x, this.phoebe.y - 12, this.phrolova.x, this.phrolova.y - 12, 18, this.queryBuf)) {
      if (e.tetherHitCd > 0) continue;
      e.tetherHitCd = 0.28;
      e.slowTimer = Math.max(e.slowTimer, 0.4);
      this.damageEnemy(e, dmg, 'tether', false, true);
      this.addConductor(1.5);
    }
    if (this.boss) {
      this.boss.tetherHitCd = Math.max(0, this.boss.tetherHitCd - dt);
      if (this.boss.tetherHitCd <= 0 && distToSegmentSq(this.boss.x, this.boss.y, this.phoebe.x, this.phoebe.y - 12, this.phrolova.x, this.phrolova.y - 12) <= (this.boss.radius + 18) ** 2) {
        this.boss.tetherHitCd = 0.28;
        this.damageBoss(this.boss, dmg, 'tether', false);
      }
    }
  }

  private rebuildOrbitSkewers(): void {
    const lv = this.getWeaponLv('roast_skewer');
    const count = lv >= 4 ? 4 : lv >= 2 ? 3 : lv >= 1 ? 2 : 0;
    this.orbitSkewers = [];
    for (let i = 0; i < count; i++) {
      this.orbitSkewers.push({ angle: (i * Math.PI * 2) / count, radius: 86 + lv * 5, hitCooldowns: new Map(), burnDropTimer: 0.45 * i });
    }
  }

  private updateWeapons(dt: number, mouseWorldX: number, mouseWorldY: number, mouseDown: boolean): void {
    const cdMult = this.getCooldownMult();
    const encorePenalty = Math.pow(0.85, this.getRelicLv('encore_bell'));
    const halfPenalty = this.reviveAvailable ? 0.92 : 1.0;
    const autoMult = AUTO_WEAPON_DMG_FACTOR * encorePenalty * this.getStyleDmgMult();

    // A. Phrolova Baton Ray
    this.batonCd -= dt * halfPenalty;
    if (this.batonCd <= 0) {
      this.batonCd = (mouseDown ? 0.21 : 0.65) * cdMult;
      let dx = mouseWorldX - this.phrolova.x;
      let dy = mouseWorldY - this.phrolova.y;
      if (!mouseDown) {
        const nearest = this.findNearestEnemy(this.phrolova.x, this.phrolova.y, 460);
        if (nearest) {
          dx = nearest.x - this.phrolova.x;
          dy = nearest.y - this.phrolova.y;
        }
      }
      const len = Math.hypot(dx, dy) || 1;
      this.projectiles.push({
        id: this.nextEntityId++,
        owner: 'phrolova',
        kind: 'baton_ray',
        x: this.phrolova.x,
        y: this.phrolova.y - 14,
        vx: (dx / len) * 620,
        vy: (dy / len) * 620,
        radius: 10,
        damage: (16 + this.level * 2.4) * autoMult,
        critChance: this.getCritChance(),
        pierce: mouseDown ? 1 : 0,
        bouncesLeft: 0,
        life: 1.0,
        maxLife: 1.0,
        rot: Math.atan2(dy, dx),
        rotSpeed: 0,
        color: '#e11d48',
        hitIds: new Set(),
      });
    }

    // B. Roast Skewer (can ignite barrels & smash crates!)
    const skLv = this.getWeaponLv('roast_skewer');
    if (skLv > 0) {
      const dmg = (19 + skLv * 8) * autoMult;
      for (const sk of this.orbitSkewers) {
        sk.angle += (2.7 + skLv * 0.4) * dt;
        const sx = this.phoebe.x + Math.cos(sk.angle) * sk.radius;
        const sy = this.phoebe.y - 18 + Math.sin(sk.angle) * sk.radius * 0.85;
        for (const [id, cd] of sk.hitCooldowns) {
          if (cd - dt <= 0) sk.hitCooldowns.delete(id);
          else sk.hitCooldowns.set(id, cd - dt);
        }
        for (const e of this.enemyHash.queryCircle(sx, sy, 28, this.queryBuf)) {
          if (sk.hitCooldowns.has(e.id)) continue;
          sk.hitCooldowns.set(e.id, 0.36);
          this.damageEnemy(e, dmg, 'phoebe');
        }
        for (const ob of this.obstacles) {
          if (!ob.broken && ob.minStage <= this.biomeStage && (ob.kind === 'crate' || ob.kind === 'barrel')) {
            if (!sk.hitCooldowns.has(ob.id) && Math.hypot(ob.x - sx, ob.y - sy) < ob.radius + 22) {
              sk.hitCooldowns.set(ob.id, 0.45);
              this.damageObstacle(ob, 18);
            }
          }
        }
        sk.burnDropTimer -= dt;
        if (sk.burnDropTimer <= 0) {
          sk.burnDropTimer = 1.0;
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'burn',
            x: sx,
            y: sy + 16,
            radius: 28 + skLv * 5,
            life: 1.7,
            maxLife: 1.7,
            damage: (7 + skLv * 3) * autoMult,
            tickCd: 0.25,
            owner: 'phoebe',
          });
        }
      }
      if (skLv >= 3) {
        this.skewerThrowCd -= dt;
        if (this.skewerThrowCd <= 0) {
          this.skewerThrowCd = 2.4 * cdMult;
          const t = this.findNearestEnemy(this.phoebe.x, this.phoebe.y, 440);
          const ang = t ? Math.atan2(t.y - this.phoebe.y, t.x - this.phoebe.x) : this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phoebe',
            kind: 'skewer_throw',
            x: this.phoebe.x,
            y: this.phoebe.y - 14,
            vx: Math.cos(ang) * 440,
            vy: Math.sin(ang) * 440,
            radius: 13,
            damage: dmg * 1.4,
            critChance: this.getCritChance(),
            pierce: 3,
            bouncesLeft: 0,
            life: 1.3,
            maxLife: 1.3,
            rot: ang,
            rotSpeed: 10,
            color: '#f59e0b',
            hitIds: new Set(),
          });
        }
      }
    }

    // C. Picnic Basket
    const pbLv = this.getWeaponLv('picnic_basket');
    if (pbLv > 0) {
      this.basketCd -= dt;
      if (this.basketCd <= 0) {
        this.basketCd = Math.max(2.0, 4.5 - pbLv * 0.35) * cdMult;
        const count = pbLv >= 4 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const target = this.enemies.length > 0 ? this.enemies[this.rng.int(0, Math.min(this.enemies.length - 1, 14))] : null;
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'picnic_basket_warn',
            x: target ? target.x : this.phoebe.x + this.rng.range(-150, 150),
            y: target ? target.y : this.phoebe.y + this.rng.range(-150, 150),
            radius: 68 + pbLv * 12,
            life: 0.78,
            maxLife: 0.78,
            damage: (36 + pbLv * 16) * autoMult,
            tickCd: 0,
            owner: 'phoebe',
          });
        }
      }
    }

    // D. Starlight Hat (bounces off arena fences/boulders!)
    const shLv = this.getWeaponLv('starlight_hat');
    if (shLv > 0) {
      this.starlightCd -= dt;
      if (this.starlightCd <= 0) {
        this.starlightCd = 1.48 * cdMult;
        const count = shLv >= 4 ? 7 : shLv >= 2 ? 5 : 3;
        for (let i = 0; i < count; i++) {
          const ang = this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phoebe',
            kind: 'starlight',
            x: this.phoebe.x,
            y: this.phoebe.y - 24,
            vx: Math.cos(ang) * 390,
            vy: Math.sin(ang) * 390,
            radius: 12,
            damage: (18 + shLv * 8) * autoMult,
            critChance: this.getCritChance(),
            pierce: 1,
            bouncesLeft: shLv >= 5 ? 4 : shLv >= 4 ? 3 : shLv >= 2 ? 2 : 1,
            life: 2.2,
            maxLife: 2.2,
            rot: 0,
            rotSpeed: 8,
            color: '#facc15',
            hitIds: new Set(),
          });
        }
      }
    }

    // E. Spider Lily seed
    const slLv = this.getWeaponLv('spider_lily');
    if (slLv > 0) {
      this.lilySeedCd -= dt;
      if (this.lilySeedCd <= 0) {
        this.lilySeedCd = Math.max(0.85, 1.85 - slLv * 0.16) * cdMult;
        let placed = 0;
        const maxM = slLv >= 4 ? 7 : slLv >= 2 ? 5 : 3;
        for (const e of this.enemies) {
          if (placed >= maxM) break;
          if (!e.lilyMarked && Math.hypot(e.x - this.phrolova.x, e.y - this.phrolova.y) < 520) {
            e.lilyMarked = true;
            placed++;
          }
        }
        if (this.boss && !this.boss.lilyMarked) this.boss.lilyMarked = true;
      }
    }

    // F. Deadeye Note (prioritizes Tuba Buffer & Snipers!)
    const dnLv = this.getWeaponLv('deadeye_note');
    if (dnLv > 0) {
      this.noteCd -= dt;
      if (this.noteCd <= 0) {
        this.noteCd = (dnLv >= 4 ? 1.1 : 1.48) * cdMult;
        const count = dnLv >= 4 ? 4 : dnLv >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const ang = this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phrolova',
            kind: 'deadeye_note',
            x: this.phrolova.x,
            y: this.phrolova.y - 20,
            vx: Math.cos(ang) * 340,
            vy: Math.sin(ang) * 340,
            radius: 13,
            damage: (22 + dnLv * 8) * autoMult,
            critChance: this.getCritChance(),
            pierce: dnLv >= 2 ? 2 : 1,
            bouncesLeft: 0,
            life: 2.3,
            maxLife: 2.3,
            rot: 0,
            rotSpeed: 0,
            color: '#8b5cf6',
            hitIds: new Set(),
            homing: true,
            slowSec: 1.2,
            vulnSec: 3.0,
          });
        }
      }
    }

    // G. Ticket Blade
    const tbLv = this.getWeaponLv('ticket_blade');
    if (tbLv > 0) {
      this.ticketBladeCd -= dt;
      if (this.ticketBladeCd <= 0) {
        this.ticketBladeCd = 1.9 * cdMult;
        const count = tbLv >= 4 ? 7 : tbLv >= 2 ? 5 : 3;
        const baseAng = Math.atan2(mouseWorldY - this.phrolova.y, mouseWorldX - this.phrolova.x);
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i / (count - 1) - 0.5) * 0.65;
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phrolova',
            kind: 'ticket_blade',
            x: this.phrolova.x,
            y: this.phrolova.y - 16,
            vx: Math.cos(a) * 540,
            vy: Math.sin(a) * 540,
            radius: 12,
            damage: (22 + tbLv * 9) * autoMult,
            critChance: this.getCritChance() + (tbLv >= 2 ? 0.1 : 0),
            pierce: tbLv >= 3 ? 2 : 1,
            bouncesLeft: 0,
            life: 1.05,
            maxLife: 1.05,
            rot: a,
            rotSpeed: 0,
            color: '#f43f5e',
            hitIds: new Set(),
          });
        }
      }
    }

    if (this.evolutions.has('vip_picnic_seat')) {
      const mx = (this.phoebe.x + this.phrolova.x) / 2;
      const my = (this.phoebe.y + this.phrolova.y) / 2;
      let field = this.groundZones.find((z) => z.id === this.vipFieldId);
      if (!field) {
        field = { id: this.nextEntityId++, kind: 'vip_field', x: mx, y: my, radius: 260, life: 99999, maxLife: 99999, damage: 0, tickCd: 0.25, owner: 'duo' };
        this.vipFieldId = field.id;
        this.groundZones.unshift(field);
      }
      field.x = mx;
      field.y = my;
    }
  }

  private updateGroundZones(dt: number): void {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      if (z.kind !== 'vip_field') z.life -= dt;

      if (z.kind === 'picnic_basket_warn' && z.life <= 0) {
        this.shockwaves.push({ x: z.x, y: z.y, radius: 12, maxRadius: z.radius, life: 0.35, maxLife: 0.35, color: '#10b981', lineWidth: 6 });
        for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
          this.damageEnemy(e, z.damage, 'phoebe');
          e.stunTimer = Math.max(e.stunTimer, 1.3);
          if (e.sniperState === 'aiming') e.sniperState = 'cooldown';
        }
        // Less free healing! Mostly chili / ticket / rare charred skewer
        const r = this.rng.next();
        const kind = r < 0.4 ? 'chili' : r < 0.72 ? 'ticket' : r < 0.9 ? 'charred' : 'skewer';
        this.pickups.push({ id: this.nextEntityId++, kind, x: z.x, y: z.y, vx: 0, vy: 0, value: 12, radius: 16, bobPhase: 0, magnetized: false, life: 20 });
        this.groundZones.splice(i, 1);
        continue;
      }

      if (z.kind === 'enemy_fire') {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.42;
          if (Math.hypot(this.phoebe.x - z.x, this.phoebe.y - z.y) < z.radius + 10) {
            const mult = this.getRelicLv('bbq_apron') > 0 ? 0.5 : 1;
            this.damagePlayer(z.damage * mult);
          }
        }
      } else if (z.kind === 'burn' || z.kind === 'grill' || z.kind === 'lasso_burn') {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.3;
          for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
            this.damageEnemy(e, z.damage, 'phoebe', false, true);
          }
          if (this.boss && Math.hypot(this.boss.x - z.x, this.boss.y - z.y) <= z.radius + this.boss.radius) {
            this.damageBoss(this.boss, z.damage * 0.85, 'phoebe', false);
          }
        }
      } else if (z.kind === 'boss_fire_line' && z.x2 !== undefined && z.y2 !== undefined) {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.45;
          if (distToSegmentSq(this.phoebe.x, this.phoebe.y, z.x, z.y, z.x2, z.y2) <= (z.radius + 14) ** 2) {
            this.damagePlayer(z.damage);
          }
        }
      } else if (z.kind === 'boss_telegraph_circle' && z.life <= 0) {
        if (Math.hypot(this.phoebe.x - z.x, this.phoebe.y - z.y) <= z.radius) this.damagePlayer(z.damage);
        this.groundZones.splice(i, 1);
        continue;
      }

      if (z.life <= 0) {
        if (z.kind === 'boss_safe_zone' && Math.hypot(this.phoebe.x - z.x, this.phoebe.y - z.y) > z.radius) {
          this.damagePlayer(26);
        }
        this.groundZones.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const magnetSizeMult = 1 + this.getRelicLv('magnet_fork') * 0.06;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'coal_lob') {
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'enemy_fire',
            x: p.x,
            y: p.y,
            radius: 62,
            life: 6.0, // High-damage 6s area denial!
            maxLife: 6.0,
            damage: p.damage,
            tickCd: 0.15,
            owner: 'enemy',
          });
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homing) {
        const target = this.boss ?? this.findPriorityEnemy(p.x, p.y, 650);
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          const spd = Math.hypot(p.vx, p.vy) || 400;
          p.vx += ((dx / len) * spd - p.vx) * Math.min(1, dt * 8);
          p.vy += ((dy / len) * spd - p.vy) * Math.min(1, dt * 8);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      // Physical cover obstacle collisions! (Normal bullets blocked by fences/boulders; starlight bounces!)
      let hitSolid = false;
      if (p.kind !== 'coal_lob') {
        for (const ob of this.obstacles) {
          if (ob.broken || ob.minStage > this.biomeStage) continue;
          const isHit =
            ob.kind === 'fence' || ob.kind === 'crate'
              ? resolveCircleRect(p.x, p.y, p.radius, ob.x, ob.y, ob.w, ob.h).hit
              : Math.hypot(p.x - ob.x, p.y - ob.y) < ob.radius + p.radius;
          if (!isHit) continue;
          if ((ob.kind === 'crate' || ob.kind === 'barrel') && (p.owner === 'phoebe' || p.owner === 'phrolova')) {
            this.damageObstacle(ob, p.damage);
          }
          if (p.bouncesLeft > 0) {
            p.bouncesLeft--;
            if (Math.abs(p.x - ob.x) > Math.abs(p.y - ob.y)) p.vx *= -1;
            else p.vy *= -1;
          } else {
            this.particles.burst(p.x, p.y, 3, { colors: ['#fef08a', '#d1d5db'], speedMin: 20, speedMax: 80 });
            hitSolid = true;
          }
          break;
        }
      }
      if (hitSolid) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.owner === 'enemy' || p.owner === 'boss') {
        if (Math.hypot(p.x - this.phoebe.x, p.y - this.phoebe.y) <= this.phoebe.radius + p.radius * magnetSizeMult - 4) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      let consumed = false;
      for (const e of this.enemyHash.queryCircle(p.x, p.y, p.radius + 8, this.queryBuf)) {
        if (p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);

        // Shield Guard blocks ALL frontal non-parried bullets with metallic spark + clang!
        if (e.kind === 'queue_shield' && !e.shieldBroken && !p.parried) {
          const hitX = p.x - e.x;
          const hitY = p.y - e.y;
          const l = Math.hypot(hitX, hitY) || 1;
          const dot = (hitX / l) * e.facingX + (hitY / l) * e.facingY;
          if (dot > 0.25) {
            this.audio.playMetalBlock();
            this.particles.burst(p.x, p.y, 5, { colors: ['#fde047', '#fff'], speedMin: 50, speedMax: 140, shape: 'spark' });
            this.particles.spawnDamage(p.x, p.y - 12, '格挡', { color: '#cbd5e1', size: 14 });
            consumed = true;
            break;
          }
        }

        const crit = this.rng.chance(p.critChance);
        if (p.slowSec) e.slowTimer = Math.max(e.slowTimer, p.slowSec);
        if (p.vulnSec) e.vulnTimer = Math.max(e.vulnTimer, p.vulnSec);
        this.damageEnemy(e, p.damage, p.owner === 'phoebe' ? 'phoebe' : 'phrolova', crit, Boolean(p.parried));
        if (crit && p.kind === 'ticket_blade') {
          this.ticketBladeCd = Math.max(0, this.ticketBladeCd - 0.24);
        }
        if (p.pierce > 0) p.pierce--;
        else {
          consumed = true;
          break;
        }
      }

      if (!consumed && this.boss && !p.hitIds.has(this.boss.id) && Math.hypot(p.x - this.boss.x, p.y - this.boss.y) <= p.radius + this.boss.radius) {
        p.hitIds.add(this.boss.id);
        this.damageBoss(this.boss, p.damage, p.owner === 'phoebe' ? 'phoebe' : 'phrolova', Boolean(p.parried) || this.rng.chance(p.critChance));
        if (p.pierce > 0) p.pierce--;
        else consumed = true;
      }

      if (consumed) this.projectiles.splice(i, 1);
    }
  }

  private updateEnemies(dt: number): void {
    const diff = DIFFICULTY_DEFS[this.difficulty];
    const enemySpeedRelic = 1 + this.getRelicLv('giant_sunhat') * 0.1;
    const bulletSpeedMult = 1 + this.getRelicLv('sheet_music_stand') * 0.14;

    // Precompute Tuba Buffer auras
    for (const e of this.enemies) e.shieldedByBuffer = false;
    for (const buf of this.enemies) {
      if (buf.kind !== 'tuba_buffer') continue;
      for (const ally of this.enemies) {
        if (ally.id !== buf.id && ally.kind !== 'tuba_buffer' && Math.hypot(ally.x - buf.x, ally.y - buf.y) <= 260) {
          ally.shieldedByBuffer = true;
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.onEnemyKilled(e);
        this.enemies.splice(i, 1);
        continue;
      }

      e.executeReady = e.hp / e.maxHp <= 0.25;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.vulnTimer > 0) e.vulnTimer -= dt;
      if (e.tetherHitCd > 0) e.tetherHitCd -= dt;
      if (e.teleportWarnTimer > 0) e.teleportWarnTimer -= dt;

      // Elite Affix: `barrage` emits periodic parryable rings!
      if (e.elite && e.affix === 'barrage') {
        e.affixCd -= dt;
        if (e.affixCd <= 0) {
          e.affixCd = this.difficulty === 'despair' ? 2.8 : 3.8;
          const cnt = Math.round(6 * diff.bulletMult);
          for (let k = 0; k < cnt; k++) {
            const a = (k * Math.PI * 2) / cnt + e.wobblePhase;
            this.projectiles.push({
              id: this.nextEntityId++,
              owner: 'enemy',
              kind: 'sonic_orb',
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 185 * bulletSpeedMult,
              vy: Math.sin(a) * 185 * bulletSpeedMult,
              radius: 10,
              damage: e.damage,
              critChance: 0,
              pierce: 0,
              bouncesLeft: 0,
              life: 3.4,
              maxLife: 3.4,
              rot: 0,
              rotSpeed: 0,
              color: '#e879f9',
              hitIds: new Set(),
              parryable: true,
            });
          }
        }
      }

      if (e.stunTimer <= 0) {
        const dx = this.phoebe.x - e.x;
        const dy = this.phoebe.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        e.facingX = dx / dist;
        e.facingY = dy / dist;

        const berserkMult = e.elite && e.affix === 'berserk' ? 1 + (1 - e.hp / e.maxHp) * 0.85 : 1;
        const bufferMult = e.shieldedByBuffer ? 1.4 : 1;
        const slowMult = e.slowTimer > 0 ? 0.5 : 1;
        const curSpd = e.speed * enemySpeedRelic * berserkMult * bufferMult * slowMult;

        if (e.kind === 'offkey_sniper') {
          if (e.sniperState === 'aiming') {
            e.vx *= 0.7;
            e.vy *= 0.7;
            e.aimTimer -= dt;
            if (e.aimTimer <= 0) {
              // Fire piercing high-speed laser beam (blocked by cover obstacles!)
              const bx = e.x + Math.cos(e.aimAngle) * 760;
              const by = e.y - 8 + Math.sin(e.aimAngle) * 760;
              let blocked = false;
              for (const ob of this.obstacles) {
                if (!ob.broken && ob.minStage <= this.biomeStage && (ob.kind === 'fence' || ob.kind === 'boulder')) {
                  if (segmentIntersectsRect(e.x, e.y - 8, bx, by, ob.x, ob.y, ob.w, ob.h)) {
                    blocked = true;
                    break;
                  }
                }
              }
              this.lasers.push({ x1: e.x, y1: e.y - 8, x2: bx, y2: by, color: '#ff1744', width: 10, life: 0.22, maxLife: 0.22, owner: 'enemy' });
              if (!blocked && distToSegmentSq(this.phoebe.x, this.phoebe.y, e.x, e.y - 8, bx, by) <= 22 ** 2) {
                this.damagePlayer(e.damage);
              }
              e.sniperState = 'cooldown';
              e.attackCd = 3.2;
            }
          } else {
            const desired = dist < 310 ? -curSpd * 0.65 : dist > 480 ? curSpd : 0;
            e.vx = e.facingX * desired;
            e.vy = e.facingY * desired;
            e.attackCd -= dt;
            if (e.attackCd <= 0 && dist < 640) {
              e.sniperState = 'aiming';
              e.aimTimer = 1.2;
              e.aimAngle = Math.atan2(dy, dx);
              this.audio.playSniperWarn();
            }
          }
        } else if (e.kind === 'charcoal_thrower') {
          const desired = dist < 240 ? -curSpd * 0.4 : dist > 380 ? curSpd : 0;
          e.vx = e.facingX * desired;
          e.vy = e.facingY * desired;
          e.attackCd -= dt;
          if (e.attackCd <= 0 && dist < 560) {
            e.attackCd = 3.8;
            // Lead ahead of Phoebe's movement to deny kite circles!
            const tx = this.phoebe.x + this.phoebe.vx * 0.55;
            const ty = this.phoebe.y + this.phoebe.vy * 0.55;
            const flightT = 0.85;
            this.projectiles.push({
              id: this.nextEntityId++,
              owner: 'enemy',
              kind: 'coal_lob',
              x: e.x,
              y: e.y,
              vx: (tx - e.x) / flightT,
              vy: (ty - e.y) / flightT,
              radius: 10,
              damage: e.damage,
              critChance: 0,
              pierce: 0,
              bouncesLeft: 0,
              life: flightT,
              maxLife: flightT,
              rot: 0,
              rotSpeed: 6,
              color: '#ea580c',
              hitIds: new Set(),
            });
          }
        } else if (e.kind === 'choir_ghost') {
          const desired = dist < 260 ? curSpd * 0.2 : curSpd;
          e.vx = e.facingX * desired;
          e.vy = e.facingY * desired;
          e.attackCd -= dt;
          if (e.attackCd <= 0 && dist < 580) {
            e.attackCd = 2.9 / Math.min(1.4, diff.bulletMult);
            const fan = this.difficulty === 'despair' ? 3 : 2;
            for (let k = 0; k < fan; k++) {
              const a = Math.atan2(dy, dx) + (k - (fan - 1) / 2) * 0.34;
              this.projectiles.push({
                id: this.nextEntityId++,
                owner: 'enemy',
                kind: 'sonic_orb',
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 195 * bulletSpeedMult,
                vy: Math.sin(a) * 195 * bulletSpeedMult,
                radius: 10,
                damage: e.damage,
                critChance: 0,
                pierce: 0,
                bouncesLeft: 0,
                life: 3.4,
                maxLife: 3.4,
                rot: 0,
                rotSpeed: 0,
                color: '#e879f9',
                hitIds: new Set(),
                parryable: true, // Vivid pulsing purple-crimson!
              });
            }
          }
        } else if (e.kind === 'tuba_buffer') {
          // Stay gently near middle of nearby squad
          e.vx = dist < 280 ? -e.facingX * curSpd * 0.4 : e.facingX * curSpd * 0.65;
          e.vy = dist < 280 ? -e.facingY * curSpd * 0.4 : e.facingY * curSpd * 0.65;
        } else {
          // queue_shield & metronome_assassin chase steadily
          e.vx = e.facingX * curSpd;
          e.vy = e.facingY * curSpd;
        }
      } else {
        e.vx *= Math.pow(0.84, dt * 60);
        e.vy *= Math.pow(0.84, dt * 60);
      }

      e.x = clamp(e.x + e.vx * dt, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
      e.y = clamp(e.y + e.vy * dt, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
      if (Math.hypot(e.x - this.phoebe.x, e.y - this.phoebe.y) < e.radius + this.phoebe.radius - 6) {
        this.damagePlayer(e.damage);
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    if (b.hp <= 0) {
      this.onBossDefeated(b);
      this.boss = null;
      return;
    }
    const diff = DIFFICULTY_DEFS[this.difficulty];
    b.wobblePhase += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.slowTimer > 0) b.slowTimer -= dt;

    if (b.kind === 'finale_maestro' && b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      b.shield = b.maxShield;
      b.laserActive = true;
      this.shakeMag = 12;
      this.shockwaves.push({ x: b.x, y: b.y, radius: 30, maxRadius: 420, life: 0.55, maxLife: 0.55, color: '#9333ea', lineWidth: 10 });
    }
    if (b.state === 'stagger') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) b.state = 'chase';
      return;
    }

    const dx = this.phoebe.x - b.x;
    const dy = this.phoebe.y - b.y;
    const dist = Math.hypot(dx, dy) || 1;
    const spd = (b.kind === 'charcoal_knight' ? 116 : 92) * (b.slowTimer > 0 ? 0.65 : 1);

    if (b.state === 'charge') {
      b.stateTimer -= dt;
      b.x = clamp(b.x + b.chargeDirX * 420 * dt, WORLD_MARGIN + 20, WORLD_W - WORLD_MARGIN - 20);
      b.y = clamp(b.y + b.chargeDirY * 420 * dt, WORLD_MARGIN + 20, WORLD_H - WORLD_MARGIN - 20);
      if (Math.floor(b.stateTimer * 16) % 2 === 0) {
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'boss_fire_line',
          x: b.x,
          y: b.y,
          x2: b.x - b.chargeDirX * 80,
          y2: b.y - b.chargeDirY * 80,
          radius: 16,
          life: 3.5,
          maxLife: 3.5,
          damage: 14 * diff.enemyDmgMult,
          tickCd: 0.25,
          owner: 'enemy',
        });
      }
      if (b.stateTimer <= 0) b.state = 'chase';
    } else if (b.state === 'windup') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'charge';
        b.stateTimer = 0.7;
      }
    } else {
      b.x = clamp(b.x + (dx / dist) * spd * dt, WORLD_MARGIN + 20, WORLD_W - WORLD_MARGIN - 20);
      b.y = clamp(b.y + (dy / dist) * spd * dt, WORLD_MARGIN + 20, WORLD_H - WORLD_MARGIN - 20);
    }

    b.actionCd -= dt;
    if (b.actionCd <= 0) {
      b.actionCd = b.phase === 2 ? 2.4 : 2.9;
      if (b.kind === 'charcoal_knight') {
        b.state = 'windup';
        b.stateTimer = 0.65;
        b.chargeDirX = dx / dist;
        b.chargeDirY = dy / dist;
      }
      if (b.kind === 'finale_maestro') {
        const sx = clamp(this.phoebe.x + this.rng.range(-160, 160), WORLD_MARGIN + 150, WORLD_W - WORLD_MARGIN - 150);
        const sy = clamp(this.phoebe.y + this.rng.range(-160, 160), WORLD_MARGIN + 150, WORLD_H - WORLD_MARGIN - 150);
        this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_safe_zone', x: sx, y: sy, radius: 92, life: 2.3, maxLife: 2.3, damage: 0, tickCd: 0, owner: 'enemy' });
      }
      const cnt = Math.round((b.phase === 2 ? 14 : 10) * diff.bulletMult);
      for (let k = 0; k < cnt; k++) {
        const a = (k * Math.PI * 2) / cnt + b.wobblePhase;
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'boss',
          kind: 'boss_ring_orb',
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * 195,
          vy: Math.sin(a) * 195,
          radius: 12,
          damage: 14 * diff.enemyDmgMult,
          critChance: 0,
          pierce: 0,
          bouncesLeft: 0,
          life: 4.5,
          maxLife: 4.5,
          rot: 0,
          rotSpeed: 0,
          color: '#e879f9',
          hitIds: new Set(),
          parryable: k % 2 === 0,
        });
      }
    }

    if (b.laserActive) {
      b.laserAngle += b.laserSpeed * dt;
      for (let k = 0; k < 2; k++) {
        const ang = b.laserAngle + k * Math.PI;
        const lx = b.x + Math.cos(ang) * 440;
        const ly = b.y + Math.sin(ang) * 440;
        this.lasers.push({ x1: b.x, y1: b.y, x2: lx, y2: ly, color: 'rgba(225,29,72,0.75)', width: 14, life: 0.06, maxLife: 0.06, owner: 'enemy' });
        if (distToSegmentSq(this.phoebe.x, this.phoebe.y, b.x, b.y, lx, ly) <= 22 ** 2) {
          this.damagePlayer(15 * diff.enemyDmgMult);
        }
      }
    }
    if (Math.hypot(b.x - this.phoebe.x, b.y - this.phoebe.y) < b.radius + this.phoebe.radius - 10) {
      this.damagePlayer(20 * diff.enemyDmgMult);
    }
  }

  private onEnemyKilled(e: EnemyEntity): void {
    this.kills++;
    this.particles.burst(e.x, e.y, e.elite ? 16 : 8, { colors: ['#fde047', '#fda4af', '#fff'], shape: e.elite ? 'star' : 'circle' });

    // Elite Affix `clone`: splits into 3 fast clones!
    if (e.elite && e.affix === 'clone' && !e.isClone) {
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        this.enemies.push(
          this.director.createEnemy('metronome_assassin', e.x + Math.cos(a) * 32, e.y + Math.sin(a) * 32, this.timeSec, this.difficulty, false, this.rng, undefined, true)
        );
      }
      this.particles.spawnDamage(e.x, e.y - 36, '分裂 ×3!', { color: '#c084fc', size: 20 });
    }

    const ticketMult = (1 + this.metaSave.upgrades.ticketMult * 0.2 + this.getRelicLv('vintage_ticket') * 0.45) * DIFFICULTY_DEFS[this.difficulty].ticketMult;
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'xp',
      x: e.x,
      y: e.y,
      vx: this.rng.range(-40, 40),
      vy: this.rng.range(-40, 40),
      value: Math.round(e.xpValue * (1 + this.getRelicLv('vintage_ticket') * 0.45)),
      radius: 12,
      bobPhase: 0,
      magnetized: false,
      life: 32,
    });
    if (e.elite || this.rng.chance(0.08 * ticketMult)) {
      this.pickups.push({ id: this.nextEntityId++, kind: 'ticket', x: e.x + 12, y: e.y - 8, vx: 0, vy: 0, value: Math.round((e.elite ? 16 : 3) * ticketMult), radius: 14, bobPhase: 0, magnetized: false, life: 28 });
    }
  }

  private onBossDefeated(b: BossEntity): void {
    this.kills += 5;
    this.defeatedBosses.push(b.kind);
    this.runTickets += Math.round((b.kind === 'finale_maestro' ? 160 : 75) * DIFFICULTY_DEFS[this.difficulty].ticketMult);
    this.shakeMag = 14;
    this.particles.burst(b.x, b.y, 44, { colors: ['#facc15', '#e11d48', '#fff'], speedMin: 120, speedMax: 420, shape: 'star' });

    if (b.kind === 'tuba_giant') {
      this.setBiomeStage(2, true);
    } else if (b.kind === 'charcoal_knight') {
      this.setBiomeStage(3, true);
    } else if (b.kind === 'finale_maestro' && !this.isEndless) {
      this.finishRun(true);
    }
  }

  private damageEnemy(e: EnemyEntity, rawDmg: number, src: 'phoebe' | 'phrolova' | 'tether' | 'duo', crit = false, bypassShield = false): void {
    let dmg = rawDmg;
    if (e.shieldedByBuffer) dmg *= 0.62;
    if (e.kind === 'queue_shield' && !e.shieldBroken && !bypassShield && src !== 'tether') dmg *= 0.4;
    if (e.vulnTimer > 0) dmg *= 1.25;
    if (crit) dmg *= this.getCritMult();

    e.hp -= dmg;
    e.hitFlash = 0.11;
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else if (src === 'tether') this.tetherDamage += dmg;
    else {
      this.phoebeDamage += dmg * 0.5;
      this.phrolovaDamage += dmg * 0.5;
    }
    this.style.addAction('weapon', 3);
    if (this.settings.showDamageNumbers && (crit || this.rng.chance(0.5))) {
      this.particles.spawnDamage(e.x, e.y - 16, dmg, { crit, color: src === 'tether' ? '#fda4af' : crit ? '#ffdf4d' : '#fffdf5' });
    }
    this.audio.playHit(crit);
  }

  private damageBoss(b: BossEntity, rawDmg: number, src: 'phoebe' | 'phrolova' | 'tether' | 'duo', crit = false): void {
    let dmg = rawDmg;
    if (b.shield > 0) dmg *= 0.35;
    if (crit) dmg *= this.getCritMult();
    b.hp -= dmg;
    b.hitFlash = 0.1;
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else this.tetherDamage += dmg;
    if (this.settings.showDamageNumbers) {
      this.particles.spawnDamage(b.x + this.rng.range(-20, 20), b.y - 34, dmg, { crit, color: b.shield > 0 ? '#bae6fd' : crit ? '#ffdf4d' : '#fffdf5' });
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.phoebe.invulnTimer > 0 || this.overdriveActive || this.phoebe.slingshotTimer > 0) return;
    const hatLv = this.getRelicLv('giant_sunhat');
    if (hatLv > 0 && this.shieldCd <= 0) {
      this.shieldCd = 18;
      this.phoebe.invulnTimer = 0.7;
      this.triggerShieldBreakWave(this.phoebe.x, this.phoebe.y);
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 68, '草帽格挡!', { color: '#93c5fd', size: 22 });
      return;
    }

    const glassMult = 1 + this.getRelicLv('baton_rosin') * 0.25;
    const armor = this.getRelicLv('bbq_apron') * 3;
    const dmg = Math.max(3, Math.round(rawDmg * glassMult - armor));
    this.hp -= dmg;
    this.damageTaken += dmg;
    this.phoebe.invulnTimer = 0.72;
    this.phoebe.hitFlash = 0.25;
    this.combo = 0;
    const penalty = this.style.penalizeHit();
    this.shakeMag = Math.max(this.shakeMag, 9);
    this.audio.playPlayerHurt();
    this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 64, `-${dmg} (${penalty.prevRank}→${penalty.newRank})`, { crit: true, color: '#ff6b81', size: 22 });

    if (this.getRelicLv('earplugs') > 0) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if ((this.projectiles[i].owner === 'enemy' || this.projectiles[i].owner === 'boss') && Math.hypot(this.projectiles[i].x - this.phoebe.x, this.projectiles[i].y - this.phoebe.y) < 160) {
          this.projectiles.splice(i, 1);
        }
      }
    }

    if (this.hp <= 0) {
      if (this.reviveAvailable) {
        this.reviveAvailable = false;
        this.reviveUsed = true;
        this.hp = Math.round(this.maxHp * 0.75);
        this.phoebe.invulnTimer = 2.0;
        this.banter.triggerPair(5, 4, BANTER_LINES.revive[0], 3.8, 1.8);
      } else {
        this.hp = 0;
        this.finishRun(false);
      }
    }
  }

  private updatePickups(dt: number): void {
    const magnetR = 135 * (1 + this.getRelicLv('magnet_fork') * 0.6);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dx = this.phoebe.x - pk.x;
      const dy = this.phoebe.y - pk.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < magnetR || pk.magnetized) {
        pk.magnetized = true;
        pk.vx = (dx / d) * 480;
        pk.vy = (dy / d) * 480;
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (d < 34) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: PickupEntity): void {
    if (pk.kind === 'xp') {
      this.xp += pk.value;
      this.xpCombo++;
      this.xpComboReset = 0.65;
      this.audio.playXp(this.xpCombo);
      if (this.xp >= this.xpNext) this.levelUp();
    } else if (pk.kind === 'relic_orb') {
      this.levelUp();
    } else if (pk.kind === 'ticket') {
      this.runTickets += pk.value;
      this.audio.playPickup('ticket');
    } else if (pk.kind === 'skewer') {
      const redCut = this.getRelicLv('red_ribbon') > 0 ? 0 : this.getRelicLv('picnic_thermos') > 0 ? 0.65 : 1;
      const heal = Math.round(20 * redCut);
      if (heal > 0) this.hp = Math.min(this.maxHp, this.hp + heal);
      this.addHyper(22);
      this.audio.playPickup('skewer');
    } else if (pk.kind === 'chili') {
      this.phoebe.speedBoostTimer = 5.0;
      this.addHyper(30);
      this.audio.playPickup('chili');
    } else if (pk.kind === 'charred') {
      this.charredCount++;
      this.phoebe.charredDizzyTimer = 2.4;
      this.audio.playPickup('charred');
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI * 2) / 16;
        this.projectiles.push({ id: this.nextEntityId++, owner: 'phoebe', kind: 'flame_breath', x: this.phoebe.x, y: this.phoebe.y - 16, vx: Math.cos(a) * 410, vy: Math.sin(a) * 410, radius: 18, damage: 34 + this.level * 6, critChance: 0.25, pierce: 3, bouncesLeft: 0, life: 1.0, maxLife: 1.0, rot: 0, rotSpeed: 0, color: '#f97316', hitIds: new Set() });
      }
    }
  }

  private levelUp(): void {
    this.xp = Math.max(0, this.xp - this.xpNext);
    this.level++;
    this.xpNext = Math.round(48 + this.level * 24 + Math.pow(this.level, 1.4) * 7);
    this.rerollCount = 0;
    this.audio.playLevelUp();
    this.audio.pause();
    this.banter.triggerPair(0, 0, BANTER_LINES.levelUp[0], 2.5, 0.4);
    this.upgradeChoices = this.rollUpgradeChoices();
    this.phase = 'levelup';
    this.emitHud();
  }

  private rollUpgradeChoices(): UpgradeChoice[] {
    const locked = this.upgradeChoices.filter((c) => this.lockedChoiceIds.has(c.id));
    const candidates: UpgradeChoice[] = [];
    for (const wid of ALL_WEAPON_IDS) {
      const def = WEAPONS[wid];
      const curLv = this.getWeaponLv(wid);
      if (curLv >= def.maxLevel) continue;
      const partnerLv = this.getWeaponLv(def.partnerWeapon);
      candidates.push({
        id: `w_${wid}`,
        kind: 'weapon',
        itemId: wid,
        name: def.name,
        owner: def.owner,
        level: curLv + 1,
        maxLevel: def.maxLevel,
        icon: def.icon,
        tag: def.tag,
        description: def.levelDescs[curLv],
        flavor: def.flavor,
        evolutionHint: partnerLv > 0 ? `羁绊已就绪 → 【${EVOLUTIONS[def.evolutionId].name}】` : `搭配 ${WEAPONS[def.partnerWeapon].name} 进化`,
      });
    }
    for (const rid of ALL_RELIC_IDS) {
      const def = RELICS[rid];
      const curLv = this.getRelicLv(rid);
      if (curLv >= def.maxLevel) continue;
      candidates.push({
        id: `r_${rid}`,
        kind: 'relic',
        itemId: rid,
        name: def.name,
        owner: def.owner,
        level: curLv + 1,
        maxLevel: def.maxLevel,
        icon: def.icon,
        tag: def.tag,
        description: def.description,
        tradeoff: def.tradeoff,
        flavor: def.flavor,
      });
    }
    const result: UpgradeChoice[] = [...locked.map((c) => ({ ...c, locked: true }))];
    const pool = candidates.filter((c) => !this.lockedChoiceIds.has(c.id));
    this.rng.shuffle(pool);
    for (const item of pool) {
      if (result.length >= 3) break;
      result.push(item);
    }
    while (result.length < 3) {
      result.push({ id: `snack_${result.length}`, kind: 'snack', itemId: 'heal_skewer', name: '豪华秘制大烤串', owner: 'common', level: 1, maxLevel: 1, icon: '🍢', tag: '补给', description: '恢复 45 HP 并充能 35% 双人槽', flavor: '趁热吃串！' });
    }
    return result;
  }

  toggleLockChoice(choiceId: string): void {
    if (this.lockedChoiceIds.has(choiceId)) this.lockedChoiceIds.delete(choiceId);
    else this.lockedChoiceIds.add(choiceId);
    this.upgradeChoices = this.upgradeChoices.map((c) => ({ ...c, locked: this.lockedChoiceIds.has(c.id) }));
    this.emitHud();
  }

  rerollChoices(): void {
    if (this.phase !== 'levelup') return;
    const cost = this.getRerollCost();
    if (this.metaSave.tickets + this.runTickets < cost) return;
    if (this.runTickets >= cost) this.runTickets -= cost;
    else {
      const rem = cost - this.runTickets;
      this.runTickets = 0;
      this.metaSave = { ...this.metaSave, tickets: Math.max(0, this.metaSave.tickets - rem) };
      saveMetaSave(this.metaSave);
    }
    this.rerollCount++;
    this.upgradeChoices = this.rollUpgradeChoices();
    this.emitHud();
  }

  selectUpgrade(choiceId: string): void {
    const choice = this.upgradeChoices.find((c) => c.id === choiceId);
    if (!choice) return;
    this.lockedChoiceIds.delete(choiceId);
    if (choice.kind === 'weapon') {
      const wid = choice.itemId as WeaponId;
      this.weapons.set(wid, (this.weapons.get(wid) ?? 0) + 1);
      if (wid === 'roast_skewer') this.rebuildOrbitSkewers();
      this.checkEvolutions();
    } else if (choice.kind === 'relic') {
      const rid = choice.itemId as RelicId;
      this.relics.set(rid, (this.relics.get(rid) ?? 0) + 1);
      if (rid === 'bbq_apron') {
        this.maxHp += 45;
        this.hp += 45;
      } else if (rid === 'taut_string') {
        this.maxHp = Math.max(40, Math.round(this.maxHp * 0.8));
        this.hp = Math.min(this.hp, this.maxHp);
      } else if (rid === 'earplugs') {
        this.maxHp = Math.max(40, Math.round(this.maxHp * 0.9));
        this.hp = Math.min(this.hp, this.maxHp);
      } else if (rid === 'half_skewer') {
        this.reviveAvailable = true;
      }
    } else {
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.addHyper(35);
      this.addConductor(35);
    }
    this.phase = 'playing';
    this.audio.resume();
    this.input.clearPending();
    this.emitHud();
  }

  private checkEvolutions(): void {
    for (const evo of Object.values(EVOLUTIONS)) {
      if (this.evolutions.has(evo.id)) continue;
      const lvA = this.getWeaponLv(evo.weaponA);
      const lvB = this.getWeaponLv(evo.weaponB);
      if (lvA > 0 && lvB > 0 && (lvA >= 5 || lvB >= 5)) {
        this.evolutions.add(evo.id);
        this.lastEvolutionToast = { id: evo.id, name: evo.name, subtitle: evo.subtitle, ttl: 4.5, maxTtl: 4.5 };
        this.audio.playEvolution();
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const r = this.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) this.shockwaves.splice(i, 1);
      else r.radius = r.maxRadius * (1 - Math.pow(r.life / r.maxLife, 3));
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      this.lasers[i].life -= dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }
    for (let i = this.overheadBubbles.length - 1; i >= 0; i--) {
      this.overheadBubbles[i].life -= dt;
      if (this.overheadBubbles[i].life <= 0) this.overheadBubbles.splice(i, 1);
    }
  }

  private findNearestEnemy(x: number, y: number, maxDist: number): EnemyEntity | null {
    const list = this.enemyHash.queryCircle(x, y, maxDist, this.queryBuf);
    let best: EnemyEntity | null = null;
    let bestD = maxDist * maxDist;
    for (const e of list) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findPriorityEnemy(x: number, y: number, maxDist: number): EnemyEntity | null {
    const list = this.enemyHash.queryCircle(x, y, maxDist, this.queryBuf);
    const buffer = list.find((e) => e.kind === 'tuba_buffer' || e.kind === 'offkey_sniper');
    return buffer ?? this.findNearestEnemy(x, y, maxDist);
  }

  private finishRun(victory: boolean): void {
    this.audio.stop();
    if (victory) this.audio.playVictory();
    else this.audio.playGameOver();
    const totalBeats = this.perfectCount + this.goodCount + this.missCount;
    const perfectRate = totalBeats > 0 ? Math.round((this.perfectCount / totalBeats) * 100) : 0;
    const diffMult = DIFFICULTY_DEFS[this.difficulty].ticketMult;
    const ticketsEarned = Math.round((this.runTickets + this.timeSec / 12 + (victory ? 150 : 0)) * diffMult);
    const despairEmblem = victory && this.difficulty === 'despair';

    const title = despairEmblem
      ? '终末绝望·金色legend双排'
      : this.style.bestRank === 'SSS'
        ? 'SSS 动作之神与她的琴弦'
        : this.parryCount >= 8
          ? '铁壁弹反歌姬'
          : this.lassoCount >= 5
            ? '画圈收网大厨'
            : victory
              ? '没头脑与不高兴传奇拍档'
              : '努力营业的草地乐队';

    const summary: RunSummary = {
      victory,
      endless: this.isEndless,
      seed: this.currentSeed,
      mode: this.mode,
      difficulty: this.difficulty,
      survivalSec: Math.round(this.timeSec),
      level: this.level,
      kills: this.kills,
      ticketsEarned,
      perfectCount: this.perfectCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      maxCombo: this.maxCombo,
      perfectRate,
      bestStyleRank: this.style.bestRank,
      lassoCount: this.lassoCount,
      slingshotHits: this.slingshotHits,
      parryCount: this.parryCount,
      executeCount: this.executeCount,
      perfectDodges: this.perfectDodges,
      captureClears: this.captureClears,
      phoebeDamage: Math.round(this.phoebeDamage),
      phrolovaDamage: Math.round(this.phrolovaDamage),
      tetherDamage: Math.round(this.tetherDamage),
      weapons: Array.from(this.weapons.entries()).map(([id, level]) => ({ id, level })),
      evolutions: Array.from(this.evolutions.values()),
      relics: Array.from(this.relics.entries()).map(([id, level]) => ({ id, level })),
      defeatedBosses: [...this.defeatedBosses],
      yankCount: this.yankCount,
      charredCount: this.charredCount,
      overdriveCount: this.overdriveCount,
      reviveUsed: this.reviveUsed,
      title,
      commentary: `“华丽度 ${this.style.bestRank} · 画圈 ${this.lassoCount} 次 · 弹反 ${this.parryCount} 次 · 弹弓 ${this.slingshotHits} 击！”`,
      phoebeEmote: victory ? 1 : this.style.bestRank === 'S' || this.style.bestRank === 'SSS' ? 4 : 5,
      phrolovaEmote: despairEmblem ? 4 : victory ? 2 : 5,
      damageTaken: this.damageTaken,
      isDailyChallenge: this.isDailyChallenge,
      despairEmblem,
    };
    this.summary = summary;
    this.metaSave = applyRunToMeta(this.metaSave, summary);
    this.phase = victory ? 'victory' : 'gameover';
    this.emitHud();
  }

  private buildRadarDots(): RadarDot[] {
    const dots: RadarDot[] = [{ nx: this.phoebe.x / WORLD_W, ny: this.phoebe.y / WORLD_H, kind: 'player' }];
    if (this.boss) dots.push({ nx: this.boss.x / WORLD_W, ny: this.boss.y / WORLD_H, kind: 'boss' });
    if (this.captureEvent) dots.push({ nx: this.captureEvent.x / WORLD_W, ny: this.captureEvent.y / WORLD_H, kind: 'capture' });
    for (const ob of this.obstacles) {
      if (!ob.broken && ob.kind === 'barrel' && ob.minStage <= this.biomeStage) {
        dots.push({ nx: ob.x / WORLD_W, ny: ob.y / WORLD_H, kind: 'barrel' });
      }
    }
    if (this.biomeStage === 3) {
      for (const sp of this.spotlights) dots.push({ nx: sp.x / WORLD_W, ny: sp.y / WORLD_H, kind: 'spotlight', r: sp.radius / WORLD_W });
    }
    let normalCount = 0;
    for (const e of this.enemies) {
      if (e.elite) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'elite' });
      else if (normalCount < 24) {
        dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'enemy' });
        normalCount++;
      }
    }
    return dots;
  }

  private render(_frameDt: number): void {
    if (!this.renderer) return;
    const shakeX = this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const mp = this.input.getMouseScreenPos();

    this.renderer.render(
      this.ctx,
      {
        timeSec: this.timeSec,
        biomeStage: this.biomeStage,
        arenaRingRadius: this.arenaRingRadius,
        arenaRingActive: this.arenaRingActive,
        beatFloat: this.audio.getBeatFloat(),
        beatPhase: this.audio.getBeatPhase(),
        beatIndex: this.audio.getBeatIndexInBar(),
        anyBeatUnlocked: this.overdriveActive || this.getRelicLv('sheet_music_stand') > 0,
        camX: this.camX,
        camY: this.camY,
        shakeX,
        shakeY,
        viewW: this.viewW,
        viewH: this.viewH,
        phoebe: this.phoebe,
        phoebeAnim: this.lastPhoebeAnim,
        phrolova: this.phrolova,
        phrolovaAnim: this.lastPhrolovaAnim,
        tetherState: this.tether.state,
        tetherDist: this.tether.dist,
        tetherVibAmp: this.tether.vibAmp,
        tetherVibPhase: this.tether.vibPhase,
        tetherLaserMode: this.evolutions.has('duet_resonator'),
        slingshotChargeRatio: this.slingshotChargeRatio,
        overdriveActive: this.overdriveActive,
        overdriveRatio: this.overdriveDuration > 0 ? this.overdriveRemaining / this.overdriveDuration : 0,
        hyperRatio: this.hyper / 100,
        conductorRatio: this.conductor / 100,
        shieldReady: this.getRelicLv('giant_sunhat') > 0 && this.shieldCd <= 0,
        inSpotlight: this.inSpotlight,
        props: this.props,
        obstacles: this.obstacles,
        picnicPads: this.picnicPads,
        grillVents: this.grillVents,
        spotlights: this.spotlights,
        captureEvent: this.captureEvent,
        lassoTrail: this.lassoTrail,
        lassoFlashes: this.lassoFlashes,
        groundZones: this.groundZones,
        enemies: this.enemies,
        boss: this.boss,
        projectiles: this.projectiles,
        orbitSkewers: this.orbitSkewers,
        pickups: this.pickups,
        shockwaves: this.shockwaves,
        lasers: this.lasers,
        overheadBubbles: this.overheadBubbles,
        mouseWorldX: mp.x + this.camX,
        mouseWorldY: mp.y + this.camY,
        showCursorReticle: this.phase === 'playing',
        isPlaying: this.phase === 'playing',
      },
      this.particles
    );
  }

  private emitHud(): void {
    const hatLv = this.getRelicLv('giant_sunhat');
    const styleTier = this.style.getTier();
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      biomeStage: this.biomeStage,
      biomeName: BIOME_DEFS[this.biomeStage].name,
      seed: this.currentSeed,
      timeSec: this.timeSec,
      maxTimeSec: RUN_DURATION_SEC,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      shieldReady: hatLv > 0 && this.shieldCd <= 0,
      shieldCdRatio: hatLv > 0 ? clamp(1 - this.shieldCd / 18, 0, 1) : 0,
      xp: this.xp,
      xpNext: this.xpNext,
      level: this.level,
      kills: this.kills,
      tickets: this.runTickets,
      dashCdRatio: clamp(1 - this.phoebe.dashCooldown / 1.05, 0, 1),
      hyper: Math.round(this.hyper),
      conductor: Math.round(this.conductor),
      overdriveActive: this.overdriveActive,
      overdriveRemaining: this.overdriveRemaining,
      overdriveDuration: this.overdriveDuration,
      tetherDist: Math.round(this.tether.dist),
      tetherState: this.tether.state,
      slingshotCharge: this.slingshotChargeRatio,
      styleRank: this.style.rank,
      styleProgress: this.style.getProgressRatio(),
      styleFresh: this.style.lastFresh,
      styleLabel: styleTier.label,
      inSpotlight: this.inSpotlight,
      onPicnicPad: this.onPicnicPad,
      combo: this.combo,
      perfectCount: this.perfectCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      parryCount: this.parryCount,
      lassoCount: this.lassoCount,
      executeCount: this.executeCount,
      beatPhase: this.audio.getBeatPhase(),
      beatIndex: this.audio.getBeatIndexInBar(),
      anyBeatUnlocked: this.overdriveActive || this.getRelicLv('sheet_music_stand') > 0,
      lastJudgment: this.lastJudgment ? { kind: this.lastJudgment.kind, id: this.lastJudgment.id, text: this.lastJudgment.text } : null,
      phoebeEmote: this.banter.phoebeEmote,
      phoebeEmoteTick: this.banter.phoebeEmoteTick,
      phrolovaEmote: this.banter.phrolovaEmote,
      phrolovaEmoteTick: this.banter.phrolovaEmoteTick,
      phoebeBanter: this.banter.phoebeBanter ? { ...this.banter.phoebeBanter } : null,
      phrolovaBanter: this.banter.phrolovaBanter ? { ...this.banter.phrolovaBanter } : null,
      weapons: Array.from(this.weapons.entries()).map(([id, level]) => ({ id, level })),
      evolutions: Array.from(this.evolutions.values()),
      relics: Array.from(this.relics.entries()).map(([id, level]) => ({ id, level })),
      activeBoss: this.boss ? { kind: this.boss.kind, name: this.boss.name, hp: Math.max(0, Math.round(this.boss.hp)), maxHp: this.boss.maxHp, shield: Math.round(this.boss.shield), maxShield: this.boss.maxShield, phase: this.boss.phase } : null,
      bossBanner: this.lastBossBanner ? { ...this.lastBossBanner } : null,
      biomeBanner: this.lastBiomeBanner ? { ...this.lastBiomeBanner } : null,
      captureEvent: this.captureEvent ? { name: this.captureEvent.name, progress: Math.min(1, this.captureEvent.progressSec / this.captureEvent.requiredSec), timeLeft: Math.max(0, this.captureEvent.lifeSec), inside: this.captureEvent.inside } : null,
      evolutionToast: this.lastEvolutionToast ? { ...this.lastEvolutionToast } : null,
      radarDots: this.buildRadarDots(),
      arenaRingRatio: this.arenaRingActive ? clamp(this.arenaRingRadius / 1400, 0, 1) : 1,
      rerollCost: this.getRerollCost(),
      totalMetaTickets: this.metaSave.tickets + this.runTickets,
      upgradeChoices: this.upgradeChoices,
      lockedChoiceIds: Array.from(this.lockedChoiceIds.values()),
      summary: this.summary,
      isEndless: this.isEndless,
    });
  }
}
