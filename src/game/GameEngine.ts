import { loadGameAssets, type LoadedAssets } from '../engine/AssetLoader';
import { AudioBeatEngine } from '../engine/AudioBeatEngine';
import { CameraDirector } from '../engine/CameraDirector';
import { GameLoop } from '../engine/GameLoop';
import { InputManager } from '../engine/InputManager';
import { ParticleSystem } from '../engine/ParticleSystem';
import { SeededRNG, getDailySeed } from '../engine/SeededRNG';
import { SpatialHash } from '../engine/SpatialHash';
import { SpriteAnimator, type SpriteAnimState } from '../engine/SpriteAnimator';
import { VFXEngine } from '../engine/VFXEngine';
import { BANTER_LINES, BanterSystem, EMOTE_CATALOG } from './BanterSystem';
import { DirectorSystem } from './DirectorSystem';
import {
  BAD_ROLL_ROASTS,
  DOUBLE_CRIT_CHEERS,
  ECHO_DEFS,
  SONATA_DEFS,
  STAT_LABELS,
  computeSonataBonuses,
  createStarterEchoes,
  fuseEchoesToNew,
  rollEchoInstance,
  smartAutoEquip,
  totalEchoCost,
  tuneEchoInstance,
} from './EchoSystem';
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
import { SKIN_DEFS, computeDataBank, evaluateNewAchievements } from './GachaDataBank';
import { applyRunToMeta, loadMetaSave, loadSettings, recordDiscoveredEcho, saveMetaSave, saveSettings } from './MetaStorage';
import {
  ModeController,
  TOWER_AFFIXES,
  calcCrisisStars,
  createHologramPresetEchoes,
  type HologramConfig,
} from './ModeController';
import { Renderer } from './Renderer';
import { StyleSystem } from './StyleSystem';
import { TetherPhysics } from './TetherPhysics';
import { ALL_METAPHOR_IDS, BOSS_ECHO_META, METAPHOR_DEFS } from './UpgradePool';
import {
  BIOME_DEFS,
  DIFFICULTY_DEFS,
  DODGE_WINDOW_SEC,
  MAX_ECHO_COST,
  MAX_ECHO_SLOTS,
  MIRROR_RING_RADIUS,
  PARRY_WINDOW_SEC,
  RUN_DURATION_SEC,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BiomeBanner,
  type BiomeStage,
  type BossBanner,
  type CharacterId,
  type ConcertoSplash,
  type DifficultyId,
  type DpsSample,
  type EchoId,
  type EchoInstance,
  type EchoToast,
  type ElementType,
  type EmoteIndex,
  type GameMode,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type MetaSave,
  type PhoebeStance,
  type PhrolovaNoteType,
  type RadarDot,
  type RunSummary,
  type UpgradeChoice,
  type UpgradeMetaphorId,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function distToSegSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: LoadedAssets | null = null;
  private renderer: Renderer | null = null;
  private readonly input = new InputManager();
  public readonly audio = new AudioBeatEngine();
  private readonly particles = new ParticleSystem(WORLD_W, WORLD_H);
  private readonly vfx = new VFXEngine();
  private readonly camera = new CameraDirector();
  private readonly enemyHash = new SpatialHash<EchoEnemyEntity>(112);
  private readonly queryBuf: EchoEnemyEntity[] = [];
  private readonly director = new DirectorSystem();
  private readonly modeCtrl = new ModeController();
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

  // Dual leaders
  private leader: CharacterId = 'phoebe';
  private phoebe: CharacterEntity = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
  private phrolova: CharacterEntity = this.makeHero('phrolova', WORLD_W / 2 + 58, WORLD_H / 2 + 12);

  // Phoebe Resonance Circuit
  private phoebePrayer = 60;
  private phoebeFervor = 120;
  private phoebeStance: PhoebeStance = 'none';
  private phoebeSkillCd = 0;
  private phoebeLibCd = 0;
  private phoebeLibMaxCd = 16;
  private phoebeCombo = 0;
  private phoebeHeavyReady = false;
  private mirrorRings: MirrorRingEntity[] = [];
  private phoebeGliding = false;
  private phoebeStamina = 100;
  private aegisCooldown = 0;

  // Phrolova Resonance Circuit
  private phrolovaNotes: PhrolovaNoteType[] = [];
  private phrolovaAftersound = 0;
  private phrolovaReincarnation = false;
  private phrolovaTuned = false;
  private phrolovaCombo = 0;
  private phrolovaSkillCd = 0;
  private phrolovaLibCd = 0;
  private hecatePhantom: HecatePhantomEntity | null = null;
  private hecateExtendedSec = 0;
  private lilyNodes: LilyNode[] = [];
  private forceAllMetamorph = false;

  // Arena Grapple (`T`)
  private grappleAnchors: GrappleAnchor[] = [];
  private grappleState: GrappleState | null = null;
  private grappleCooldown = 0;

  // Shared WuWa Combat Systems
  private concerto = 0;
  private attackCd = 0;
  private partnerAutoCd = 0.8;
  private dodgeCounterTimer = 0;
  private timeFreezeTimer = 0;
  private liberationSlowTimer = 0;
  private deathShakeTimer = 0;
  private introAtkBuffTimer = 0; // Moonlit Clouds 5pc / Midnight Veil 5pc buff!
  // Tutorial & Onboarding World-Space Prompts
  private tutorialSteps: boolean[] = [false, false, false, false, false];
  private tutorialGlideSec = 0;
  private tutorialMirrorPlaced = false;
  private tutorialHeavyDone = false;
  private tutorialPhrolovaSwitched = false;
  private tutorialAbsorbed = false;
  private tutorialDummyId: number | null = null;
  private tutorialCompleteTimer = 0;
  private parryHintsShown = 0;
  private seenParryEnemyIds = new Set<number>();
  private introAtkBuffMult = 1;
  private prismShieldTimer = 0;
  private hoartoiseArmorTimer = 0;

  // Echo Inventory & 12-COST Loadout
  private echoInventory: EchoInstance[] = [];
  private equippedEchoes: EchoInstance[] = [];
  private echoSkillCd = 0;
  private echoSkillMaxCd = 8;
  private echoDrops: FloatingEchoDrop[] = [];
  private tuners = 3;
  private lastTuneFeedback: { id: number; kind: 'double_crit' | 'bad' | 'normal'; text: string } | null = null;
  private tuneFeedbackId = 1;
  private baseMaxHp = 145;

  // Intermission Skewer Rest Station (2:00 / 4:00)
  private intermissionActive = false;
  private intermissionSec = 0;
  private intermissionNextStage: BiomeStage = 2;
  private forceGoldNextLevelUp = false;
  // v3.1 Milestone 4: Arena bounds, bleed tick, Training DPS dummy
  private arenaHalfW = 1290;
  private arenaHalfH = 1290;
  private bleedTickCd = 1.0;
  private dummyId: number | null = null;
  private dummyDmgLog: Array<{ t: number; dmg: number }> = [];
  private dummyPeakDps = 0;
  private dummyTotalDmg = 0;
  private pendingDoorReward: 'tune' | 'metamorph' | 'skewer' | null = null;
  private pickedMetamorphIds: UpgradeMetaphorId[] = [];

  // Arena & Entities
  private obstacles: ArenaObstacle[] = [];
  private picnicPads: PicnicPad[] = [];
  private fissures: FissureVent[] = [];
  private spotlights: Spotlight[] = [];
  private enemies: EchoEnemyEntity[] = [];
  private boss: EchoEnemyEntity | null = null;
  private groundZones: GroundZone[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private lasers: LaserBeam[] = [];
  private overheadBubbles: OverheadEmoteBubble[] = [];
  private arenaRingRadius = 1500;
  private arenaRingActive = false;
  private arenaRingTickCd = 0;
  private inSpotlight = false;

  // Progression & Stats
  private timeSec = 0;
  private hp = 140;
  private maxHp = 140;
  private xp = 0;
  private xpNext = 55;
  private level = 1;
  private kills = 0;
  private runTickets = 0;
  private combo = 0;
  private parryCount = 0;
  private staggerCount = 0;
  private perfectDodges = 0;
  private concertoSwitches = 0;
  private echoCasts = 0;
  private echoesAbsorbed = 0;
  private shinyAbsorbed = 0;
  private redMobsKilled = 0;
  private phoebeDamage = 0;
  private phrolovaDamage = 0;
  private hecateDamage = 0;
  private echoDamage = 0;
  private reactionDamage = 0;
  private parryAttempts = 0;
  private dpsSamples: DpsSample[] = [];
  private dpsBucketDmg = 0;
  private dpsSampleTimer = 0;
  private peakDps = 0;
  private pendingDpsMarker: 'lib' | 'boss' | undefined = undefined;
  private defeatedBosses: Array<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'> = [];
  private metaphors = new Map<UpgradeMetaphorId, number>();
  private upgradeChoices: UpgradeChoice[] = [];

  // UI Toasts
  private lastJudgment: { id: number; text: string; color: string; ttl: number } | null = null;
  private judgeId = 1;
  private bossBanner: BossBanner | null = null;
  private biomeBanner: BiomeBanner | null = null;
  private concertoSplash: ConcertoSplash | null = null;
  private echoToast: EchoToast | null = null;
  private summary: RunSummary | null = null;
  private nextEntityId = 200000;
  private camX = WORLD_W / 2 - 640;
  private camY = WORLD_H / 2 - 360;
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

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void, onAssetsReady?: (assets: LoadedAssets) => void) {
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
    const layout = this.director.generateArenaLayout();
    this.obstacles = layout.obstacles;
    this.picnicPads = layout.picnicPads;
    this.fissures = layout.fissures;
    this.spotlights = layout.spotlights;
    this.grappleAnchors = layout.grappleAnchors;
  }

  async init(): Promise<void> {
    const assets = await loadGameAssets();
    if (this.disposed) return;
    this.assets = assets;
    this.renderer = new Renderer(assets);
    this.onAssetsReady?.(assets);
    this.loop = new GameLoop((dt) => this.fixedUpdate(dt), () => this.render());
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

  getLoadedAssets(): LoadedAssets | null { return this.assets; }
  getInput(): InputManager { return this.input; }
  private getShakeDomTargets(): Array<HTMLElement | null> { return [this.canvas, this.canvas.parentElement]; }
  public resetCamera(): void {
    this.deathShakeTimer = 0;
    this.camera.reset(this.getShakeDomTargets());
  }
  updateSettings(next: GameSettings): void { this.settings = { ...next }; saveSettings(this.settings); this.audio.setSettings(this.settings); this.emitHud(); }
  setMetaSave(next: MetaSave): void { this.metaSave = next; saveMetaSave(next); this.emitHud(); }

  private makeHero(id: CharacterId, x: number, y: number): CharacterEntity {
    return { id, x, y, vx: 0, vy: 0, radius: 22, dodgeTimer: 0, dodgeCooldown: 0, dodgeDirX: 1, dodgeDirY: 0, invulnTimer: 0, hitFlash: 0, afterimages: [] };
  }

  private getActiveLeader(): CharacterEntity { return this.leader === 'phoebe' ? this.phoebe : this.phrolova; }
  private getPartner(): CharacterEntity { return this.leader === 'phoebe' ? this.phrolova : this.phoebe; }
  private getMetaphorLv(id: UpgradeMetaphorId): number { return this.metaphors.get(id) ?? 0; }

  startRun(
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId = 'inferno',
    initialStage: BiomeStage = 1,
    forceAllMetamorph = false,
    debugFlags?: { richTune?: boolean; startInRest?: boolean; hologram?: HologramConfig }
  ): void {
    this.resetGameSession(seed, mode, difficulty, initialStage, forceAllMetamorph, debugFlags);
  }

  /**
   * Centralized lifecycle reset for ALL 4 modes — strictly wipes enemies, projectiles,
   * zones, particles, VFX, camera, crisis modifiers, training cheats, timers & dummy DPS.
   */
  public resetGameSession(
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId = 'inferno',
    initialStage: BiomeStage = 1,
    forceAllMetamorph = false,
    debugFlags?: { richTune?: boolean; startInRest?: boolean; hologram?: HologramConfig }
  ): void {
    this.audio.unlock();
    this.audio.stop();
    const rich = Boolean(debugFlags?.richTune || debugFlags?.startInRest);
    this.forceAllMetamorph = forceAllMetamorph;
    this.forceGoldNextLevelUp = false;
    this.currentSeed = seed.trim().toUpperCase() || getDailySeed();
    this.mode = mode;
    this.difficulty = mode === 'hologram_rush' ? 'hologram' : difficulty;
    this.biomeStage = mode === 'hologram_rush' ? 3 : initialStage;
    this.isEndless = mode === 'endless';
    this.rng = new SeededRNG(this.currentSeed);
    this.director.reset();
    this.modeCtrl.reset();
    this.tether.reset();
    this.banter.reset();
    this.style.reset();
    this.particles.clear();
    this.vfx.clear();
    this.deathShakeTimer = 0;
    this.camera.reset(this.getShakeDomTargets());
    this.rebuildArena();

    this.arenaHalfW = mode === 'tower' ? 680 : mode === 'tutorial' ? 580 : 1290;
    this.arenaHalfH = mode === 'tower' ? 680 : mode === 'tutorial' ? 480 : 1290;
    this.tutorialSteps = [false, false, false, false, false];
    this.tutorialGlideSec = 0;
    this.tutorialMirrorPlaced = false;
    this.tutorialHeavyDone = false;
    this.tutorialPhrolovaSwitched = false;
    this.tutorialAbsorbed = false;
    this.tutorialDummyId = null;
    this.tutorialCompleteTimer = 0;
    this.parryHintsShown = 0;
    this.seenParryEnemyIds.clear();
    this.bleedTickCd = 1.0;
    this.dummyId = null;
    this.dummyDmgLog = [];
    this.dummyPeakDps = 0;
    this.dummyTotalDmg = 0;
    this.pendingDoorReward = null;
    this.pickedMetamorphIds = [];

    if (mode === 'hologram_rush' && debugFlags?.hologram) {
      debugFlags.hologram.crisisIds.forEach((id) => this.modeCtrl.activeCrisis.add(id));
      this.pickedMetamorphIds = [...debugFlags.hologram.metamorphIds];
    }

    this.leader = 'phoebe';
    this.phoebe = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
    this.phrolova = this.makeHero('phrolova', WORLD_W / 2 + 56, WORLD_H / 2 + 12);

    // Starter Phoebe/Phrolova circuits
    this.phoebePrayer = 100; // Start ready to try both stances right away!
    this.phoebeFervor = 120;
    this.phoebeStance = 'absolution';
    this.phoebeSkillCd = 0;
    this.phoebeLibCd = 0;
    this.phoebeCombo = 0;
    this.phoebeHeavyReady = true;
    this.mirrorRings = [];
    this.phoebeGliding = false;
    this.phoebeStamina = 100;
    this.aegisCooldown = 0;
    this.grappleState = null;
    this.grappleCooldown = 0;
    this.lilyNodes = [];
    this.hecateExtendedSec = 0;

    this.phrolovaNotes = [];
    this.phrolovaAftersound = 0;
    this.phrolovaReincarnation = false;
    this.phrolovaTuned = false;
    this.phrolovaCombo = 0;
    this.phrolovaSkillCd = 0;
    this.phrolovaLibCd = 0;
    this.hecatePhantom = null;

    // Starter Echoes + Data Bank Lv starter bonus tuners!
    const db = computeDataBank(this.metaSave);
    this.echoInventory = mode === 'hologram_rush' ? createHologramPresetEchoes() : createStarterEchoes(rich || mode === 'training');
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillCd = 0;
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown;
    this.echoDrops = [];
    this.tuners = (rich || mode === 'training' ? 20 : 3) + db.starterBonusTuners + this.metaSave.bonusTuners;
    if (!rich && mode !== 'training' && this.metaSave.bonusTuners > 0) {
      this.metaSave = { ...this.metaSave, bonusTuners: 0 };
      saveMetaSave(this.metaSave);
    }
    this.lastTuneFeedback = null;
    this.intermissionActive = false;
    this.intermissionSec = 0;
    this.intermissionNextStage = 2;

    this.enemies = [];
    this.boss = null;
    this.groundZones = [];
    this.projectiles = [];
    this.pickups = [];
    this.shockwaves = [];
    this.lasers = [];
    this.overheadBubbles = [];
    this.concerto = 55;
    this.attackCd = 0;
    this.dodgeCounterTimer = 0;
    this.timeFreezeTimer = 0;
    this.liberationSlowTimer = 0;
    this.deathShakeTimer = 0;
    this.introAtkBuffTimer = 0;
    this.introAtkBuffMult = 1;
    this.prismShieldTimer = 0;
    this.hoartoiseArmorTimer = 0;
    this.arenaRingActive = false;
    this.arenaRingRadius = 1480;

    this.timeSec = 0;
    this.baseMaxHp = 145 + this.metaSave.upgrades.maxHp * 18;
    this.maxHp = this.baseMaxHp;
    this.hp = this.maxHp;
    this.syncMaxHpFromEchoes();
    this.xp = 0;
    this.xpNext = 52;
    this.level = 1;
    this.kills = 0;
    this.runTickets = rich ? 240 : 0;
    this.combo = 0;
    this.parryCount = 0;
    this.staggerCount = 0;
    this.perfectDodges = 0;
    this.concertoSwitches = 0;
    this.echoCasts = 0;
    this.echoesAbsorbed = 0;
    this.shinyAbsorbed = 0;
    this.redMobsKilled = 0;
    this.phoebeDamage = 0;
    this.phrolovaDamage = 0;
    this.hecateDamage = 0;
    this.echoDamage = 0;
    this.reactionDamage = 0;
    this.parryAttempts = 0;
    this.dpsSamples = [];
    this.dpsBucketDmg = 0;
    this.dpsSampleTimer = 0;
    this.peakDps = 0;
    this.pendingDpsMarker = undefined;
    this.defeatedBosses = [];
    this.metaphors.clear();
    for (const mid of this.pickedMetamorphIds) {
      this.metaphors.set(mid, 1);
    }
    this.upgradeChoices = [];
    this.lastJudgment = null;
    this.bossBanner = null;
    this.biomeBanner = initialStage > 1 && mode !== 'hologram_rush' && mode !== 'tower' ? { stage: initialStage, ...BIOME_DEFS[initialStage], ttl: 3.2, maxTtl: 3.2 } : null;
    this.concertoSplash = null;
    this.echoToast = null;
    this.summary = null;

    if (mode === 'hologram_rush') {
      this.spawnBossRushWave(0);
    } else if (mode === 'tower') {
      this.startTowerFloor(1);
    } else if (mode === 'training') {
      this.summonOrResetDummy();
    } else if (mode === 'tutorial') {
      this.concerto = 100; // Allow immediate Tab concerto switch practice!
      this.grappleAnchors = [
        { id: this.nextEntityId++, x: WORLD_W / 2 + 270, y: WORLD_H / 2 - 190 },
        { id: this.nextEntityId++, x: WORLD_W / 2 - 270, y: WORLD_H / 2 - 190 },
        { id: this.nextEntityId++, x: WORLD_W / 2 + 280, y: WORLD_H / 2 + 190 },
      ];
      this.spawnTutorialDummy();
    } else {
      // Immediate exciting starter pack: 1 Diurnus Knight (parry ring!), 2 Gulpuff, 1 Mimic Chest, 1 Spectro Prism!
      this.enemies.push(
        this.director.createEchoEnemy('diurnus_knight', this.phoebe.x + 280, this.phoebe.y - 20, 0, difficulty, this.rng),
        this.director.createEchoEnemy('gulpuff', this.phoebe.x - 290, this.phoebe.y - 70, 0, difficulty, this.rng),
        this.director.createEchoEnemy('gulpuff', this.phoebe.x - 280, this.phoebe.y + 85, 0, difficulty, this.rng),
        this.director.createEchoEnemy('chest_mimic', this.phoebe.x + 170, this.phoebe.y + 165, 0, difficulty, this.rng),
        this.director.createEchoEnemy('prism', this.phoebe.x + 320, this.phoebe.y + 120, 0, difficulty, this.rng, { element: 'spectro' })
      );
    }

    this.camX = this.phoebe.x - this.viewW / 2;
    this.camY = this.phoebe.y - this.viewH / 2;
    this.phase = 'playing';
    this.loop?.resetClock();
    this.input.clearPending();
    this.audio.setIntensity(mode === 'hologram_rush' || initialStage >= 3 ? 'boss' : 'calm');
    this.audio.start();
    if (debugFlags?.startInRest) {
      this.enterIntermission(initialStage < 3 ? ((initialStage + 1) as BiomeStage) : 2);
    } else if (mode === 'hologram_rush') {
      this.banter.triggerPair(1, 2, { phoebe: '全息6三连 Boss 战开始！', phrolova: '看好黄白双圈，精确计时已启动！' }, 3.8, 1.0);
    } else if (mode === 'tower') {
      this.banter.triggerPair(0, 0, { phoebe: `逆境深塔第 1 层！`, phrolova: this.modeCtrl.towerAffix.desc }, 3.8, 1.0);
    } else if (mode === 'training') {
      this.banter.triggerPair(0, 0, { phoebe: '共鸣演练场开启！随便测技能！', phrolova: '点右侧「赫卡忒四连鞭特训」练弹反。' }, 4.2, 1.0);
    } else if (mode === 'tutorial') {
      this.banter.triggerPair(0, 0, { phoebe: '欢迎来到 60 秒零风险新手草坪！', phrolova: '跟着右上角 5 步清单实操一次就会了！' }, 4.5, 1.0);
    } else {
      this.banter.triggerPair(0, 0, { phoebe: '按 E 放镜之环，Tab 切弗洛洛！', phrolova: '黄白双圈重合时按 Space 逆势回击。' }, 4.0, 1.0);
    }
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
      this.camera.reset(this.getShakeDomTargets());
      this.audio.pause();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.loop?.resetClock();
      this.audio.resume();
      this.input.clearPending();
    }
    this.emitHud();
  }

  toggleLoadout(): void {
    if (this.phase === 'playing') {
      this.phase = 'loadout';
      this.camera.reset(this.getShakeDomTargets());
      this.audio.pause();
    } else if (this.phase === 'loadout') {
      this.phase = 'playing';
      this.loop?.resetClock();
      this.audio.resume();
      this.input.clearPending();
    }
    this.emitHud();
  }

  public toggleGuide(): void {
    if (this.phase === 'playing') {
      this.phase = 'guide';
      this.camera.reset(this.getShakeDomTargets());
      this.audio.pause();
    } else if (this.phase === 'guide') {
      this.phase = 'playing';
      this.loop?.resetClock();
      this.audio.resume();
      this.input.clearPending();
    }
    this.emitHud();
  }

  private spawnTutorialDummy(): void {
    const d = this.director.createEchoEnemy('diurnus_knight', WORLD_W / 2 + 190, WORLD_H / 2 + 20, 0, 'casual', this.rng);
    d.maxHp = 260;
    d.hp = 260;
    d.speed = 24;
    d.damage = 0;
    d.attackCd = 0.7;
    d.maxVibration = 160;
    d.vibration = 160;
    this.tutorialDummyId = d.id;
    this.enemies.push(d);
  }

  private completeTutorialStep(idx: number): void {
    if (this.mode !== 'tutorial' || this.tutorialSteps[idx]) return;
    this.tutorialSteps[idx] = true;
    this.audio.playTutorialChime();
    const active = this.getActiveLeader();
    this.particles.burst(active.x, active.y - 26, 16, { colors: ['#22c55e', '#fde047', '#ffffff'], shape: 'star', speedMax: 230 });
    this.pushJudgment(`✓ 教学步骤 ${idx + 1}/5 完成!`, '#4ade80');
    if (this.tutorialSteps.every(Boolean) && this.tutorialCompleteTimer <= 0) {
      this.tutorialCompleteTimer = 1.9;
      this.audio.playJackpot();
      this.metaSave = { ...this.metaSave, hasCompletedTutorial: true };
      saveMetaSave(this.metaSave);
      this.banter.triggerPair(1, 4, { phoebe: '全部学会啦！出发去大冒险！', phrolova: '勉强算你毕业了。' }, 3.2, 1.0);
    }
    this.emitHud();
  }

  public skipTutorial(): void {
    this.metaSave = { ...this.metaSave, hasCompletedTutorial: true };
    saveMetaSave(this.metaSave);
    this.returnToMenu();
  }

  autoEquipOptimal(): void {
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.syncMaxHpFromEchoes();
    this.emitHud();
  }

  toggleEquipEcho(uid: string): void {
    const idx = this.equippedEchoes.findIndex((e) => e.uid === uid);
    if (idx >= 0) {
      this.equippedEchoes = this.equippedEchoes.filter((e) => e.uid !== uid);
    } else {
      const target = this.echoInventory.find((e) => e.uid === uid);
      if (!target) return;
      if (this.equippedEchoes.length >= MAX_ECHO_SLOTS) return;
      if (totalEchoCost(this.equippedEchoes) + target.cost > MAX_ECHO_COST) return;
      this.equippedEchoes = [...this.equippedEchoes, target];
    }
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.syncMaxHpFromEchoes();
    this.emitHud();
  }

  tuneEcho(uid: string): EchoInstance | null {
    if (this.tuners <= 0) return null;
    const idx = this.echoInventory.findIndex((e) => e.uid === uid);
    if (idx < 0) return null;
    const target = this.echoInventory[idx];
    if (target.rarity !== 'gold' || (target.subStats && target.subStats.length >= 3)) return null;

    this.tuners -= 1;
    const res = tuneEchoInstance(target, this.rng);
    this.echoInventory = this.echoInventory.map((e) => (e.uid === uid ? res.tuned : e));
    this.equippedEchoes = this.equippedEchoes.map((e) => (e.uid === uid ? res.tuned : e));
    this.syncMaxHpFromEchoes();

    if (res.isDoubleCrit) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, doubleCrits: this.metaSave.cumulativeStats.doubleCrits + 1 },
      };
      this.syncLiveAchievements();
      const msg = this.rng.pick(DOUBLE_CRIT_CHEERS);
      this.lastTuneFeedback = { id: this.tuneFeedbackId++, kind: 'double_crit', text: msg };
      this.audio.playJackpot();
      this.banter.setEmote('phoebe', 1, msg, 3.6, 0.8);
      this.particles.burst(this.phoebe.x, this.phoebe.y - 24, 22, { colors: ['#fde047', '#f472b6', '#38bdf8', '#ffffff'], shape: 'star', speedMax: 260 });
    } else if (res.isBadRoll) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, badRolls: this.metaSave.cumulativeStats.badRolls + 1 },
      };
      this.syncLiveAchievements();
      const msg = this.rng.pick(BAD_ROLL_ROASTS);
      this.lastTuneFeedback = { id: this.tuneFeedbackId++, kind: 'bad', text: msg };
      this.audio.playSadTrombone();
      this.banter.setEmote('phrolova', 1, msg, 3.8, 0.8);
    } else {
      this.lastTuneFeedback = { id: this.tuneFeedbackId++, kind: 'normal', text: '调谐完成，3 条副词条已实时生效！' };
      this.audio.playEchoAbsorb(false);
    }
    this.emitHud();
    return res.tuned;
  }

  fuseEchoes(uids: string[]): EchoInstance | null {
    // STRICT safeguard: refuse to fuse any currently equipped Echo or duplicates!
    const unique = Array.from(new Set(uids));
    if (unique.length !== 5) return null;
    const eqSet = new Set(this.equippedEchoes.map((e) => e.uid));
    if (unique.some((id) => eqSet.has(id))) return null;
    if (!unique.every((id) => this.echoInventory.some((e) => e.uid === id))) return null;

    this.echoInventory = this.echoInventory.filter((e) => !unique.includes(e.uid));
    const created = fuseEchoesToNew(this.rng);
    this.echoInventory.unshift(created);
    this.metaSave = {
      ...recordDiscoveredEcho(this.metaSave, created.id, created.shiny),
      cumulativeStats: { ...this.metaSave.cumulativeStats, fusions: this.metaSave.cumulativeStats.fusions + 1 },
    };
    this.syncLiveAchievements();
    this.audio.playFusion();
    if (created.shiny) {
      this.banter.triggerPair(1, 4, BANTER_LINES.absorbShiny[0], 3.2, 1.0);
    }
    this.emitHud();
    return created;
  }

  enterIntermission(nextStage: BiomeStage): void {
    this.intermissionActive = true;
    this.intermissionSec = 18;
    this.intermissionNextStage = nextStage;
    this.enemies = [];
    this.boss = null;
    this.projectiles = this.projectiles.filter((p) => p.owner !== 'enemy');
    this.groundZones = this.groundZones.filter((z) => z.owner === 'friendly');
    this.grappleState = null;
    this.phoebeGliding = false;
    this.phoebe.x = WORLD_W / 2 - 58;
    this.phoebe.y = WORLD_H / 2 + 52;
    this.phrolova.x = WORLD_W / 2 + 58;
    this.phrolova.y = WORLD_H / 2 + 52;
    this.banter.triggerPair(0, 0, {
      phoebe: '烤串摊开张！快按 C 调谐赌双暴！',
      phrolova: '休整 18 秒，按 Space 可直接拉开下一幕。',
    }, 4.5, 1.0);
    this.emitHud();
  }

  skipIntermission(): void {
    if (!this.intermissionActive) return;
    this.intermissionActive = false;
    this.intermissionSec = 0;
    this.biomeStage = this.intermissionNextStage;
    this.biomeBanner = { stage: this.biomeStage, ...BIOME_DEFS[this.biomeStage], ttl: 3.6, maxTtl: 3.6 };
    this.audio.playBiomeShift(this.biomeStage);
    if (this.biomeStage === 2) this.banter.triggerPair(1, 0, BANTER_LINES.biome2[0], 3.8, 1.2);
    else if (this.biomeStage === 3) this.banter.triggerPair(1, 2, BANTER_LINES.biome3[0], 3.8, 1.2);
    this.loop?.resetClock();
    this.input.clearPending();
    this.emitHud();
  }

  buyRestSkewer(): void {
    if (!this.intermissionActive || this.runTickets < 25) return;
    this.runTickets -= 25;
    this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.55));
    this.audio.playEchoAbsorb(false);
    this.pushJudgment('🍢 香喷喷！恢复 55% 生命!', '#4ade80');
    this.emitHud();
  }

  buyRestTuners(): void {
    if (!this.intermissionActive || this.runTickets < 35) return;
    this.runTickets -= 35;
    this.tuners += 2;
    this.audio.playEchoAbsorb(true);
    this.pushJudgment('🔧 获得 +2 声骸调谐器!', '#fde047');
    this.emitHud();
  }

  buyRestRelic(): void {
    if (!this.intermissionActive || this.runTickets < 50) return;
    this.runTickets -= 50;
    this.forceGoldNextLevelUp = false;
    this.openLevelUpChoices();
  }

  buyRestMetamorph(): void {
    if (!this.intermissionActive || this.runTickets < 70) return;
    this.runTickets -= 70;
    this.forceGoldNextLevelUp = true;
    this.openLevelUpChoices();
  }

  private syncMaxHpFromEchoes(): void {
    const s = this.getEchoStats();
    const prevMax = this.maxHp;
    const nextMax = Math.max(50, this.baseMaxHp + s.bonusHp);
    this.maxHp = nextMax;
    if (nextMax > prevMax) this.hp += nextMax - prevMax;
    this.hp = Math.min(this.hp, this.maxHp);
  }

  promoteMainEcho(uid: string): void {
    const idx = this.equippedEchoes.findIndex((e) => e.uid === uid);
    if (idx <= 0) return;
    const item = this.equippedEchoes[idx];
    this.equippedEchoes = [item, ...this.equippedEchoes.slice(0, idx), ...this.equippedEchoes.slice(idx + 1)];
    this.echoSkillMaxCd = ECHO_DEFS[item.id].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.emitHud();
  }

  // === v3.1 Milestone 4 Mode Helpers ===

  private spawnBossRushWave(idx: number): void {
    this.modeCtrl.bossRushStage = idx;
    this.modeCtrl.bossRushInterlude = 0;
    const ids: Array<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'> = [
      'sentry_construct',
      'dragon_of_dirge',
      'nightmare_hecate',
    ];
    const bid = ids[idx];
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2 - 220;
    const boss = this.director.createEchoEnemy(bid, cx, cy, idx * 140, 'hologram', this.rng, { isBoss: true });
    if (this.modeCtrl.hasCrisis('boss_hp_up')) { boss.maxHp = Math.round(boss.maxHp * 1.6); boss.hp = boss.maxHp; }
    if (this.modeCtrl.hasCrisis('boss_aggro_up')) boss.speed *= 1.35;
    if (this.modeCtrl.hasCrisis('boss_vib_up')) { boss.maxVibration = Math.round(boss.maxVibration * 1.5); boss.vibration = boss.maxVibration; }
    if (this.modeCtrl.hasCrisis('boss_phase2_start') && bid === 'nightmare_hecate') {
      boss.phase = 2;
      boss.comboStep = 4;
      boss.attackCd = 0.7;
    }
    this.boss = boss;
    const meta = BOSS_ECHO_META[bid];
    this.bossBanner = { bossId: bid, name: `全息6 · ${meta.name}`, subtitle: `连战 ${idx + 1}/3 · ${calcCrisisStars(Array.from(this.modeCtrl.activeCrisis))}★`, ttl: 3.4, maxTtl: 3.4 };
    if (this.modeCtrl.hasCrisis('red_cuddle_ally')) {
      this.enemies.push(this.director.createEchoEnemy('cuddle_wuddle', cx + 260, cy + 80, idx * 90, 'hologram', this.rng, { isRed120: true }));
    }
    if (bid === 'nightmare_hecate') {
      this.arenaRingActive = true;
      this.arenaRingRadius = 1120;
    }
  }

  private startTowerFloor(floor: number): void {
    this.modeCtrl.towerFloor = floor;
    this.modeCtrl.towerFloorTimeSec = 0;
    this.modeCtrl.towerChoosingDoor = false;
    this.modeCtrl.towerAffix = TOWER_AFFIXES[(floor + Math.floor(this.rng.next() * TOWER_AFFIXES.length)) % TOWER_AFFIXES.length];
    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.groundZones = [];
    this.biomeStage = ((floor - 1) % 3 + 1) as BiomeStage;
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const hpBoost = this.modeCtrl.towerAffix.id === 'havoc_tank' ? 1.25 : 1.0;
    const spdBoost = this.modeCtrl.towerAffix.id === 'spectro_haste' ? 1.3 : 1.0;

    if (floor % 3 === 0) {
      const cycle: Array<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'> = ['sentry_construct', 'dragon_of_dirge', 'nightmare_hecate'];
      const bid = cycle[(floor / 3 - 1) % 3];
      const b = this.director.createEchoEnemy(bid, cx, cy - 220, floor * 45, this.difficulty, this.rng, { isBoss: true });
      b.maxHp = Math.round(b.maxHp * (1 + floor * 0.14) * hpBoost); b.hp = b.maxHp;
      b.speed *= spdBoost;
      this.boss = b;
      this.pushJudgment(`深塔第 ${floor} 层 · Boss 房: ${BOSS_ECHO_META[bid].name}`, '#ff2a55');
    } else {
      const count = 4 + Math.min(8, Math.floor(floor * 1.1));
      const pool: EchoId[] = ['gulpuff', 'prism', 'hoartoise', 'cuddle_wuddle', 'diurnus_knight'];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const r = 240 + (i % 2) * 140;
        const eid = pool[(floor + i) % pool.length];
        const mob = this.director.createEchoEnemy(eid, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, floor * 30, this.difficulty, this.rng);
        mob.maxHp = Math.round(mob.maxHp * hpBoost); mob.hp = mob.maxHp;
        mob.speed *= spdBoost;
        this.enemies.push(mob);
      }
      this.pushJudgment(`深塔第 ${floor} 层 · ${this.modeCtrl.towerAffix.name}`, '#fde047');
    }
    this.emitHud();
  }

  public chooseTowerDoor(door: 'tune' | 'metamorph' | 'skewer'): void {
    if (this.mode !== 'tower' || !this.modeCtrl.towerChoosingDoor) return;
    this.modeCtrl.towerChoosingDoor = false;
    this.pendingDoorReward = door;
    if (door === 'tune') {
      this.tuners += 2;
      this.echoInventory.unshift(rollEchoInstance('diurnus_knight', this.rng, { forceGold: true }));
      this.pushJudgment('获得 🔧2 调谐器 & 金色声骸!', '#fde047');
      this.startTowerFloor(this.modeCtrl.towerFloor + 1);
    } else if (door === 'skewer') {
      this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.55));
      this.forceGoldNextLevelUp = false;
      this.openLevelUpChoices();
    } else {
      this.forceGoldNextLevelUp = true;
      this.openLevelUpChoices();
    }
    this.emitHud();
  }

  // Training Arena controls
  public toggleTrainingFlag(key: 'infiniteHp' | 'infiniteEnergy' | 'fullConcerto' | 'zeroEchoCd'): void {
    if (this.mode !== 'training') return;
    this.modeCtrl.trainingFlags[key] = !this.modeCtrl.trainingFlags[key];
    this.emitHud();
  }

  public summonOrResetDummy(): void {
    if (this.mode !== 'training') return;
    this.dummyDmgLog = [];
    this.dummyPeakDps = 0;
    this.dummyTotalDmg = 0;
    if (this.dummyId !== null) {
      this.enemies = this.enemies.filter((e) => e.id !== this.dummyId);
    }
    const d = this.director.createEchoEnemy('cuddle_wuddle', WORLD_W / 2 + 200, WORLD_H / 2, 0, 'casual', this.rng);
    d.maxHp = 9999999;
    d.hp = 9999999;
    d.speed = 0;
    d.damage = 0;
    d.attackCd = 999999;
    this.dummyId = d.id;
    this.enemies.push(d);
    this.pushJudgment('不死测试木桩已就位!', '#fde047');
    this.emitHud();
  }

  public spawnTrainingEcho(id: EchoId): void {
    if (this.mode !== 'training') return;
    const active = this.getActiveLeader();
    const isBoss = id === 'sentry_construct' || id === 'dragon_of_dirge' || id === 'nightmare_hecate';
    const e = this.director.createEchoEnemy(id, active.x + 260, active.y - 20, 60, 'inferno', this.rng, { isBoss });
    if (isBoss) { this.boss = e; this.modeCtrl.hecateDrillActive = false; }
    else this.enemies.push(e);
    this.pushJudgment(`已召唤 ${ECHO_DEFS[id].name}`, ECHO_DEFS[id].accent);
    this.emitHud();
  }

  public startHecateDrill(): void {
    if (this.mode !== 'training') return;
    this.enemies = this.enemies.filter((e) => e.id === this.dummyId);
    this.projectiles = [];
    this.groundZones = [];
    const active = this.getActiveLeader();
    const b = this.director.createEchoEnemy('nightmare_hecate', active.x + 170, active.y, 120, 'inferno', this.rng, { isBoss: true });
    b.maxHp = 9999999;
    b.hp = 9999999;
    b.phase = 2;
    b.comboStep = 4;
    b.attackCd = 0.65;
    b.damage = 5;
    this.boss = b;
    this.modeCtrl.hecateDrillActive = true;
    this.modeCtrl.drillParryStreak = 0;
    this.pushJudgment('赫卡忒四连鞭弹反特训开始！按 Space！', '#ff2a55');
    this.emitHud();
  }

  public clearTrainingArena(): void {
    if (this.mode !== 'training') return;
    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.groundZones = [];
    this.dummyId = null;
    this.modeCtrl.hecateDrillActive = false;
    this.modeCtrl.drillParryStreak = 0;
    this.dummyDmgLog = [];
    this.dummyPeakDps = 0;
    this.dummyTotalDmg = 0;
    this.pushJudgment('场地已清空', '#cbd5e1');
    this.emitHud();
  }

  returnToMenu(): void {
    this.phase = 'menu';
    this.audio.stop();
    this.modeCtrl.reset();
    this.enemies = [];
    this.boss = null;
    this.echoDrops = [];
    this.mirrorRings = [];
    this.hecatePhantom = null;
    this.grappleState = null;
    this.lilyNodes = [];
    this.projectiles = [];
    this.groundZones = [];
    this.particles.clear();
    this.vfx.clear();
    this.deathShakeTimer = 0;
    this.camera.reset(this.getShakeDomTargets());
    this.phoebeGliding = false;
    this.intermissionActive = false;
    this.arenaHalfW = 1290;
    this.arenaHalfH = 1290;
    this.dummyId = null;
    this.tutorialDummyId = null;
    this.tutorialSteps = [false, false, false, false, false];
    this.tutorialCompleteTimer = 0;
    this.pendingDoorReward = null;
    this.biomeStage = 1;
    this.phoebe = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
    this.phrolova = this.makeHero('phrolova', WORLD_W / 2 + 56, WORLD_H / 2 + 12);
    this.camX = WORLD_W / 2 - this.viewW / 2;
    this.camY = WORLD_H / 2 - this.viewH / 2;
    this.emitHud();
  }

  private getWeaponRefine(char: CharacterId, wid: string): number {
    if (this.metaSave.equippedWeapons[char] !== wid) return 0;
    return this.metaSave.weapons[wid as keyof typeof this.metaSave.weapons] ?? 0;
  }

  private syncLiveAchievements(): void {
    const newly = evaluateNewAchievements(this.metaSave);
    if (newly.length > 0) {
      this.metaSave = {
        ...this.metaSave,
        unlockedAchievements: Array.from(new Set([...this.metaSave.unlockedAchievements, ...newly])),
      };
      saveMetaSave(this.metaSave);
    } else {
      saveMetaSave(this.metaSave);
    }
  }

  private getEchoStats(): {
    critRate: number;
    critDmg: number;
    spectroDmg: number;
    havocDmg: number;
    energyRegen: number;
    atkPct: number;
    flatDef: number;
    bonusHp: number;
  } {
    const s = {
      critRate: 0.14,
      critDmg: 1.65 + this.metaSave.upgrades.critPower * 0.12,
      spectroDmg: 1.0,
      havocDmg: 1.0,
      energyRegen: 1.0,
      atkPct: 0,
      flatDef: 0,
      bonusHp: 0,
    };
    for (const e of this.equippedEchoes) {
      if (e.mainStat === 'critRate') s.critRate += e.mainVal / 100;
      else if (e.mainStat === 'critDmg') s.critDmg += e.mainVal / 100;
      else if (e.mainStat === 'spectroDmg') s.spectroDmg += e.mainVal / 100;
      else if (e.mainStat === 'havocDmg') s.havocDmg += e.mainVal / 100;
      else s.energyRegen += e.mainVal / 100;
      if (e.subStats) {
        for (const sub of e.subStats) {
          if (sub.kind === 'critRate') s.critRate += sub.val / 100;
          else if (sub.kind === 'critDmg') s.critDmg += sub.val / 100;
          else if (sub.kind === 'spectroDmg') s.spectroDmg += sub.val / 100;
          else if (sub.kind === 'havocDmg') s.havocDmg += sub.val / 100;
          else if (sub.kind === 'energyRegen') s.energyRegen += sub.val / 100;
          else if (sub.kind === 'atkPct') s.atkPct += sub.val / 100;
          else if (sub.kind === 'flatDef') s.flatDef += sub.val;
          else if (sub.kind === 'flatHp') s.bonusHp += Math.round(sub.val * 0.08);
        }
      }
    }
    const sonatas = computeSonataBonuses(this.equippedEchoes);
    const er = sonatas.find((x) => x.id === 'eternal_radiance');
    const mv = sonatas.find((x) => x.id === 'midnight_veil');
    const mc = sonatas.find((x) => x.id === 'moonlit_clouds');
    if (er?.twoPc) s.spectroDmg += 0.2;
    if (er?.fivePc) { s.spectroDmg += 0.3; s.critRate += 0.25; }
    if (mv?.twoPc) s.havocDmg += 0.2;
    if (mc?.twoPc) s.energyRegen += 0.25;
    if (this.inSpotlight) s.critRate += 0.5;
    if (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'crit_no_heal') s.critRate += 0.2;
    if (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'regen_surge') s.energyRegen += 0.4;
    // Weapon passive stat bonuses (R1 -> R5 live scaling!)
    const lumR = this.getWeaponRefine('phoebe', 'luminous_hymn');
    if (lumR > 0) s.spectroDmg += 0.14 + lumR * 0.08;
    const skwR = this.getWeaponRefine('phoebe', 'radiant_bbq_skewer');
    if (skwR > 0) s.critRate += 0.07 + skwR * 0.03;
    const dwnR = this.getWeaponRefine('phoebe', 'oceans_gift');
    if (dwnR > 0) s.energyRegen += 0.13 + dwnR * 0.05;
    const batR = this.getWeaponRefine('phrolova', 'lethean_elegy');
    if (batR > 0) s.critDmg += 0.19 + batR * 0.09;
    const stxR = this.getWeaponRefine('phrolova', 'stringmaster');
    if (stxR > 0) s.havocDmg += 0.125 + stxR * 0.075;
    s.critRate = Math.min(0.95, s.critRate + this.style.getTier().critBonus);
    return s;
  }

  private fixedUpdate(dt: number): void {
    if (this.phase === 'menu') {
      this.timeSec += dt;
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX = WORLD_W / 2 - this.viewW / 2 + Math.sin(this.timeSec * 0.25) * 32;
      this.camY = WORLD_H / 2 - this.viewH / 2 + Math.cos(this.timeSec * 0.2) * 18;
      return;
    }

    const input = this.input.consume(dt);
    if (input.pausePressed) {
      if (this.phase === 'loadout') this.toggleLoadout();
      else if (this.phase === 'guide') this.toggleGuide();
      else if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
      return;
    }
    if (input.guideTogglePressed && (this.phase === 'playing' || this.phase === 'guide')) {
      this.toggleGuide();
      return;
    }
    if (input.loadoutTogglePressed && (this.phase === 'playing' || this.phase === 'loadout')) {
      this.toggleLoadout();
      return;
    }
    // Brief <=0.3s decaying death shake on gameover screen, then unconditional hard reset!
    if (this.phase === 'gameover') {
      if (this.deathShakeTimer > 0) {
        this.deathShakeTimer -= dt;
        this.camera.update(dt, this.settings.screenShake);
        if (this.deathShakeTimer <= 0) {
          this.deathShakeTimer = 0;
          this.camera.reset(this.getShakeDomTargets());
        }
      }
      return;
    }
    if (this.phase !== 'playing') return;

    // Safe 18s Intermission Skewer Rest Station (no spawning, no hazards, Space skips!)
    if (this.intermissionActive) {
      this.intermissionSec -= dt;
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX += (clamp(WORLD_W / 2 - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW)) - this.camX) * Math.min(1, dt * 6);
      this.camY += (clamp(WORLD_H / 2 - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH)) - this.camY) * Math.min(1, dt * 6);
      if (input.parryPressed || this.intermissionSec <= 0) {
        this.skipIntermission();
      } else {
        this.hudEmitTimer += dt;
        if (this.hudEmitTimer >= 0.08) { this.hudEmitTimer = 0; this.emitHud(); }
      }
      return;
    }

    // CameraDirector handles precision hitstop (40-65ms), spring zoom, shake & impact frames!
    this.vfx.update(dt, this.hecatePhantom !== null);
    if (this.camera.update(dt, this.settings.screenShake)) {
      return;
    }

    // Perfect Dodge Time Freeze (15% enemy speed) & Liberation Slow (12% enemy-only slow, hero/VFX stay 60fps!)
    const enemyDt = this.timeFreezeTimer > 0 ? dt * 0.15 : this.liberationSlowTimer > 0 ? dt * 0.12 : dt;
    if (this.timeFreezeTimer > 0) this.timeFreezeTimer = Math.max(0, this.timeFreezeTimer - dt);
    if (this.liberationSlowTimer > 0) this.liberationSlowTimer = Math.max(0, this.liberationSlowTimer - dt);
    if (this.dodgeCounterTimer > 0) this.dodgeCounterTimer = Math.max(0, this.dodgeCounterTimer - dt);
    if (this.introAtkBuffTimer > 0) this.introAtkBuffTimer = Math.max(0, this.introAtkBuffTimer - dt);
    if (this.prismShieldTimer > 0) this.prismShieldTimer = Math.max(0, this.prismShieldTimer - dt);
    if (this.hoartoiseArmorTimer > 0) this.hoartoiseArmorTimer = Math.max(0, this.hoartoiseArmorTimer - dt);

    this.timeSec += dt;
    if (this.lastJudgment && (this.lastJudgment.ttl -= dt) <= 0) this.lastJudgment = null;
    if (this.bossBanner && (this.bossBanner.ttl -= dt) <= 0) this.bossBanner = null;
    if (this.biomeBanner && (this.biomeBanner.ttl -= dt) <= 0) this.biomeBanner = null;
    if (this.concertoSplash && (this.concertoSplash.ttl -= dt) <= 0) this.concertoSplash = null;
    if (this.echoToast && (this.echoToast.ttl -= dt) <= 0) this.echoToast = null;

    if (input.emotePressed !== null) this.triggerEmoteHotkey(input.emotePressed);

    // 1-second DPS Sampler for Analytics Lab!
    this.dpsSampleTimer += dt;
    if (this.dpsSampleTimer >= 1.0) {
      this.dpsSampleTimer -= 1.0;
      const curDps = Math.round(this.dpsBucketDmg);
      this.peakDps = Math.max(this.peakDps, curDps);
      this.dpsSamples.push({ t: Math.round(this.timeSec), dps: curDps, marker: this.pendingDpsMarker });
      if (this.dpsSamples.length > 360) this.dpsSamples.shift();
      this.dpsBucketDmg = 0;
      this.pendingDpsMarker = undefined;
    }

    // Passive circuit & cooldown timers
    const stats = this.getEchoStats();
    const dawnBoost = this.getWeaponRefine('phoebe', 'oceans_gift') > 0 ? 1.35 : 1;
    const absolutionSlow = this.phoebeStance === 'absolution' && this.getMetaphorLv('absolution_nova') > 0 ? 0.85 : 1;
    this.phoebePrayer = clamp(this.phoebePrayer + dt * 6.5 * stats.energyRegen * dawnBoost * absolutionSlow, 0, 100);
    this.phoebeSkillCd = Math.max(0, this.phoebeSkillCd - dt);
    this.phoebeLibCd = Math.max(0, this.phoebeLibCd - dt);
    this.phrolovaSkillCd = Math.max(0, this.phrolovaSkillCd - dt);
    this.phrolovaLibCd = Math.max(0, this.phrolovaLibCd - dt);
    this.echoSkillCd = Math.max(0, this.echoSkillCd - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.grappleCooldown = Math.max(0, this.grappleCooldown - dt);
    if (this.aegisCooldown > 0) this.aegisCooldown = Math.max(0, this.aegisCooldown - dt);
    this.style.update(dt);

    // Update music intensity
    this.audio.setIntensity(this.hecatePhantom ? 'overdrive' : this.boss || this.biomeStage === 3 ? 'boss' : 'calm');

    // Switch Leader (1 / 2 / Tab) -> Concerto Outro/Intro if Concerto == 100!
    if (input.switchLeaderTo) {
      const target: CharacterId =
        input.switchLeaderTo === 'toggle' ? (this.leader === 'phoebe' ? 'phrolova' : 'phoebe') : input.switchLeaderTo;
      if (target !== this.leader) this.switchLeader(target);
    }

    const active = this.getActiveLeader();
    const partner = this.getPartner();
    const mouseWorldX = input.mouseScreenX + this.camX;
    const mouseWorldY = input.mouseScreenY + this.camY;

    // Grapple Anchor (`T` key) / Boss Top-Down Plunge Slam!
    if (input.grapplePressed && !this.grappleState && this.grappleCooldown <= 0) {
      this.tryStartGrapple(active, mouseWorldX, mouseWorldY);
    }

    // Leader movement, Dodge, Broom-Staff Glide (Phoebe hold Shift >180ms), or Grapple zip!
    if (this.grappleState) {
      this.phoebeGliding = false;
      this.updateGrappleFlight(active, dt);
    } else {
      this.updateLeaderMovement(active, dt, input.moveX, input.moveY, input.dodgePressed, input.glideActive);
      this.resolvePillarCollisions(active);
    }
    this.tether.update(dt, active, partner, mouseWorldX, mouseWorldY);
    if (this.mode === 'training') {
      const f = this.modeCtrl.trainingFlags;
      if (f.infiniteHp) this.hp = this.maxHp;
      if (f.infiniteEnergy) {
        this.phoebePrayer = 100; this.phoebeFervor = 120; this.phoebeLibCd = 0; this.phrolovaLibCd = 0; this.phrolovaTuned = true;
        while (this.phrolovaNotes.length < 6) this.phrolovaNotes.push(this.phrolovaNotes.length % 2 === 0 ? 'string' : 'vocal');
      }
      if (f.fullConcerto) this.concerto = 100;
      if (f.zeroEchoCd) this.echoSkillCd = 0;
      // Prune 3s rolling DPS window
      const cutoff = this.timeSec - 3;
      while (this.dummyDmgLog.length > 0 && this.dummyDmgLog[0].t < cutoff) this.dummyDmgLog.shift();
    }

    // Crisis modifier: bleed DoT
    if (this.mode === 'hologram_rush' && this.modeCtrl.hasCrisis('bleed_dot')) {
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) { this.bleedTickCd = 1.0; this.hp = Math.max(1, this.hp - 2); }
    }

    // Dynamic arena bounds clamping (1400x1400 compact coliseum in Tower!)
    const minX = WORLD_W / 2 - this.arenaHalfW;
    const maxX = WORLD_W / 2 + this.arenaHalfW;
    const minY = WORLD_H / 2 - this.arenaHalfH;
    const maxY = WORLD_H / 2 + this.arenaHalfH;
    active.x = clamp(active.x, minX, maxX);
    active.y = clamp(active.y, minY, maxY);
    partner.x = clamp(partner.x, minX, maxX);
    partner.y = clamp(partner.y, minY, maxY);

    // Smooth camera tracking
    this.camX += (clamp(active.x - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW)) - this.camX) * Math.min(1, dt * 6.8);
    this.camY += (clamp(active.y - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH)) - this.camY) * Math.min(1, dt * 6.8);

    // Animations
    const bp = this.audio.getBeatPhase();
    this.lastPhoebeAnim = this.phoebeAnim.update(dt, this.phoebe.vx, this.phoebe.vy, bp, this.phoebe.dodgeTimer > 0);
    this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, this.phrolova.vx, this.phrolova.vy, bp, this.phrolova.dodgeTimer > 0);

    // Spotlight check
    this.inSpotlight = this.biomeStage === 3 && this.spotlights.some((s) => Math.hypot(active.x - s.x, active.y - s.y) <= s.radius * 0.9);

    // Rebuild enemy spatial hash
    this.enemyHash.clear();
    for (const e of this.enemies) this.enemyHash.insert(e);
    if (this.boss) this.enemyHash.insert(this.boss);

    // Combat Actions
    if (input.absorbPressed) this.tryAbsorbNearbyEcho();
    if (input.parryPressed) this.tryReverseCounter(active);
    if (input.echoPressed) this.castMainEchoSkill(active, mouseWorldX, mouseWorldY);
    if (input.liberationPressed) this.castLiberation(active, mouseWorldX, mouseWorldY);
    if (input.skillHoldTriggered) this.handleSkillHold(mouseWorldX, mouseWorldY);
    if (input.skillPressed) this.handleSkillTap(mouseWorldX, mouseWorldY);
    if (input.leftReleasedHeavy) this.handleHeavyRelease(mouseWorldX, mouseWorldY);
    if ((input.leftClicked || (input.mouseDownLeft && input.leftHoldSec < 0.34)) && this.attackCd <= 0) {
      this.handleNormalAttack(active, mouseWorldX, mouseWorldY);
    }

    // Partner gentle AI support fire
    this.partnerAutoCd -= dt;
    if (this.partnerAutoCd <= 0) {
      this.partnerAutoCd = 1.15;
      const target = this.boss ?? this.findNearestEnemy(partner.x, partner.y, 440);
      if (target) {
        const ang = Math.atan2(target.y - partner.y, target.x - partner.x);
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: partner.id,
          kind: partner.id === 'phoebe' ? 'spectro_bolt' : 'havoc_slash',
          element: partner.id === 'phoebe' ? 'spectro' : 'havoc',
          x: partner.x,
          y: partner.y - 16,
          vx: Math.cos(ang) * 480,
          vy: Math.sin(ang) * 480,
          radius: 10,
          damage: 22 + this.level * 3,
          vibDamage: 12,
          critChance: stats.critRate,
          pierce: 0,
          bouncesLeft: 0,
          life: 1.1,
          maxLife: 1.1,
          rot: ang,
          rotSpeed: 0,
          color: partner.id === 'phoebe' ? '#fde047' : '#e11d48',
          hitIds: new Set(),
        });
      }
    }

    // Active Phoebe Mirror Rings, Phrolova Hecate Phantom & Lily Chain updates!
    this.updateMirrorRing(dt);
    this.updateHecatePhantom(dt);
    this.updateLilyNodes(dt);

    // Mode-specific wave orchestration!
    if (this.mode === 'hologram_rush') {
      if (this.modeCtrl.bossRushInterlude > 0) {
        this.modeCtrl.bossRushInterlude -= dt;
        if (this.modeCtrl.bossRushInterlude <= 0) this.spawnBossRushWave(this.modeCtrl.bossRushStage + 1);
      }
      if (this.modeCtrl.hasCrisis('prism_jammer')) {
        this.modeCtrl.prismJammerTimer -= dt;
        if (this.modeCtrl.prismJammerTimer <= 0) {
          this.modeCtrl.prismJammerTimer = 25;
          this.enemies.push(this.director.createEchoEnemy('prism', active.x + 260, active.y + 120, this.timeSec, 'hologram', this.rng));
        }
      }
    } else if (this.mode === 'tower') {
      if (!this.modeCtrl.towerChoosingDoor) {
        this.modeCtrl.towerFloorTimeSec += dt;
        if (this.enemies.length === 0 && !this.boss) {
          const ft = this.modeCtrl.towerFloorTimeSec;
          const earned = ft <= 28 ? 3 : ft <= 48 ? 2 : 1;
          this.modeCtrl.towerTotalStars += earned;
          this.modeCtrl.towerChoosingDoor = true;
          this.audio.playLevelUp();
          this.pushJudgment(`第 ${this.modeCtrl.towerFloor} 层通关! +${earned}★`, '#fde047');
        }
      }
    } else if (this.mode !== 'training' && this.mode !== 'tutorial') {
      // Standard / Challenge / Endless Director spawns (all 9 Echoes + Shiny + Lv.120 Red-Name!)
      const ev = this.director.update(
        enemyDt,
        this.timeSec,
        this.biomeStage,
        this.difficulty,
        this.enemies.length,
        this.boss !== null,
        this.isEndless,
        active.x,
        active.y,
        1 + this.getMetaphorLv('shiny_luck'),
        this.rng
      );
      if (ev.enemies.length > 0) this.enemies.push(...ev.enemies);
      if (ev.shinySpawned) {
        this.banter.triggerPair(1, 0, BANTER_LINES.shiny[0], 3.5, 1.0);
        this.pushJudgment('🌈 异相声骸出现在雷达彩虹星标!', '#f472b6');
      }
      if (ev.red120Spawned) {
        this.banter.triggerPair(3, 5, BANTER_LINES.red120[0], 4.0, 1.2);
        this.pushJudgment('☠ Lv.120 红名高危精英降临!', '#ff1744');
      }
      if (ev.boss) {
        this.boss = ev.boss;
        const meta = BOSS_ECHO_META[ev.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'];
        this.bossBanner = { bossId: ev.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate', name: meta.name, subtitle: meta.subtitle, ttl: 4.5, maxTtl: 4.5 };
        this.camera.addShake(9);
        if (ev.boss.echoId === 'nightmare_hecate') {
          this.arenaRingActive = true;
          this.arenaRingRadius = 1140;
        }
      }
    }

    // Track first 3 parry-ring encounters for world-space [Space] prompt
    if (this.parryHintsShown < 3) {
      for (const e of this.allLivingTargets()) {
        if (e.parryWindowTimer > 0 && !this.seenParryEnemyIds.has(e.id)) {
          this.seenParryEnemyIds.add(e.id);
          this.parryHintsShown++;
        } else if (e.parryWindowTimer <= 0) {
          this.seenParryEnemyIds.delete(e.id);
        }
      }
    }

    // Safe zero-death Tutorial Lawn progression & auto-graduation!
    if (this.mode === 'tutorial') {
      this.hp = this.maxHp;
      if (this.phoebeGliding) {
        this.tutorialGlideSec += dt;
        if (this.tutorialGlideSec >= 1.0) this.completeTutorialStep(0);
      }
      if (this.tutorialCompleteTimer > 0) {
        this.tutorialCompleteTimer -= dt;
        if (this.tutorialCompleteTimer <= 0) {
          this.returnToMenu();
          return;
        }
      }
    }

    this.updateStageHazards(enemyDt, active);
    this.updateGroundZones(enemyDt, active);
    this.updateProjectiles(dt, enemyDt, active);
    this.updateEnemies(enemyDt, active);
    this.updatePickups(dt, active);
    this.updateEffects(dt);
    this.banter.update(dt, this.hp / this.maxHp);
    this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private pushJudgment(text: string, color: string): void {
    this.lastJudgment = { id: this.judgeId++, text, color, ttl: 1.0 };
  }

  private addConcerto(amt: number): void {
    const mult = 1 + this.getMetaphorLv('concerto_rush') * 0.4;
    this.concerto = clamp(this.concerto + amt * mult, 0, 100);
  }

  public triggerEmoteHotkey(idx: EmoteIndex): void {
    this.overheadBubbles = [
      { character: 'phoebe', emote: idx, life: 2.2, maxLife: 2.2 },
      { character: 'phrolova', emote: idx, life: 2.2, maxLife: 2.2 },
    ];
    const pM = EMOTE_CATALOG.find((e) => e.char === 'phoebe' && e.index === idx);
    const rM = EMOTE_CATALOG.find((e) => e.char === 'phrolova' && e.index === idx);
    this.banter.triggerPair(idx, idx, { phoebe: pM?.quote ?? '', phrolova: rM?.quote ?? '' }, 2.4, 0.8);
    this.audio.playEmote(this.leader, idx);
    this.emitHud();
  }

  private switchLeader(target: CharacterId): void {
    const prev = this.leader;
    const isConcerto = this.concerto >= 100;
    const oldPos = { x: this.getActiveLeader().x, y: this.getActiveLeader().y };
    this.leader = target;
    if (this.mode === 'tutorial' && target === 'phrolova') this.tutorialPhrolovaSwitched = true;
    this.phoebeCombo = 0;
    this.phrolovaCombo = 0;

    if (isConcerto) {
      this.concerto = 0;
      this.concertoSwitches++;
      this.audio.playConcertoSwitch();
      this.style.addAction('concerto', 55);
      const sonatas = computeSonataBonuses(this.equippedEchoes);
      const mv5 = sonatas.find((s) => s.id === 'midnight_veil')?.fivePc;
      const mc5 = sonatas.find((s) => s.id === 'moonlit_clouds')?.fivePc;
      if (mc5) { this.introAtkBuffTimer = 15; this.introAtkBuffMult = 1.35; }
      else if (mv5) { this.introAtkBuffTimer = 10; this.introAtkBuffMult = 1.2; }
      if (this.getMetaphorLv('concerto_rush') > 0) this.hp = Math.min(this.maxHp, this.hp + 14);

      // Outro skill of departing character!
      if (prev === 'phoebe') {
        this.shockwaves.push({ x: oldPos.x, y: oldPos.y, radius: 18, maxRadius: 240, life: 0.4, maxLife: 0.4, color: '#fde047', lineWidth: 9 });
        for (const e of this.enemyHash.queryCircle(oldPos.x, oldPos.y, 240, this.queryBuf)) {
          this.applyFrazzle(e, 3);
          this.dealDamage(e, 140, 'spectro', 'phoebe', 45);
        }
      } else {
        // Phrolova Outro explodes spider lilies & keeps Hecate active!
        this.shockwaves.push({ x: oldPos.x, y: oldPos.y, radius: 18, maxRadius: 250, life: 0.4, maxLife: 0.4, color: '#e11d48', lineWidth: 9 });
        for (const e of this.enemyHash.queryCircle(oldPos.x, oldPos.y, 250, this.queryBuf)) {
          this.dealDamage(e, mv5 ? 360 : 165, 'havoc', 'phrolova', 55);
        }
      }

      // Intro skill of entering character!
      if (target === 'phoebe') {
        this.spawnMirrorRing(oldPos.x, oldPos.y);
        this.concertoSplash = { enteringChar: 'phoebe', title: '变奏 · 衍射降临!', line: BANTER_LINES.switchToPhoebe[0].phoebe, ttl: 0.85, maxTtl: 0.85 };
        this.banter.triggerPair(1, 0, BANTER_LINES.switchToPhoebe[0], 2.8, 0.8);
      } else {
        this.phrolovaReincarnation = true;
        this.addPhrolovaNote('string');
        this.addPhrolovaNote('vocal');
        this.concertoSplash = { enteringChar: 'phrolova', title: '变奏 · 湮灭乐章!', line: BANTER_LINES.switchToPhrolova[0].phrolova, ttl: 0.85, maxTtl: 0.85 };
        this.banter.triggerPair(0, 2, BANTER_LINES.switchToPhrolova[0], 2.8, 0.8);
      }
    } else {
      this.pushJudgment(`切换至 ${target === 'phoebe' ? '菲比 (衍射)' : '弗洛洛 (湮灭)'}`, target === 'phoebe' ? '#fde047' : '#fb7185');
    }
    this.emitHud();
  }

  private updateLeaderMovement(hero: CharacterEntity, dt: number, mx: number, my: number, dodgePressed: boolean, glideActive: boolean): void {
    if (hero.invulnTimer > 0) hero.invulnTimer -= dt;
    if (hero.hitFlash > 0) hero.hitFlash -= dt;
    if (hero.dodgeCooldown > 0) hero.dodgeCooldown -= dt;
    for (let i = hero.afterimages.length - 1; i >= 0; i--) {
      hero.afterimages[i].life -= dt * 3.5;
      if (hero.afterimages[i].life <= 0) hero.afterimages.splice(i, 1);
    }

    const onPad = this.picnicPads.some((p) => Math.abs(hero.x - p.x) < p.w * 0.5 && Math.abs(hero.y - p.y) < p.h * 0.5);
    const spd = 278 * (1 + this.style.getTier().speedBonus + this.metaSave.upgrades.moveSpeed * 0.05) * (onPad ? 1.28 : 1);

    // Phoebe signature Broom-Staff Glide (strictly ONLY when holding Shift >= 180ms as Phoebe!)
    const canGlide = hero.id === 'phoebe' && glideActive && this.phoebeStamina > 2;
    this.phoebeGliding = canGlide;
    if (canGlide) {
      this.phoebeStamina = Math.max(0, this.phoebeStamina - dt * 30);
      if (Math.random() < 0.45) {
        this.particles.emit({
          x: hero.x + (Math.random() - 0.5) * 18,
          y: hero.y + 4,
          vx: -hero.vx * 0.15,
          vy: (Math.random() - 0.5) * 24,
          size: 5 + Math.random() * 4,
          endSize: 0.5,
          color: Math.random() < 0.5 ? '#fde047' : '#fef9c3',
          alpha: 0.9,
          maxLife: 0.42,
          rotation: Math.random() * 6,
          rotSpeed: 4,
          gravity: 0,
          drag: 0.94,
          shape: 'star',
        });
      }
    } else {
      this.phoebeStamina = Math.min(100, this.phoebeStamina + dt * 26);
    }

    if (dodgePressed && hero.dodgeCooldown <= 0) {
      hero.dodgeTimer = 0.2;
      hero.dodgeCooldown = this.modeCtrl.hasCrisis('dodge_slow_cd') ? 0.65 * 1.4 : 0.65;
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.26);
      hero.dodgeDirX = mx !== 0 || my !== 0 ? mx : 1;
      hero.dodgeDirY = mx !== 0 || my !== 0 ? my : 0;
      this.audio.playDash();

      // Check Perfect Dodge Slow-Mo Time Freeze (last 190ms before impact)!
      const threatNear =
        this.projectiles.some((p) => p.owner === 'enemy' && Math.hypot(p.x - hero.x, p.y - hero.y) < 86) ||
        this.enemies.some((e) => (e.parryWindowTimer > 0 && e.parryWindowTimer <= DODGE_WINDOW_SEC + 0.08 && Math.hypot(e.x - hero.x, e.y - hero.y) < 160)) ||
        (this.boss !== null && this.boss.parryWindowTimer > 0 && Math.hypot(this.boss.x - hero.x, this.boss.y - hero.y) < 200);

      if (threatNear) {
        this.perfectDodges++;
        const freezeDur = this.getMetaphorLv('long_witchtime') > 0 ? 1.2 : 0.6;
        this.timeFreezeTimer = freezeDur;
        this.dodgeCounterTimer = 1.5;
        this.phoebeHeavyReady = true;
        this.phrolovaReincarnation = true;
        this.addConcerto(24);
        if (this.getMetaphorLv('perpetual_tuner') > 0) {
          for (let n = 0; n < 3; n++) this.addPhrolovaNote(n % 2 === 0 ? 'string' : 'vocal');
          this.phrolovaAftersound += this.getMetaphorLv('perpetual_tuner');
        }
        this.audio.playDodgeTimeFreeze();
        this.style.addAction('dodge', 58);
        this.camera.punchZoom(0.06, 0.35);
        this.camera.triggerChromatic(9, 0.45);
        this.camera.triggerImpactFrame('cyan_white', 2);
        this.camera.addScreenRipple(0.5, 0.5, 620, '#7dd3fc', 0.48, 8);
        this.camera.triggerSpeedLines(0.7, '#e0f2fe');
        this.pushJudgment('极限闪避! 时停闪反!', '#7dd3fc');
        if (this.getMetaphorLv('long_witchtime') > 0) {
          this.echoSkillCd = 0;
          this.castMainEchoSkill(hero, hero.x + hero.dodgeDirX * 160, hero.y + hero.dodgeDirY * 160, true);
        }
      }
    }

    if (hero.dodgeTimer > 0) {
      hero.dodgeTimer -= dt;
      hero.vx = hero.dodgeDirX * spd * 2.5;
      hero.vy = hero.dodgeDirY * spd * 2.5;
      hero.afterimages.push({ x: hero.x, y: hero.y, life: 0.78, flipX: hero.dodgeDirX < 0, view: 'side' });
    } else if (this.phoebeGliding) {
      const gx = mx !== 0 || my !== 0 ? mx : hero.dodgeDirX;
      const gy = mx !== 0 || my !== 0 ? my : hero.dodgeDirY;
      hero.vx += (gx * spd * 1.68 - hero.vx) * Math.min(1, dt * 11);
      hero.vy += (gy * spd * 1.68 - hero.vy) * Math.min(1, dt * 11);
    } else {
      hero.vx += (mx * spd - hero.vx) * Math.min(1, dt * 14);
      hero.vy += (my * spd - hero.vy) * Math.min(1, dt * 14);
    }
    hero.x += hero.vx * dt;
    hero.y += hero.vy * dt;
  }

  private getSmartGrappleTarget(hero: CharacterEntity, mx: number, my: number): { x: number; y: number; isBossPlunge: boolean } | null {
    // 1. Priority lock staggered Boss head for cinematic Top-Down Plunge Slam!
    if (this.boss && this.boss.staggerTimer > 0 && Math.hypot(this.boss.x - hero.x, this.boss.y - hero.y) <= 780) {
      return { x: this.boss.x, y: this.boss.y - 24, isBossPlunge: true };
    }
    // 2. Smart lock anchor in cursor forward cone!
    const aimDx = mx - hero.x;
    const aimDy = my - hero.y;
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    const ax = aimDx / aimLen;
    const ay = aimDy / aimLen;

    let best: { x: number; y: number; score: number } | null = null;
    for (const a of this.grappleAnchors) {
      const dx = a.x - hero.x;
      const dy = a.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d < 90 || d > 1050) continue;
      const cos = (dx / d) * ax + (dy / d) * ay;
      if (cos >= 0.35) {
        const score = cos * 2 - d / 1200;
        if (!best || score > best.score) best = { x: a.x, y: a.y, score };
      }
    }
    if (best) return { x: best.x, y: best.y, isBossPlunge: false };
    // Gentle fallback: nearest anchor with positive alignment
    let fb: { x: number; y: number; d: number } | null = null;
    for (const a of this.grappleAnchors) {
      const d = Math.hypot(a.x - mx, a.y - my);
      const hd = Math.hypot(a.x - hero.x, a.y - hero.y);
      if (hd < 90 || hd > 1100) continue;
      if (!fb || d < fb.d) fb = { x: a.x, y: a.y, d };
    }
    return fb ? { x: fb.x, y: fb.y, isBossPlunge: false } : null;
  }

  private tryStartGrapple(hero: CharacterEntity, mx: number, my: number): void {
    const t = this.getSmartGrappleTarget(hero, mx, my);
    if (!t) {
      this.pushJudgment('附近无钩锁锚点', '#94a3b8');
      return;
    }
    this.grappleState = { startX: hero.x, startY: hero.y, targetX: t.x, targetY: t.y, isBossPlunge: t.isBossPlunge, speed: 1480 };
    this.grappleCooldown = 2.0;
    hero.invulnTimer = Math.max(hero.invulnTimer, 0.55);
    this.camera.triggerSpeedLines(0.75, '#7dd3fc');
    this.camera.punchZoom(-0.04, -0.2);
    this.audio.playDash();
    if (this.mode === 'tutorial') this.completeTutorialStep(4);
    if (t.isBossPlunge) this.pushJudgment('钩锁锁头! 下落处决!', '#fde047');
  }

  private updateGrappleFlight(hero: CharacterEntity, dt: number): void {
    const gs = this.grappleState;
    if (!gs) return;
    hero.invulnTimer = Math.max(hero.invulnTimer, 0.25);
    const dx = gs.targetX - hero.x;
    const dy = gs.targetY - hero.y;
    const dist = Math.hypot(dx, dy);
    const step = gs.speed * dt;
    hero.afterimages.push({ x: hero.x, y: hero.y, life: 0.65, flipX: dx < 0, view: 'side' });
    if (dist <= step + 18) {
      hero.x = gs.targetX;
      hero.y = gs.targetY;
      this.grappleState = null;
      if (gs.isBossPlunge) {
        this.camera.triggerImpactFrame('bw', 2);
        this.camera.triggerChromatic(11, 0.34);
        this.camera.addShake(18);
        this.camera.punchZoom(0.1, 0.45);
        this.shockwaves.push({ x: hero.x, y: hero.y, radius: 22, maxRadius: 280, life: 0.45, maxLife: 0.45, color: '#fde047', lineWidth: 12 });
        this.particles.burst(hero.x, hero.y, 20, { colors: ['#fde047', '#38bdf8', '#ffffff'], shape: 'star', speedMax: 320 });
        for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 280, this.queryBuf)) {
          this.dealDamage(e, 520, this.leader === 'phoebe' ? 'spectro' : 'havoc', this.leader, 140);
        }
        this.audio.playStaggerBreak();
        this.style.addAction('heavy', 78);
        this.pushJudgment('钩锁下落猛击!!', '#fde047');
      }
    } else {
      hero.x += (dx / dist) * step;
      hero.y += (dy / dist) * step;
    }
  }

  // --- Phoebe & Phrolova Prototype Kits ---

  private spawnMirrorRing(x: number, y: number): void {
    const r = MIRROR_RING_RADIUS + this.getMetaphorLv('twin_mirror') * 45;
    const maxRings = Math.min(3, 1 + this.getMetaphorLv('triple_prism') * 2);
    if (this.mirrorRings.length >= maxRings) this.mirrorRings.shift();
    this.mirrorRings.push({ id: this.nextEntityId++, x, y, radius: r, life: 22, maxLife: 22, freezeDone: false, pulseCd: 0.9 });
    if (this.mode === 'tutorial') {
      this.tutorialMirrorPlaced = true;
      if (this.tutorialHeavyDone) this.completeTutorialStep(1);
    }
    this.audio.playMirrorRing();
    this.shockwaves.push({ x, y, radius: 18, maxRadius: r, life: 0.4, maxLife: 0.4, color: '#fde047', lineWidth: 8 });
    // Instant 2s stasis freeze & Hoartoise flip inside Mirror Ring!
    for (const e of this.enemyHash.queryCircle(x, y, r, this.queryBuf)) {
      e.freezeTimer = Math.max(e.freezeTimer, 2.0);
      if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
      this.dealDamage(e, 75, 'spectro', 'phoebe', 28);
    }
  }

  private handleSkillTap(mx: number, my: number): void {
    if (this.leader === 'phoebe') {
      const maxRings = Math.min(3, 1 + this.getMetaphorLv('triple_prism') * 2);
      if (this.mirrorRings.length > 0 && this.phoebeSkillCd <= 0.1 && (this.mirrorRings.length >= maxRings || this.getMetaphorLv('triple_prism') === 0)) {
        // 2nd tap E: Blink straight into newest Mirror Ring center & detonate!
        const mr = this.mirrorRings.pop()!;
        this.phoebe.x = mr.x;
        this.phoebe.y = mr.y;
        this.phoebe.invulnTimer = 0.4;
        this.shockwaves.push({ x: mr.x, y: mr.y, radius: 18, maxRadius: mr.radius, life: 0.38, maxLife: 0.38, color: '#fde047', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
          this.dealDamage(e, 145, 'spectro', 'phoebe', 48);
        }
        this.phoebeSkillCd = this.mirrorRings.length > 0 ? 0.6 : 4.2;
        this.addConcerto(16);
        this.audio.playMirrorRing();
      } else if (this.phoebeSkillCd <= 0) {
        this.spawnMirrorRing(mx, my);
        this.phoebeSkillCd = 0.65;
        this.addConcerto(12);
      }
    } else {
      // Phrolova E: Never-Fading Murmur (grants vocal note + Aftersound!) or Reincarnation!
      if (this.phrolovaSkillCd > 0) return;
      this.phrolovaSkillCd = 3.2;
      this.addConcerto(14);
      if (this.phrolovaReincarnation) {
        this.phrolovaReincarnation = false;
        this.addPhrolovaNote('vocal');
        this.phrolovaAftersound += 1 + this.getMetaphorLv('aftersound_echo');
        this.vfx.spawnSpiderLily(this.phrolova.x, this.phrolova.y, 215, 0.9, '#3b0764', '#ff2a55');
        this.addLilyNode(this.phrolova.x, this.phrolova.y, 7.5);
        this.vfx.addSlashRibbon(this.phrolova.x, this.phrolova.y - 16, 0, Math.PI * 1.65, 92, '#1f0012', '#c084fc', 26, 0.36);
        this.particles.burst(this.phrolova.x, this.phrolova.y, 14, { colors: ['#c084fc', '#ff2a55', '#fde047'], shape: 'note' });
        this.shockwaves.push({ x: this.phrolova.x, y: this.phrolova.y, radius: 18, maxRadius: 215, life: 0.4, maxLife: 0.4, color: '#e11d48', lineWidth: 8 });
        for (const e of this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, 215, this.queryBuf)) {
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          this.dealDamage(e, 155 + this.phrolovaAftersound * 12, 'havoc', 'phrolova', 45);
        }
        this.pushJudgment('永不消逝的梦呓 (+声乐)', '#fda4af');
      } else {
        this.phrolovaReincarnation = true;
        this.pushJudgment('进入【重世】状态!', '#ff2a55');
      }
    }
  }

  private handleSkillHold(_mx: number, _my: number): void {
    // Hold E -> Phoebe enters CONFESSION stance (blue halo, 5x Frazzle heavy!)
    if (this.leader === 'phoebe' && this.phoebePrayer >= 100) {
      this.phoebePrayer = 0;
      this.phoebeFervor = 120;
      this.phoebeStance = 'confession';
      this.phoebeHeavyReady = true;
      if (this.mode === 'tutorial') {
        this.tutorialHeavyDone = true;
        if (this.tutorialMirrorPlaced) this.completeTutorialStep(1);
      }
      this.vfx.spawnFeathers(this.phoebe.x, this.phoebe.y, '#38bdf8', 18);
      this.camera.addScreenRipple(0.5, 0.5, 320, '#38bdf8', 0.38, 6);
      this.banter.setEmote('phoebe', 0, '告解形态！先给它们叠满光噪！', 2.4, 0.4);
      this.shockwaves.push({ x: this.phoebe.x, y: this.phoebe.y, radius: 18, maxRadius: 170, life: 0.35, maxLife: 0.35, color: '#38bdf8', lineWidth: 8 });
      this.addConcerto(18);
    }
  }

  private handleNormalAttack(hero: CharacterEntity, mx: number, my: number): void {
    const ang = Math.atan2(my - hero.y, mx - hero.x);
    const dodgeBonus = this.dodgeCounterTimer > 0 ? 1.85 : 1.0;

    if (hero.id === 'phoebe') {
      const inMirror = this.mirrorRings.some((mr) => Math.hypot(hero.x - mr.x, hero.y - mr.y) <= mr.radius);
      this.attackCd = inMirror ? 0.16 : 0.24;
      this.phoebeCombo = (this.phoebeCombo + 1) % 3;
      if (this.phoebeCombo === 2) this.phoebeHeavyReady = true;
      this.addConcerto(6);

      // 【烤串圣餐】28% chance giant flaming holy kebab meteor!
      if (this.getMetaphorLv('skewer_eucharist') > 0 && this.rng.chance(0.28)) {
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'phoebe',
          kind: 'skewer_meteor',
          element: 'spectro',
          x: hero.x,
          y: hero.y - 20,
          vx: Math.cos(ang) * 520,
          vy: Math.sin(ang) * 520,
          radius: 22,
          damage: 145 * this.getMetaphorLv('skewer_eucharist'),
          vibDamage: 48,
          critChance: this.getEchoStats().critRate,
          pierce: 2,
          bouncesLeft: 0,
          life: 1.2,
          maxLife: 1.2,
          rot: ang,
          rotSpeed: 10,
          color: '#fb923c',
          hitIds: new Set(),
        });
      }

      const bolts = inMirror ? 2 : 1;
      for (let k = 0; k < bolts; k++) {
        const a = ang + (bolts === 2 ? (k === 0 ? -0.1 : 0.1) : 0);
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'phoebe',
          kind: inMirror ? 'shamir_star' : 'spectro_bolt',
          element: 'spectro',
          x: hero.x,
          y: hero.y - 16,
          vx: Math.cos(a) * (inMirror ? 760 : 620),
          vy: Math.sin(a) * (inMirror ? 760 : 620),
          radius: inMirror ? 13 : 11,
          damage: (inMirror ? 46 : 34) * dodgeBonus,
          vibDamage: inMirror ? 20 : 14,
          critChance: this.getEchoStats().critRate,
          pierce: 1,
          bouncesLeft: 0,
          life: 1.0,
          maxLife: 1.0,
          rot: a,
          rotSpeed: 0,
          color: inMirror ? '#fde047' : '#fef08a',
          hitIds: new Set(),
        });
      }
      if (this.dodgeCounterTimer > 0) {
        this.dodgeCounterTimer = 0;
        this.phoebePrayer = Math.min(100, this.phoebePrayer + 20);
      }
    } else {
      this.attackCd = 0.22;
      this.phrolovaCombo = (this.phrolovaCombo + 1) % 3;
      this.addConcerto(6);
      if (this.phrolovaReincarnation) {
        // Poem of Death & Withering (+string note + Aftersound!)
        this.phrolovaReincarnation = false;
        this.addPhrolovaNote('string');
        this.phrolovaAftersound += 1 + this.getMetaphorLv('aftersound_echo');
        this.vfx.addSlashRibbon(hero.x, hero.y - 14, ang, Math.PI * 0.92, 92, '#180010', '#ff2a55', 28, 0.32);
        this.vfx.spawnSpiderLily(hero.x + Math.cos(ang) * 78, hero.y + Math.sin(ang) * 78, 86, 0.68, '#3b0014', '#fb7185');
        this.addLilyNode(hero.x + Math.cos(ang) * 78, hero.y + Math.sin(ang) * 78, 7.0);
        this.particles.burst(hero.x, hero.y - 10, 8, { colors: ['#ff2a55', '#fda4af', '#fde047'], shape: 'note' });
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'phrolova',
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 650,
          vy: Math.sin(ang) * 650,
          radius: 26,
          damage: (118 + this.phrolovaAftersound * 10) * dodgeBonus,
          vibDamage: 42,
          critChance: this.getEchoStats().critRate,
          pierce: 4,
          bouncesLeft: 0,
          life: 0.52,
          maxLife: 0.52,
          rot: ang,
          rotSpeed: 0,
          color: '#ff2a55',
          hitIds: new Set(),
        });
        this.pushJudgment('亡与死的乐章 (+弦乐)', '#fb7185');
      } else {
        if (this.phrolovaCombo === 2) this.phrolovaReincarnation = true;
        this.vfx.addSlashRibbon(hero.x, hero.y - 14, ang, 1.35, 62, '#2e1065', '#c084fc', 16, 0.22);
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'phrolova',
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 620,
          vy: Math.sin(ang) * 620,
          radius: 16,
          damage: 38 * dodgeBonus,
          vibDamage: 16,
          critChance: this.getEchoStats().critRate,
          pierce: 2,
          bouncesLeft: 0,
          life: 0.5,
          maxLife: 0.5,
          rot: ang,
          rotSpeed: 0,
          color: '#c084fc',
          hitIds: new Set(),
        });
      }
      if (this.dodgeCounterTimer > 0) this.dodgeCounterTimer = 0;
    }

    // Normal melee/attack inside active yellow-white parry ring ALSO triggers Reverse Counter!
    this.tryReverseCounter(hero, true);
  }

  private handleHeavyRelease(mx: number, my: number): void {
    if (this.leader === 'phoebe') {
      // If Prayer full & not Absolution yet, switch into Absolution stance (golden nuclear burst!)
      if (this.phoebePrayer >= 100 && this.phoebeStance !== 'absolution') {
        this.phoebePrayer = 0;
        this.phoebeFervor = 120;
        this.phoebeStance = 'absolution';
        this.vfx.spawnFeathers(this.phoebe.x, this.phoebe.y, '#fde047', 22);
        this.camera.addScreenRipple(0.5, 0.5, 360, '#fde047', 0.4, 7);
        this.banter.setEmote('phoebe', 4, '赦罪形态！核爆收割光噪！', 2.4, 0.4);
        this.addConcerto(18);
      }
      const cost = this.phoebeStance === 'absolution' ? 15 : 30;
      if (this.phoebeFervor < cost) return;
      this.phoebeFervor -= cost;
      this.phoebeHeavyReady = false;
      this.style.addAction('heavy', 42);
      this.addConcerto(16);

      const isConf = this.phoebeStance === 'confession';
      if (this.mode === 'tutorial') {
        this.tutorialHeavyDone = true;
        if (this.tutorialMirrorPlaced) this.completeTutorialStep(1);
      }
      // 【圣光轨道炮】Absolution Heavy becomes a screen-spanning piercing charged beam!
      if (!isConf && this.getMetaphorLv('radiant_railgun') > 0) {
        const ang = Math.atan2(my - this.phoebe.y, mx - this.phoebe.x);
        const endX = this.phoebe.x + Math.cos(ang) * 1100;
        const endY = this.phoebe.y + Math.sin(ang) * 1100;
        const lv = this.getMetaphorLv('radiant_railgun');
        this.lasers.push({ x1: this.phoebe.x, y1: this.phoebe.y - 14, x2: endX, y2: endY, color: '#fde047', width: 38 + lv * 12, life: 0.44, maxLife: 0.44, owner: 'friendly' });
        this.camera.addShake(16, -Math.cos(ang), -Math.sin(ang));
        this.camera.triggerChromatic(11, 0.3);
        this.camera.punchZoom(0.08, 0.38);
        for (const e of this.allLivingTargets()) {
          if (distToSegSq(e.x, e.y, this.phoebe.x, this.phoebe.y, endX, endY) <= (42 + e.radius) ** 2) {
            const fm = e.frazzleStacks > 0 ? 2.8 : 1.0;
            this.dealDamage(e, (260 + lv * 110) * fm, 'spectro', 'phoebe', 75);
          }
        }
        this.pushJudgment('圣光轨道炮 · 贯通!!', '#fde047');
        return;
      }
      const r = 135 * (isConf ? 1.1 : 1 + this.getMetaphorLv('absolution_nova') * 0.5);
      this.shockwaves.push({ x: mx, y: my, radius: 18, maxRadius: r, life: 0.38, maxLife: 0.38, color: isConf ? '#38bdf8' : '#fde047', lineWidth: 10 });
      this.vfx.spawnFeathers(mx, my, isConf ? '#38bdf8' : '#fde047', 12);
      if (!isConf) {
        this.camera.addShake(10, mx - this.phoebe.x, my - this.phoebe.y);
        this.camera.triggerChromatic(7, 0.22);
        this.camera.punchZoom(0.04, 0.25);
      }
      if (this.getWeaponRefine('phoebe', 'radiant_bbq_skewer') > 0) {
        for (let k = -1; k <= 1; k++) {
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phoebe',
            kind: 'skewer_meteor',
            element: 'spectro',
            x: mx + k * 42,
            y: my - 190,
            vx: k * 25,
            vy: 560,
            radius: 22,
            damage: 145,
            vibDamage: 42,
            critChance: this.getEchoStats().critRate,
            pierce: 2,
            bouncesLeft: 0,
            life: 0.75,
            maxLife: 0.75,
            rot: 1.5,
            rotSpeed: 8,
            color: '#fb923c',
            hitIds: new Set(),
          });
        }
      }
      for (const e of this.enemyHash.queryCircle(mx, my, r, this.queryBuf)) {
        if (isConf) {
          this.applyFrazzle(e, 5 + this.getMetaphorLv('confession_surge') * 3);
          this.dealDamage(e, 115, 'spectro', 'phoebe', 42);
        } else {
          const frazzleMult = e.frazzleStacks > 0 ? 2.8 : 1.0; // +180% Spectro Deepen!
          const staggerBonus = e.staggerTimer > 0 ? 1 + this.getMetaphorLv('absolution_nova') * 0.65 : 1;
          this.dealDamage(e, 185 * frazzleMult * staggerBonus, 'spectro', 'phoebe', 56);
        }
      }
      this.pushJudgment(isConf ? '重击·星辉 (+5光噪!)' : '赦罪·星辉核爆!!', isConf ? '#7dd3fc' : '#facc15');
    } else {
      // Phrolova Heavy: Scarlet Finale (requires 6 Notes -> counts as ECHO SKILL -> Tuned!)
      if (this.phrolovaNotes.length < 6) {
        this.pushJudgment(`还差 ${6 - this.phrolovaNotes.length} 枚乐声`, '#fda4af');
        return;
      }
      this.phrolovaTuned = true;
      this.style.addAction('heavy', 68);
      this.addConcerto(25);
      this.audio.playHecateSlash();
      this.vfx.spawnSpiralFinale(this.phrolova.x, this.phrolova.y);
      this.camera.triggerImpactFrame('gold_crimson', 2);
      this.camera.triggerChromatic(11, 0.32);
      this.camera.triggerSpeedLines(0.85, '#ff2a55');
      this.camera.punchZoom(0.08, 0.42);
      this.camera.addShake(14);
      this.liberationSlowTimer = 0.16;
      const pullR = 320 + this.getMetaphorLv('aftersound_echo') * 60;
      this.shockwaves.push({ x: this.phrolova.x, y: this.phrolova.y, radius: 22, maxRadius: pullR, life: 0.5, maxLife: 0.5, color: '#e11d48', lineWidth: 12 });
      const dmg = 340 + this.phrolovaAftersound * 28;
      for (const e of this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, pullR, this.queryBuf)) {
        e.x += (this.phrolova.x - e.x) * 0.5;
        e.y += (this.phrolova.y - e.y) * 0.5;
        e.freezeTimer = Math.max(e.freezeTimer, 1.5);
        this.dealDamage(e, dmg, 'havoc', 'echo', 110 + this.getMetaphorLv('aftersound_echo') * 45);
      }
      // 【终末指挥棒风暴】leaves an 8s Black Hole Vortex pulling & burning foes!
      if (this.getMetaphorLv('finale_vortex') > 0) {
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'finale_vortex',
          x: this.phrolova.x,
          y: this.phrolova.y,
          radius: 230 + this.getMetaphorLv('finale_vortex') * 35,
          life: 8.0,
          maxLife: 8.0,
          damage: 90 * this.getMetaphorLv('finale_vortex'),
          tickCd: 0.25,
          owner: 'friendly',
        });
      }
      this.pushJudgment('谱曲终末! 已进入【定音】!', '#ff2a55');
    }
  }

  private addPhrolovaNote(type: PhrolovaNoteType): void {
    if (this.phrolovaNotes.length < 6) this.phrolovaNotes.push(type);
  }

  private castLiberation(hero: CharacterEntity, _mx: number, _my: number): void {
    if (hero.id === 'phoebe') {
      if (this.phoebeLibCd > 0) return;
      this.phoebeLibCd = this.phoebeLibMaxCd;
      this.pendingDpsMarker = 'lib';
      this.audio.playLiberation();
      this.style.addAction('liberation', 75);
      this.banter.triggerPair(1, 0, BANTER_LINES.libPhoebe[0], 3.0, 1.0);
      this.vfx.triggerCutIn('phoebe', '启明之誓愿', 'ENLIGHTENMENT · RADIANT SHATTER', 1, 0.46, this.metaSave.equippedSkins.phoebe);
      this.vfx.spawnStainedGlassBarrage(hero.x, hero.y, 14);
      this.vfx.spawnFeathers(hero.x, hero.y, '#fde047', 16);
      this.camera.triggerImpactFrame('gold_crimson', 2);
      this.camera.triggerChromatic(11, 0.36);
      this.camera.triggerSpeedLines(0.9, '#fef08a');
      this.camera.addScreenRipple(0.5, 0.5, 760, '#fde047', 0.58, 12);
      this.camera.punchZoom(0.1, 0.45);
      this.camera.addShake(15);
      this.liberationSlowTimer = 0.24; // Enemy-only slowdown; hero, Cut-in & particles stay locked at 60fps!
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 24, maxRadius: 680, life: 0.65, maxLife: 0.65, color: '#fde047', lineWidth: 16 });
      const isConf = this.phoebeStance === 'confession';
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 720) {
          if (isConf) this.applyFrazzle(e, 8);
          this.dealDamage(e, isConf ? 260 : 520 * (e.frazzleStacks > 0 ? 1.8 : 1), 'spectro', 'phoebe', 120);
        }
      }
      this.camera.addShake(12);
      this.pushJudgment('启明之誓愿!!', '#fde047');
    } else {
      if (this.hecatePhantom) {
        // 2nd press R: Curtain Call early detonation!
        this.triggerHecateCurtainCall();
        return;
      }
      if (!this.phrolovaTuned && this.phrolovaLibCd > 0) return;
      this.phrolovaTuned = false;
      this.phrolovaLibCd = 22;
      const dur = 20 + this.getMetaphorLv('hecate_encore') * 6;
      this.hecatePhantom = {
        x: hero.x + 65,
        y: hero.y - 10,
        life: dur,
        maxLife: dur,
        notes: this.phrolovaNotes.length > 0 ? [...this.phrolovaNotes] : ['string', 'vocal', 'string', 'vocal', 'string', 'vocal'],
        noteIndex: 0,
        actCd: 0.6,
        slashAnim: 0,
        slashAngle: 0,
      };
      this.phrolovaNotes = [];
      this.pendingDpsMarker = 'lib';
      this.audio.playLiberation();
      this.style.addAction('liberation', 80);
      this.vfx.triggerCutIn('phrolova', '指挥状态 · 赫卡忒降临', 'MAESTRO · SCARLET OVERTURE', 2, 0.48, this.metaSave.equippedSkins.phrolova);
      this.vfx.spawnSpiderLily(hero.x, hero.y, 320, 1.25, '#1a000d', '#ff2a55');
      this.particles.burst(hero.x, hero.y, 18, { colors: ['#ff2a55', '#fde047', '#fda4af'], shape: 'petal', speedMax: 300 });
      this.camera.triggerImpactFrame('bw', 2);
      this.camera.triggerChromatic(11, 0.36);
      this.camera.triggerSpeedLines(0.9, '#ff2a55');
      this.camera.punchZoom(0.09, 0.42);
      this.camera.addShake(14);
      this.liberationSlowTimer = 0.24; // Enemy-only slowdown; Cut-in & domain expand smoothly at 60fps!
      this.banter.triggerPair(1, 2, BANTER_LINES.libPhrolova[0], 3.4, 1.2);
      this.pushJudgment('指挥状态! 赫卡忒降临!', '#e11d48');
    }
  }

  private triggerHecateCurtainCall(): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    this.vfx.spawnSpiderLily(h.x, h.y, 480, 1.25, '#18000c', '#ff2a55');
    this.vfx.spawnScreenCrack(0.5, 0.5, '#ff2a55', 0.68, 12);
    this.camera.triggerImpactFrame('gold_crimson', 2);
    this.camera.triggerChromatic(12, 0.36);
    this.camera.triggerSpeedLines(0.9, '#fda4af');
    this.camera.punchZoom(0.1, 0.46);
    this.camera.addShake(16);
    this.liberationSlowTimer = 0.2;
    this.shockwaves.push({ x: h.x, y: h.y, radius: 24, maxRadius: 560, life: 0.65, maxLife: 0.65, color: '#ff2a55', lineWidth: 14 });
    for (const e of this.allLivingTargets()) {
      if (Math.hypot(e.x - h.x, e.y - h.y) <= 580) {
        this.dealDamage(e, 460 + this.phrolovaAftersound * 35, 'havoc', 'phrolova', 130);
      }
    }
    this.hecatePhantom = null;
    this.camera.addShake(12);
    this.pushJudgment('谢幕 · 绯红花葬!', '#fda4af');
  }

  private triggerHecateConcertoSlash(): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    const target = this.boss ?? this.findNearestEnemy(h.x, h.y, 520);
    if (target) { h.x += (target.x - h.x) * 0.45; h.y += (target.y - h.y) * 0.45; }
    h.slashAnim = 0.35;
    h.slashAngle = target ? Math.atan2(target.y - h.y, target.x - h.x) : 0;
    this.audio.playHecateSlash();
    this.vfx.spawnRiftSlash(h.x, h.y - 38, h.slashAngle, 290, 26, '#ff2a55');
    this.vfx.addSlashRibbon(h.x, h.y - 38, h.slashAngle, Math.PI * 1.15, 132, '#140009', '#ff2a55', 30, 0.36);
    this.vfx.spawnSpiderLily(h.x, h.y, 175, 0.85, '#2b0012', '#ff2a55');
    this.camera.addShake(11);
    this.style.addAction('hecate', 52);
    const blasts = 1 + this.getMetaphorLv('hecate_encore');
    this.shockwaves.push({ x: h.x, y: h.y, radius: 18, maxRadius: 240, life: 0.38, maxLife: 0.38, color: '#ff2a55', lineWidth: 10 });
    for (const e of this.enemyHash.queryCircle(h.x, h.y, 240, this.queryBuf)) {
      this.dealDamage(e, 260 * blasts + this.phrolovaAftersound * 18, 'havoc', 'echo', 75);
    }
    this.pushJudgment('赫卡忒 · 强化协奏斩击!', '#ff2a55');
  }

  private castMainEchoSkill(hero: CharacterEntity, mx: number, my: number, free = false): void {
    const main = this.equippedEchoes[0];
    if (!main || (!free && this.echoSkillCd > 0)) return;
    const def = ECHO_DEFS[main.id];
    const mult = 1 + this.getMetaphorLv('echo_overdrive') * 0.45;
    if (!free) this.echoSkillCd = this.echoSkillMaxCd * (this.modeCtrl.hasCrisis('echo_cd_up') ? 1.5 : 1);
    this.echoCasts++;
    if (this.mode === 'tutorial' && this.tutorialAbsorbed) this.completeTutorialStep(3);
    this.style.addAction('echo', 46);
    this.addConcerto(15);
    const ang = Math.atan2(my - hero.y, mx - hero.x);
    this.vfx.spawnEchoProjection(main.id, hero.x, hero.y, def.accent);
    this.particles.burst(hero.x, hero.y - 24, 18, { colors: [def.accent, '#ffffff', '#fde047'], shape: 'star', speedMax: 240 });
    this.camera.punchZoom(0.035, 0.18);
    if (main.id === 'sentry_construct') {
      this.particles.burst(mx, my, 24, { colors: ['#60a5fa', '#e0f2fe', '#93c5fd'], shape: 'spark', speedMax: 320 });
      this.vfx.addSlashRibbon(mx, my, ang, Math.PI * 1.4, 130, '#0c4a6e', '#60a5fa', 24, 0.34);
    } else if (main.id === 'dragon_of_dirge') {
      this.particles.burst(mx, my, 26, { colors: ['#fb923c', '#fde047', '#ef4444'], shape: 'flame', speedMax: 280 });
      this.vfx.spawnRiftSlash(mx, my, ang, 240, 22, '#f97316');
    } else if (main.id === 'nightmare_hecate') {
      for (let s = 0; s < 3; s++) {
        this.vfx.spawnRiftSlash(hero.x, hero.y - 24, ang + (s - 1) * 0.7, 290, 24, '#ff2a55');
      }
      this.vfx.spawnSpiderLily(hero.x, hero.y, 260, 0.95, '#1d000d', '#ff2a55');
    } else if (main.id === 'diurnus_knight') {
      this.vfx.addSlashRibbon(hero.x, hero.y - 18, ang, 1.8, 120, '#92400e', '#fde047', 26, 0.32);
    }

    // Trigger Hecate Phantom cross-character combo EVERY time Q is cast!
    if (this.hecatePhantom) this.triggerHecateConcertoSlash();

    if (main.id === 'gulpuff') {
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.22;
        this.projectiles.push({ id: this.nextEntityId++, owner: 'echo', kind: 'echo_bubble', element: 'none', x: hero.x, y: hero.y - 12, vx: Math.cos(a) * 390, vy: Math.sin(a) * 390, radius: 13, damage: 75 * mult, vibDamage: 25, critChance: this.getEchoStats().critRate, pierce: 1, bouncesLeft: 0, life: 2.2, maxLife: 2.2, rot: 0, rotSpeed: 0, color: '#38bdf8', hitIds: new Set(), homing: true, slowSec: 3 });
      }
    } else if (main.id === 'chest_mimic') {
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 18, maxRadius: 195, life: 0.35, maxLife: 0.35, color: '#f59e0b', lineWidth: 8 });
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 195, this.queryBuf)) this.dealDamage(e, 140 * mult, 'havoc', 'echo', 55);
      this.pickups.push({ id: this.nextEntityId++, kind: 'skewer', x: hero.x + 28, y: hero.y, vx: 0, vy: 0, value: 26, bobPhase: 0, magnetized: false, life: 18 });
      this.runTickets += 12;
    } else if (main.id === 'prism') {
      this.prismShieldTimer = 4.0;
      this.pushJudgment('棱镜折射盾! 反弹弹幕', '#c084fc');
    } else if (main.id === 'hoartoise') {
      this.hoartoiseArmorTimer = 4.0;
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 18, maxRadius: 180, life: 0.35, maxLife: 0.35, color: '#7dd3fc', lineWidth: 8 });
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 180, this.queryBuf)) this.dealDamage(e, 110 * mult, 'spectro', 'echo', 50);
    } else if (main.id === 'cuddle_wuddle') {
      this.shockwaves.push({ x: mx, y: my, radius: 22, maxRadius: 230, life: 0.45, maxLife: 0.45, color: '#f472b6', lineWidth: 12 });
      for (const e of this.enemyHash.queryCircle(mx, my, 230, this.queryBuf)) this.dealDamage(e, 260 * mult, 'havoc', 'echo', 140 * mult);
      this.camera.addShake(10);
    } else if (main.id === 'diurnus_knight') {
      for (let i = -1; i <= 1; i++) {
        const a = ang + i * 0.28;
        this.projectiles.push({ id: this.nextEntityId++, owner: 'echo', kind: 'echo_sword', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, radius: 26, damage: 175 * mult, vibDamage: 65 * mult, critChance: this.getEchoStats().critRate, pierce: 5, bouncesLeft: 0, life: 0.9, maxLife: 0.9, rot: a, rotSpeed: 0, color: '#fbbf24', hitIds: new Set(), frazzleAdd: 2 });
      }
    } else if (main.id === 'sentry_construct') {
      this.shockwaves.push({ x: mx, y: my, radius: 24, maxRadius: 260, life: 0.48, maxLife: 0.48, color: '#60a5fa', lineWidth: 12 });
      for (const e of this.enemyHash.queryCircle(mx, my, 260, this.queryBuf)) {
        e.freezeTimer = Math.max(e.freezeTimer, 3.0);
        this.dealDamage(e, 280 * mult, 'spectro', 'echo', 160 * mult);
      }
    } else if (main.id === 'dragon_of_dirge') {
      this.groundZones.push({ id: this.nextEntityId++, kind: 'lamentation_domain', x: mx, y: my, radius: 210, life: 6.0, maxLife: 6.0, damage: 68 * mult, tickCd: 0.25, owner: 'friendly' });
    } else if (main.id === 'nightmare_hecate') {
      for (let w = 0; w < 3; w++) {
        this.shockwaves.push({ x: hero.x, y: hero.y, radius: 20 + w * 40, maxRadius: 260 + w * 60, life: 0.45 + w * 0.12, maxLife: 0.45 + w * 0.12, color: '#e11d48', lineWidth: 10 });
      }
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 320, this.queryBuf)) this.dealDamage(e, 320 * mult, 'havoc', 'echo', 140 * mult);
      this.audio.playHecateSlash();
    }
    this.pushJudgment(`声骸 · ${def.qSkillName}!`, def.accent);
  }

  private tryAbsorbNearbyEcho(): void {
    const active = this.getActiveLeader();
    let bestIdx = -1;
    let bestD = 125;
    for (let i = 0; i < this.echoDrops.length; i++) {
      const d = Math.hypot(this.echoDrops[i].x - active.x, this.echoDrops[i].y - active.y);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx < 0) return;
    const drop = this.echoDrops.splice(bestIdx, 1)[0];
    this.echoInventory.unshift(drop.echo);
    this.echoesAbsorbed++;
    if (this.mode === 'tutorial') {
      this.tutorialAbsorbed = true;
      this.echoSkillCd = 0; // Let player fire Q immediately after absorbing!
      this.pushJudgment('已吸收声骸！现在按 Q 释放！', '#fde047');
    }
    if (drop.echo.shiny) {
      this.shinyAbsorbed++;
      this.banter.triggerPair(1, 4, BANTER_LINES.absorbShiny[0], 3.2, 1.0);
      if (this.getMetaphorLv('shiny_luck') > 0) {
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.runTickets += 30;
      }
    }
    this.metaSave = recordDiscoveredEcho(this.metaSave, drop.echo.id, drop.echo.shiny);
    this.audio.playEchoAbsorb(drop.echo.shiny);
    const def = ECHO_DEFS[drop.echo.id];
    this.echoToast = {
      echo: drop.echo,
      name: `${drop.echo.shiny ? '🌈 异相·' : ''}${def.name}`,
      statLabel: `${STAT_LABELS[drop.echo.mainStat]} +${drop.echo.mainVal}%`,
      sonataName: SONATA_DEFS[drop.echo.sonata].name,
      ttl: 3.8,
      maxTtl: 3.8,
    };
    this.emitHud();
  }

  private tryReverseCounter(hero: CharacterEntity, silentIfNone = false): void {
    if (!silentIfNone) this.parryAttempts++;
    const metR = this.getWeaponRefine('phrolova', 'augment');
    const metBonus = metR > 0 ? 0.025 + metR * 0.01 : 0;
    const crisisWinMult = this.modeCtrl.hasCrisis('parry_narrow') ? 0.7 : 1;
    const extraWin = (this.getMetaphorLv('golden_ring') * 0.09 + this.metaSave.upgrades.beatBonus * 0.02 + metBonus) * crisisWinMult;
    let countered = 0;

    // Check active Yellow-White Double Parry Rings on enemies/boss!
    for (const e of this.allLivingTargets()) {
      if (e.parryWindowTimer > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) <= 210 + e.radius) {
        if (e.parryWindowTimer <= PARRY_WINDOW_SEC + extraWin) {
          e.parryWindowTimer = 0;
          e.aiState = 'idle';
          e.attackCd = 1.6;
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          const vibCut = e.isBoss && e.echoId === 'dragon_of_dirge' ? e.maxVibration * 0.4 : e.maxVibration * 0.34;
          this.damageVibration(e, vibCut * (1 + this.getMetaphorLv('counter_quake')));
          this.dealDamage(e, 165, this.leader === 'phoebe' ? 'spectro' : 'havoc', this.leader, 0);
          countered++;
        }
      }
    }

    // Also reflect parryable enemy projectiles!
    for (const pr of this.projectiles) {
      if (pr.owner === 'enemy' && pr.parryable && Math.hypot(pr.x - hero.x, pr.y - hero.y) <= 135) {
        pr.owner = this.leader;
        pr.parryable = false;
        pr.kind = 'parried_bolt';
        pr.homing = true;
        pr.damage *= 3.0;
        pr.color = '#fde047';
        pr.vx = -pr.vx * 1.8;
        pr.vy = -pr.vy * 1.8;
        pr.life = 2.4;
        pr.hitIds.clear();
        countered++;
      }
    }

    if (countered > 0) {
      if (silentIfNone) this.parryAttempts += countered;
      this.parryCount += countered;
      this.combo += countered;
      if (this.mode === 'tutorial' && this.tutorialPhrolovaSwitched) this.completeTutorialStep(2);
      if (this.modeCtrl.hecateDrillActive) this.modeCtrl.drillParryStreak += countered;
      if (this.modeCtrl.drillParryStreak >= 4 && this.metaSave.cumulativeStats.fourParryStreak < 4) {
        this.metaSave = {
          ...this.metaSave,
          cumulativeStats: { ...this.metaSave.cumulativeStats, fourParryStreak: 4 },
        };
        this.syncLiveAchievements();
      }
      if (metR > 0) this.addPhrolovaNote('string');
      if (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'parry_thunder') {
        for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 460, this.queryBuf)) this.dealDamage(e, 220, 'spectro', 'echo', 45);
      }
      this.audio.playReverseCounter();
      this.camera.freeze(0.048);
      this.camera.addShake(15);
      this.camera.punchZoom(0.08, 0.42);
      this.camera.triggerImpactFrame('bw', 2);
      this.camera.triggerChromatic(10, 0.28);
      this.camera.triggerSpeedLines(0.92, '#fde047');
      this.camera.addScreenRipple(0.5, 0.5, 480, '#fde047', 0.42, 10);
      this.particles.burst(hero.x, hero.y - 24, 24, { colors: ['#fde047', '#ffffff', '#fb923c'], shape: 'spark', speedMax: 360 });
      this.style.addAction('parry', 68 + countered * 18);
      this.addConcerto(18 + this.getMetaphorLv('golden_ring') * 10);
      this.phoebePrayer = Math.min(100, this.phoebePrayer + this.getMetaphorLv('golden_ring') * 20);
      if (this.getMetaphorLv('scarlet_parry') > 0 || this.getMetaphorLv('perpetual_tuner') > 0) {
        const notes = this.getMetaphorLv('perpetual_tuner') > 0 ? 3 : 2;
        for (let n = 0; n < notes; n++) this.addPhrolovaNote(n % 2 === 0 ? 'string' : 'vocal');
        this.phrolovaAftersound += this.getMetaphorLv('scarlet_parry') + this.getMetaphorLv('perpetual_tuner');
      }
      if (this.getMetaphorLv('counter_quake') > 0) {
        this.shockwaves.push({ x: hero.x, y: hero.y, radius: 22, maxRadius: 260, life: 0.35, maxLife: 0.35, color: '#fde047', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 260, this.queryBuf)) this.damageVibration(e, 95);
      }
      this.pushJudgment(`逆势回击 ×${countered}! 铛——!`, '#fde047');
      this.banter.triggerPair(4, 3, BANTER_LINES.parry[this.parryCount % BANTER_LINES.parry.length], 2.2, 0.5);
    } else if (!silentIfNone) {
      this.pushJudgment('空振~ 等黄白双圈重合!', '#fda4af');
    }
  }

  private damageVibration(e: EchoEnemyEntity, amt: number): void {
    if (e.maxVibration <= 0 || e.staggerTimer > 0) return;
    e.vibration = Math.max(0, e.vibration - amt * (1 + (e.isRed120 || e.isBoss ? this.getMetaphorLv('red_hunter') * 0.3 : 0)));
    if (e.vibration <= 0) {
      e.staggerTimer = 5.0; // 5s paralyzed kneeling state (+50% dmg!)
      this.staggerCount++;
      this.audio.playStaggerBreak();
      this.camera.freeze(0.06);
      this.camera.triggerImpactFrame('gold_crimson', 3);
      this.camera.triggerChromatic(11, 0.34);
      this.camera.triggerSpeedLines(0.95, '#fde047');
      this.camera.punchZoom(0.09, 0.45);
      this.camera.addShake(16);
      this.style.addAction('stagger', 72);
      this.banter.triggerPair(1, 2, BANTER_LINES.stagger[0], 3.0, 0.8);
      this.pushJudgment('破韧瘫痪! 5秒爆发窗口!', '#fde047');
    }
  }

  private applyFrazzle(e: EchoEnemyEntity, stacks: number): void {
    e.frazzleStacks = Math.min(10, e.frazzleStacks + stacks);
  }

  private dealDamage(e: EchoEnemyEntity, raw: number, el: ElementType | 'none', src: 'phoebe' | 'phrolova' | 'hecate' | 'echo' | 'reaction', vibDmg = 0): void {
    // Element Immunity mechanic for Prisms!
    if (e.echoId === 'prism' && e.prismElement && el === e.prismElement) {
      if (this.settings.showDamageNumbers) this.particles.spawnDamage(e.x, e.y - 38, '免疫! 切人', { color: '#cbd5e1', size: 15 });
      return;
    }

    const stats = this.getEchoStats();
    let dmg = raw * this.introAtkBuffMult * (1 + stats.atkPct);
    if (el === 'spectro') dmg *= stats.spectroDmg;
    if (el === 'havoc') dmg *= stats.havocDmg;
    if (e.echoId === 'hoartoise' && !e.tortoiseFlipped) dmg *= 0.25; // 75% armor unless flipped!
    if (e.staggerTimer > 0) dmg *= 1.5;
    if (e.isRed120 || e.isBoss) dmg *= 1 + this.getMetaphorLv('red_hunter') * 0.35;
    if (this.style.rank === 'S' || this.style.rank === 'SSS') dmg *= 1 + this.getMetaphorLv('moonlit_blessing') * 0.45;
    const crit = this.rng.chance(stats.critRate);
    if (crit) dmg *= stats.critDmg;

    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (vibDmg > 0) this.damageVibration(e, vibDmg);
    this.dpsBucketDmg += dmg;
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else if (src === 'hecate') this.hecateDamage += dmg;
    else if (src === 'reaction') this.reactionDamage += dmg;
    else this.echoDamage += dmg;
    if (this.dummyId !== null && e.id === this.dummyId) {
      e.hp = e.maxHp; // immortal dummy!
      this.dummyTotalDmg += dmg;
      this.dummyDmgLog.push({ t: this.timeSec, dmg });
      const sum = this.dummyDmgLog.reduce((a, b) => a + b.dmg, 0);
      this.dummyPeakDps = Math.max(this.dummyPeakDps, sum / 3);
    }

    if (this.settings.showDamageNumbers) {
      this.particles.spawnDamage(e.x + this.rng.range(-12, 12), e.y - 34, dmg, {
        crit,
        color: el === 'spectro' ? '#fde047' : el === 'havoc' ? '#ff6b81' : '#7dd3fc',
      });
    }
    this.audio.playHit(crit);
  }

  private allLivingTargets(): EchoEnemyEntity[] {
    return this.boss ? [...this.enemies, this.boss] : this.enemies;
  }

  private addLilyNode(x: number, y: number, life = 7.0): void {
    if (this.lilyNodes.length > 6) this.lilyNodes.shift();
    this.lilyNodes.push({ x, y, life, maxLife: life, tickCd: 0.25 });
  }

  private updateLilyNodes(dt: number): void {
    const chainLv = this.getMetaphorLv('lily_chain');
    for (let i = this.lilyNodes.length - 1; i >= 0; i--) {
      const ln = this.lilyNodes[i];
      ln.life -= dt;
      if (ln.life <= 0) { this.lilyNodes.splice(i, 1); continue; }
      ln.tickCd -= dt;
    }
    if (chainLv > 0 && this.lilyNodes.length >= 2) {
      for (let i = 0; i < this.lilyNodes.length; i++) {
        for (let j = i + 1; j < this.lilyNodes.length; j++) {
          const a = this.lilyNodes[i];
          const b = this.lilyNodes[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) > 540) continue;
            if (a.tickCd <= 0) {
              for (const e of this.allLivingTargets()) {
                if (distToSegSq(e.x, e.y, a.x, a.y, b.x, b.y) <= (24 + e.radius) ** 2) {
                  this.dealDamage(e, 68 * chainLv, 'havoc', 'reaction', 18);
                }
              }
            }
        }
        if (this.lilyNodes[i].tickCd <= 0) this.lilyNodes[i].tickCd = 0.28;
      }
    }
  }

  private updateMirrorRing(dt: number): void {
    const roaming = this.getMetaphorLv('roaming_sanctuary') > 0;
    const twinLv = this.getMetaphorLv('twin_mirror');
    for (let i = this.mirrorRings.length - 1; i >= 0; i--) {
      const mr = this.mirrorRings[i];
      mr.life -= dt;
      mr.pulseCd -= dt;
      if (roaming && i === this.mirrorRings.length - 1) {
        mr.x += (this.phoebe.x - mr.x) * Math.min(1, dt * 6);
        mr.y += (this.phoebe.y - mr.y) * Math.min(1, dt * 6);
      }
      if ((twinLv > 0 || roaming) && mr.pulseCd <= 0) {
        mr.pulseCd = roaming ? 1.25 : 0.95;
        const hits = this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf);
        for (const e of hits) {
          e.x += (mr.x - e.x) * 0.25;
          e.y += (mr.y - e.y) * 0.25;
          this.dealDamage(e, roaming ? 95 : 45, 'spectro', 'phoebe', 18);
          if (roaming) {
            this.vfx.pillars.push({ x: e.x, y: e.y, width: 26, height: 340, colorKey: 'gold', color: '#fde047', life: 0.4, maxLife: 0.4, delay: 0 });
          }
        }
      }
      if (mr.life <= 0) this.mirrorRings.splice(i, 1);
    }
  }

  private updateHecatePhantom(dt: number): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    h.life -= dt;
    if (h.slashAnim > 0) h.slashAnim -= dt;
    h.actCd -= dt;
    if (h.actCd <= 0) {
      const batonBoost = this.getWeaponRefine('phrolova', 'lethean_elegy') > 0 ? 1.35 : 1;
      h.actCd = 1.6 / batonBoost;
      const note = h.notes[h.noteIndex % h.notes.length];
      h.noteIndex++;
      const t = this.boss ?? this.findNearestEnemy(this.getActiveLeader().x, this.getActiveLeader().y, 580);
      if (t) { h.x = t.x + 48; h.y = t.y; }
      h.slashAnim = 0.28;
      h.slashAngle = 0;
      const r = note === 'vocal' ? 190 : 145;
      const hasBaton = batonBoost > 1;
      this.vfx.spawnRiftSlash(h.x, h.y - 28, Math.random() * Math.PI, r * 1.45, hasBaton ? 24 : 18, hasBaton ? '#fde047' : note === 'vocal' ? '#c084fc' : '#ff2a55');
      this.vfx.spawnSpiderLily(h.x, h.y, r * 0.85, 0.72, '#2d0014', note === 'vocal' ? '#c084fc' : '#ff2a55');
      this.addLilyNode(h.x, h.y, 7.0);
      this.shockwaves.push({ x: h.x, y: h.y, radius: 18, maxRadius: r, life: 0.35, maxLife: 0.35, color: hasBaton ? '#fde047' : note === 'vocal' ? '#c084fc' : '#ff2a55', lineWidth: 8 });
      for (const e of this.enemyHash.queryCircle(h.x, h.y, r, this.queryBuf)) {
        this.dealDamage(e, 145 + this.phrolovaAftersound * 16, 'havoc', 'hecate', 35);
      }
      if (this.getWeaponRefine('phrolova', 'stringmaster') > 0) {
        this.shockwaves.push({ x: h.x, y: h.y, radius: 22, maxRadius: r * 1.25, life: 0.45, maxLife: 0.45, color: '#c084fc', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(h.x, h.y, r * 1.25, this.queryBuf)) {
          this.dealDamage(e, 95, 'havoc', 'reaction', 22);
        }
      }
      // 【三重奏赫卡忒】2 flanking mini sub-Hecates fire synchronized slashes!
      if (this.getMetaphorLv('trio_hecate') > 0) {
        const subMult = 0.65 * this.getMetaphorLv('trio_hecate');
        for (const ox of [-92, 92]) {
          const sx = h.x + ox;
          const sy = h.y + 18;
          this.vfx.spawnRiftSlash(sx, sy - 20, Math.random() * Math.PI, 150, 14, '#fda4af');
          for (const e of this.enemyHash.queryCircle(sx, sy, 130, this.queryBuf)) {
            this.dealDamage(e, 110 * subMult, 'havoc', 'phrolova', 22);
          }
        }
      }
    }
    if (h.life <= 0) this.triggerHecateCurtainCall();
  }

  private resolvePillarCollisions(ent: { x: number; y: number; radius: number }): void {
    for (const ob of this.obstacles) {
      if (ob.broken || ob.minStage > this.biomeStage) continue;
      if (ob.kind !== 'pillar') continue;
      const dx = ent.x - ob.x;
      const dy = ent.y - ob.y;
      const minD = ob.radius + ent.radius;
      const dSq = dx * dx + dy * dy;
      if (dSq > 0 && dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        ent.x = ob.x + (dx / d) * minD;
        ent.y = ob.y + (dy / d) * minD;
      }
    }
  }

  private detonateCrystalBarrel(ob: ArenaObstacle, active: CharacterEntity): void {
    ob.broken = true;
    ob.fuseTimer = 0;
    this.camera.addShake(12);
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 18, maxRadius: 230, life: 0.45, maxLife: 0.45, color: '#fb923c', lineWidth: 12 });
    this.particles.burst(ob.x, ob.y, 26, { colors: ['#fde047', '#fb923c', '#ff2a55'], shape: 'star' });
    this.audio.playStaggerBreak();
    for (const e of this.enemyHash.queryCircle(ob.x, ob.y, 230, this.queryBuf)) {
      this.dealDamage(e, 340, 'havoc', 'echo', 150);
    }
    if (Math.hypot(active.x - ob.x, active.y - ob.y) < 155) this.damagePlayer(18);
  }

  private updateStageHazards(dt: number, active: CharacterEntity): void {
    if (this.biomeStage >= 2 || (this.mode === 'hologram_rush' && this.modeCtrl.hasCrisis('arena_fissures')) || (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'floor_fire')) {
      for (const ob of this.obstacles) {
        if (ob.broken || ob.kind !== 'crystal_barrel' || ob.minStage > this.biomeStage) continue;
        if (ob.fuseTimer > 0) {
          ob.fuseTimer -= dt;
          if (ob.fuseTimer <= 0) this.detonateCrystalBarrel(ob, active);
        }
      }
      for (const f of this.fissures) {
        f.cycleTimer += dt;
        const m = f.cycleTimer % 6.2;
        f.state = m < 3.0 ? 'idle' : m < 4.5 ? 'warn' : 'fire';
        if (f.state === 'fire') {
          f.tickCd -= dt;
          if (f.tickCd <= 0) {
            f.tickCd = 0.3;
            for (const e of this.allLivingTargets()) {
              if (Math.abs(e.x - f.x) < f.w * 0.5 + e.radius && Math.abs(e.y - f.y) < f.h * 0.5 + e.radius) {
                this.dealDamage(e, 60, 'none', 'echo', 18);
              }
            }
            if (!this.phoebeGliding && Math.abs(active.x - f.x) < f.w * 0.5 && Math.abs(active.y - f.y) < f.h * 0.5) this.damagePlayer(14);
          }
        }
      }
    }
    if (this.biomeStage === 3) {
      for (const sp of this.spotlights) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.x < WORLD_MARGIN + 220 || sp.x > WORLD_W - WORLD_MARGIN - 220) sp.vx *= -1;
        if (sp.y < WORLD_MARGIN + 220 || sp.y > WORLD_H - WORLD_MARGIN - 220) sp.vy *= -1;
      }
    }
    if (this.arenaRingActive) {
      this.arenaRingRadius = Math.max(460, this.arenaRingRadius - 12 * dt);
      if (Math.hypot(active.x - WORLD_W / 2, active.y - WORLD_H / 2) > this.arenaRingRadius) {
        this.arenaRingTickCd -= dt;
        if (this.arenaRingTickCd <= 0) { this.arenaRingTickCd = 0.5; this.damagePlayer(18); }
      }
    }
  }

  private updateGroundZones(dt: number, active: CharacterEntity): void {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.life -= dt;
      if (z.kind === 'lamentation_domain' && z.owner === 'friendly') {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.35;
          for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) this.dealDamage(e, z.damage, 'havoc', 'echo', 15);
        }
      } else if (z.kind === 'finale_vortex') {
        z.tickCd -= dt;
        for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
          e.x += (z.x - e.x) * Math.min(1, dt * 2.4);
          e.y += (z.y - e.y) * Math.min(1, dt * 2.4);
          if (z.tickCd <= 0) this.dealDamage(e, z.damage, 'havoc', 'phrolova', 14);
        }
        if (z.tickCd <= 0) z.tickCd = 0.36;
      } else if (z.owner === 'enemy' && (z.kind === 'lamentation_domain' || z.kind === 'enemy_fire' || z.kind === 'frost_sweep')) {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.45;
          if (!this.phoebeGliding && Math.hypot(active.x - z.x, active.y - z.y) < z.radius) this.damagePlayer(z.damage);
        }
      }
      if (z.life <= 0) {
        if (z.kind === 'hecate_petal_bomb' || z.kind === 'boss_red_circle') {
          this.shockwaves.push({ x: z.x, y: z.y, radius: 14, maxRadius: z.radius, life: 0.3, maxLife: 0.3, color: '#ff2a55', lineWidth: 8 });
          if (Math.hypot(active.x - z.x, active.y - z.y) <= z.radius) this.damagePlayer(z.damage);
        }
        this.groundZones.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number, enemyDt: number, active: CharacterEntity): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const step = p.owner === 'enemy' ? enemyDt : dt;
      p.life -= step;
      if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }

      if (p.homing && p.owner !== 'enemy') {
        const t = this.boss ?? this.findNearestEnemy(p.x, p.y, 580);
        if (t) {
          const dx = t.x - p.x; const dy = t.y - p.y; const l = Math.hypot(dx, dy) || 1;
          const spd = Math.hypot(p.vx, p.vy) || 460;
          p.vx += ((dx / l) * spd - p.vx) * Math.min(1, step * 8);
          p.vy += ((dy / l) * spd - p.vy) * Math.min(1, step * 8);
        }
      } else if (p.kind === 'enemy_spike' && p.owner === 'enemy') {
        const dx = active.x - p.x; const dy = active.y - p.y; const l = Math.hypot(dx, dy) || 1;
        const spd = Math.hypot(p.vx, p.vy) || 265;
        p.vx += ((dx / l) * spd - p.vx) * Math.min(1, step * 2.1);
        p.vy += ((dy / l) * spd - p.vy) * Math.min(1, step * 2.1);
        p.rot = Math.atan2(p.vy, p.vx);
      }

      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.rotSpeed * step;

      // Phoebe Mirror Ring Refraction Pull + Triple Prism laser web + 【和光回唱】 2x rainbow beam!
      if (p.owner === 'phoebe' && !p.ringRefracted && this.mirrorRings.length > 0) {
        const hitRing = this.mirrorRings.find((mr) => Math.hypot(p.x - mr.x, p.y - mr.y) < mr.radius);
        if (hitRing) {
          p.ringRefracted = true;
          const lumMult = this.getWeaponRefine('phoebe', 'luminous_hymn') > 0 ? 2.0 : 1.0;
          const beamCol = lumMult > 1 ? '#e879f9' : '#fde047';
          const pts: Array<{ x: number; y: number }> = [{ x: p.x, y: p.y }];
          for (const mr of this.mirrorRings) {
            if (mr.id !== hitRing.id) {
              pts.push({ x: mr.x, y: mr.y });
              for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
                e.x += (mr.x - e.x) * 0.16;
                e.y += (mr.y - e.y) * 0.16;
                this.dealDamage(e, 34 * lumMult * Math.max(1, this.getMetaphorLv('triple_prism')), 'spectro', 'reaction', 8);
              }
            }
          }
          const inside = this.enemyHash.queryCircle(hitRing.x, hitRing.y, hitRing.radius, this.queryBuf);
          for (const e of inside) {
            e.x += (hitRing.x - e.x) * 0.16;
            e.y += (hitRing.y - e.y) * 0.16;
          }
          const bounces = Math.min(3, inside.length);
          for (let b = 0; b < bounces; b++) {
            pts.push({ x: inside[b].x, y: inside[b].y - 16 });
          }
          if (pts.length >= 2) this.vfx.addRefractionBeam(pts, beamCol, lumMult > 1 ? 8 : 6);
        }
      }

      // Solid stone pillar blocking & Stage 2 crystal barrel fuse trigger!
      let blocked = false;
      for (const ob of this.obstacles) {
        if (ob.broken || ob.minStage > this.biomeStage) continue;
        if (Math.hypot(p.x - ob.x, p.y - ob.y) < ob.radius + p.radius) {
          if (ob.kind === 'pillar' && p.owner === 'enemy') {
            blocked = true;
            break;
          }
          if (ob.kind === 'crystal_barrel' && p.owner !== 'enemy' && ob.fuseTimer <= 0) {
            ob.fuseTimer = 0.5;
            this.pushJudgment('共鸣晶桶引信点燃! 0.5s!', '#fb923c');
          }
        }
      }
      if (blocked) { this.projectiles.splice(i, 1); continue; }

      if (p.owner === 'enemy') {
        // Prism Shield reflects enemy projectiles!
        if (this.prismShieldTimer > 0 && Math.hypot(p.x - active.x, p.y - active.y) < 76) {
          p.owner = 'echo'; p.vx *= -1.6; p.vy *= -1.6; p.color = '#c084fc'; p.damage *= 2; continue;
        }
        if (Math.hypot(p.x - active.x, p.y - active.y) < active.radius + p.radius - 4) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      let hit = false;
      for (const e of this.enemyHash.queryCircle(p.x, p.y, p.radius + 10, this.queryBuf)) {
        if (p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);
        if (p.frazzleAdd) this.applyFrazzle(e, p.frazzleAdd);
        if (p.slowSec) e.slowTimer = Math.max(e.slowTimer, p.slowSec);
        if (p.kind === 'skewer_meteor') {
          e.freezeTimer = Math.max(e.freezeTimer, 1.25);
          this.particles.burst(e.x, e.y, 10, { colors: ['#fb923c', '#fde047', '#ef4444'], shape: 'flame', speedMax: 180 });
        }
        this.dealDamage(e, p.damage, p.element, p.owner, p.vibDamage);
        if (p.pierce > 0) p.pierce--;
        else { hit = true; break; }
      }
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  private updateEnemies(dt: number, active: CharacterEntity): void {
    const all = this.allLivingTargets();
    for (let i = all.length - 1; i >= 0; i--) {
      const e = all[i];
      if (e.hp <= 0) {
        this.onEchoKilled(e);
        if (e.isBoss) this.boss = null;
        else {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) this.enemies.splice(idx, 1);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.freezeTimer > 0) e.freezeTimer -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
        if (e.staggerTimer <= 0) e.vibration = e.maxVibration;
        continue;
      }
      if (e.parryWindowTimer > 0) e.parryWindowTimer -= dt;

      // Spectro Frazzle DoT ticks!
      if (e.frazzleStacks > 0) {
        e.frazzleTickCd -= dt;
        if (e.frazzleTickCd <= 0) {
          e.frazzleTickCd = 0.85;
          const fDmg = e.frazzleStacks * 18 * (1 + this.getMetaphorLv('confession_surge') * 0.45);
          this.dealDamage(e, fDmg, 'spectro', 'reaction', 4);
        }
      }

      if (e.isShiny) {
        e.shinyLifeSec -= dt;
        if (e.shinyLifeSec <= 0) {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) this.enemies.splice(idx, 1);
          continue;
        }
      }

      if (e.freezeTimer > 0) continue;

      const dx = active.x - e.x;
      const dy = active.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dreadMult = this.hecatePhantom && !e.isBoss && this.getMetaphorLv('deadpan_dread') > 0 ? 0.5 : 1;
      const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1) * dreadMult;

      // Disguised Chest Mimic ambush!
      if (e.mimicDisguised) {
        if (dist <= 115) {
          e.mimicDisguised = false;
          e.aiState = 'chase';
          this.banter.triggerPair(2, 0, BANTER_LINES.mimic[0], 2.5, 0.5);
          this.damagePlayer(e.damage * (1 + this.getMetaphorLv('mimic_fortune') * 0.35));
        }
        continue;
      }

      // Shiny Echo tries to flee!
      if (e.isShiny) {
        e.x = clamp(e.x - (dx / dist) * spd * dt, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
        e.y = clamp(e.y - (dy / dist) * spd * dt, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
        continue;
      }

      // Echo AI behaviors
      e.attackCd -= dt;
      if (e.echoId === 'gulpuff') {
        const want = dist < 210 ? -spd * 0.7 : dist > 360 ? spd : 0;
        e.x += (dx / dist) * want * dt;
        e.y += (dy / dist) * want * dt;
        if (e.attackCd <= 0 && dist < 520) {
          e.attackCd = 3.1;
          for (let k = -2; k <= 2; k++) {
            const a = Math.atan2(dy, dx) + k * 0.2;
            this.projectiles.push({ id: this.nextEntityId++, owner: 'enemy', kind: 'enemy_bubble', element: 'none', x: e.x, y: e.y - 10, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, radius: 9, damage: e.damage, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 3.2, maxLife: 3.2, rot: 0, rotSpeed: 0, color: '#7dd3fc', hitIds: new Set(), parryable: true });
          }
        }
      } else if (e.echoId === 'prism') {
        if (e.attackCd <= 0 && dist < 480) {
          e.attackCd = 3.2;
          const a = Math.atan2(dy, dx);
          const lx = e.x + Math.cos(a) * 420;
          const ly = e.y + Math.sin(a) * 420;
          this.lasers.push({ x1: e.x, y1: e.y - 12, x2: lx, y2: ly, color: e.prismElement === 'spectro' ? '#facc15' : '#a855f7', width: 8, life: 0.28, maxLife: 0.28, owner: 'enemy' });
          if (distToSegSq(active.x, active.y, e.x, e.y - 12, lx, ly) <= 22 ** 2) this.damagePlayer(e.damage);
        }
      } else if (e.echoId === 'hoartoise') {
        if (!e.tortoiseFlipped && e.aiState === 'attack' && e.aiTimer > 0) {
          e.aiTimer -= dt;
          e.x += e.chargeDirX * spd * 2.85 * dt;
          e.y += e.chargeDirY * spd * 2.85 * dt;
          if (e.aiTimer <= 0) {
            e.aiState = 'chase';
            this.groundZones.push({ id: this.nextEntityId++, kind: 'ice_slow', x: e.x, y: e.y, radius: 74, life: 3.6, maxLife: 3.6, damage: 0, tickCd: 9, owner: 'enemy' });
          }
        } else {
          e.x += (dx / dist) * spd * dt;
          e.y += (dy / dist) * spd * dt;
          if (!e.tortoiseFlipped && e.attackCd <= 0 && dist < 340) {
            e.attackCd = 3.6;
            e.aiState = 'attack';
            e.aiTimer = 0.72;
            e.chargeDirX = dx / dist;
            e.chargeDirY = dy / dist;
            e.parryWindowTimer = 0.56;
            e.parryWindowMax = 0.56;
          }
        }
      } else if (e.echoId === 'cuddle_wuddle' || e.echoId === 'diurnus_knight') {
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        const isTutDummy = this.mode === 'tutorial' && e.id === this.tutorialDummyId;
        const triggerDist = isTutDummy ? 390 : 240;
        if (e.attackCd <= 0 && dist < triggerDist) {
          const win = isTutDummy ? 1.1 : 0.58;
          e.parryWindowTimer = win;
          e.parryWindowMax = win;
          e.attackCd = isTutDummy ? 2.5 : e.isRed120 ? 2.1 : 3.2;
          if (!isTutDummy) {
            this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: active.x, y: active.y, radius: e.echoId === 'cuddle_wuddle' ? 92 : 76, life: 0.62, maxLife: 0.62, damage: e.damage, tickCd: 0, owner: 'enemy' });
          }
        }
      } else if (e.isBoss) {
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        const aggro = DIFFICULTY_DEFS[this.difficulty].bossAggroMult * (this.modeCtrl.hasCrisis('boss_aggro_up') ? 1.35 : 1);
        if (e.echoId === 'sentry_construct' && e.laserActive) {
          e.aiTimer -= dt;
          e.laserAngle += dt * 1.45;
          const lx = e.x + Math.cos(e.laserAngle) * 460;
          const ly = e.y + Math.sin(e.laserAngle) * 460;
          this.lasers.push({ x1: e.x, y1: e.y - 18, x2: lx, y2: ly, color: '#60a5fa', width: 12, life: 0.08, maxLife: 0.08, owner: 'enemy' });
          if (distToSegSq(active.x, active.y, e.x, e.y - 18, lx, ly) <= 26 ** 2) this.damagePlayer(e.damage * 0.75);
          if (e.aiTimer <= 0) e.laserActive = false;
        }
        if (e.echoId === 'nightmare_hecate' && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
          e.phase = 2;
          e.vibration = e.maxVibration;
          e.comboStep = 4;
          e.attackCd = 0.65;
          this.pushJudgment('梦魇·赫卡忒 二阶段四连甩鞭!', '#ff2a55');
        }
        if (e.attackCd <= 0) {
          if (e.echoId === 'sentry_construct') {
            e.attackCd = 3.1 / aggro;
            e.parryWindowTimer = 0.6;
            e.parryWindowMax = 0.6;
            e.comboStep = (e.comboStep + 1) % 2;
            if (e.comboStep === 1) {
              // 360° sweeping ice-blue laser + frost burn zone!
              e.laserActive = true;
              e.aiTimer = 2.6;
              e.laserAngle = Math.atan2(dy, dx) - 0.9;
              this.groundZones.push({ id: this.nextEntityId++, kind: 'frost_sweep', x: active.x, y: active.y, radius: 115, life: 2.8, maxLife: 2.8, damage: e.damage * 0.6, tickCd: 0.25, owner: 'enemy' });
            } else {
              for (let k = 0; k < 10; k++) {
                const a = (k * Math.PI * 2) / 10 + this.timeSec;
                this.projectiles.push({ id: this.nextEntityId++, owner: 'enemy', kind: 'enemy_bubble', element: 'none', x: e.x, y: e.y, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215, radius: 11, damage: e.damage, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 4, maxLife: 4, rot: 0, rotSpeed: 0, color: '#60a5fa', hitIds: new Set(), parryable: k % 2 === 0 });
              }
            }
          } else if (e.echoId === 'dragon_of_dirge') {
            e.attackCd = 2.85 / aggro;
            e.parryWindowTimer = 0.62;
            e.parryWindowMax = 0.62;
            e.comboStep = (e.comboStep + 1) % 2;
            if (e.comboStep === 0) {
              this.groundZones.push({ id: this.nextEntityId++, kind: 'lamentation_domain', x: active.x, y: active.y, radius: 155, life: 6.0, maxLife: 6.0, damage: e.damage * 0.7, tickCd: 0.25, owner: 'enemy' });
            } else {
              // Sky-dive parry ring + 3 tracking fire spikes!
              this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: active.x, y: active.y, radius: 120, life: 0.85, maxLife: 0.85, damage: e.damage * 1.15, tickCd: 0, owner: 'enemy' });
              const baseA = Math.atan2(dy, dx);
              for (let k = -1; k <= 1; k++) {
                const a = baseA + k * 0.3;
                this.projectiles.push({ id: this.nextEntityId++, owner: 'enemy', kind: 'enemy_spike', element: 'none', x: e.x, y: e.y, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270, radius: 12, damage: e.damage * 0.85, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 3.4, maxLife: 3.4, rot: a, rotSpeed: 0, color: '#fb923c', hitIds: new Set(), parryable: true });
              }
            }
          } else {
            // Nightmare Hecate: Phase 2 rapid 4-hit whip parry chain + delayed petal bombs!
            if (e.phase === 2 && e.comboStep > 0) {
              e.comboStep--;
              e.parryWindowTimer = 0.56;
              e.parryWindowMax = 0.56;
              e.attackCd = 0.72 / Math.max(0.85, Math.min(1.25, aggro));
              this.shockwaves.push({ x: e.x, y: e.y, radius: 22, maxRadius: 210, life: 0.28, maxLife: 0.28, color: '#ff2a55', lineWidth: 8 });
              if (e.comboStep === 0) {
                if (this.modeCtrl.hecateDrillActive) {
                  // Training drill: keep looping pure 4-hit parry whip chain cleanly without petal clutter!
                  e.comboStep = 4;
                  e.attackCd = 1.05;
                } else {
                  for (let p = 0; p < 5; p++) {
                    this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: active.x + this.rng.range(-180, 180), y: active.y + this.rng.range(-150, 150), radius: 88, life: 1.0 + p * 0.2, maxLife: 1.0 + p * 0.2, damage: e.damage, tickCd: 0, owner: 'enemy' });
                  }
                  e.attackCd = 2.6 / aggro;
                }
              }
            } else {
              e.parryWindowTimer = 0.6;
              e.parryWindowMax = 0.6;
              if (e.phase === 2) e.comboStep = 3;
              e.attackCd = (e.phase === 2 ? 0.74 : 2.5) / aggro;
              if (!this.modeCtrl.hecateDrillActive) {
                for (let p = 0; p < 3; p++) {
                  this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: active.x + this.rng.range(-150, 150), y: active.y + this.rng.range(-130, 130), radius: 85, life: 1.0 + p * 0.25, maxLife: 1.0 + p * 0.25, damage: e.damage, tickCd: 0, owner: 'enemy' });
                }
              }
            }
          }
        }
      }

      if (!e.isBoss && !e.mimicDisguised) this.resolvePillarCollisions(e);
      e.x = clamp(e.x, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      e.y = clamp(e.y, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      if (dist < e.radius + active.radius - 6) this.damagePlayer(e.damage);
    }
  }

  private onEchoKilled(e: EchoEnemyEntity): void {
    this.kills++;
    this.particles.burst(e.x, e.y, e.isBoss || e.isRed120 ? 34 : 10, { colors: e.isShiny ? ['#f472b6', '#fde047', '#38bdf8'] : ['#fde047', '#fb7185', '#fff'], shape: 'star' });

    // Spread Frazzle on death metaphor + 【光噪核连锁】 nuclear detonation!
    if (e.frazzleStacks > 0 && (this.getMetaphorLv('frazzle_spread') > 0 || this.getMetaphorLv('frazzle_detonation') > 0)) {
      const detLv = this.getMetaphorLv('frazzle_detonation');
      const r = detLv > 0 ? 220 : 200;
      if (detLv > 0) {
        this.shockwaves.push({ x: e.x, y: e.y, radius: 14, maxRadius: r, life: 0.36, maxLife: 0.36, color: '#fde047', lineWidth: 10 });
        this.particles.burst(e.x, e.y, 12, { colors: ['#fde047', '#ffffff', '#38bdf8'], shape: 'star', speedMax: 240 });
      }
      for (const n of this.enemyHash.queryCircle(e.x, e.y, r, this.queryBuf)) {
        if (n.id === e.id) continue;
        this.applyFrazzle(n, detLv > 0 ? 4 : 3);
        if (detLv > 0) this.dealDamage(n, 165 * detLv, 'spectro', 'phoebe', 24);
      }
    }
    // 【血幕狂欢】kills during Maestro extend Hecate duration by +0.4s (cap +12s)!
    if (this.hecatePhantom && this.getMetaphorLv('blood_encore') > 0 && this.hecateExtendedSec < 12) {
      this.hecatePhantom.life += 0.4;
      this.hecateExtendedSec += 0.4;
    }

    // Echo Drop + Tuner drop! (Elite/Red120/Boss drop Tuners!)
    if (e.isBoss) this.tuners += 3;
    else if (e.isRed120) this.tuners += 3;
    else if (e.isElite && this.rng.chance(0.65)) this.tuners += 1;

    const db = computeDataBank(this.metaSave);
    const dropChance = e.isBoss || e.isShiny || e.isRed120 || e.echoId === 'chest_mimic' || (this.mode === 'tutorial' && e.id === this.tutorialDummyId) ? 1.0 : e.isElite ? 0.45 : 0.22;
    if (this.rng.chance(dropChance + this.metaSave.upgrades.skewerRate * 0.04)) {
      const goldBoost = this.rng.chance(db.goldBonusPct / 100);
      const echoInst = rollEchoInstance(e.echoId, this.rng, { shiny: e.isShiny || this.rng.chance(db.shinyBonusPct / 100), forceGold: e.isRed120 || e.isBoss || goldBoost || this.mode === 'tutorial' });
      this.echoDrops.push({ id: this.nextEntityId++, echo: echoInst, x: e.x, y: e.y, bobPhase: this.rng.range(0, 6), life: 36 });
    }
    if (this.mode === 'tutorial' && e.id === this.tutorialDummyId) {
      this.tutorialDummyId = null;
      if (!this.tutorialSteps[3]) this.pushJudgment('太棒了！靠近按 [F] 吸收掉落声骸！', '#fde047');
    }

    this.pickups.push({ id: this.nextEntityId++, kind: 'xp', x: e.x, y: e.y, vx: this.rng.range(-40, 40), vy: this.rng.range(-40, 40), value: e.xpValue, bobPhase: 0, magnetized: false, life: 30 });
    if (e.echoId === 'chest_mimic' || e.isRed120 || this.rng.chance(0.08)) {
      this.pickups.push({ id: this.nextEntityId++, kind: 'skewer', x: e.x + 14, y: e.y, vx: 0, vy: 0, value: 26, bobPhase: 0, magnetized: false, life: 24 });
    }
    if (e.isRed120) {
      this.redMobsKilled++;
      this.runTickets += 120;
      this.camera.freeze(0.065);
      this.camera.triggerImpactFrame('gold_crimson', 3);
      this.camera.triggerChromatic(14, 0.48);
      this.camera.triggerSpeedLines(1.0, '#fde047');
      this.camera.punchZoom(0.11, 0.48);
      this.camera.addShake(20);
      this.vfx.spawnScreenCrack(0.5, 0.5, '#ff1744', 0.85, 14);
      this.pushJudgment('🏆 屠红名成功! 掉落极品金声骸!', '#fde047');
    }

    if (e.isBoss) {
      this.pendingDpsMarker = 'boss';
      const bid = e.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate';
      this.defeatedBosses.push(bid);
      if (this.mode === 'hologram_rush') {
        if (this.modeCtrl.bossRushStage < 2) {
          this.modeCtrl.bossRushInterlude = 3.0;
          this.pushJudgment(`击败 ${BOSS_ECHO_META[bid].name}! 3秒后迎来下一位!`, '#fde047');
        } else {
          this.finishRun(true);
        }
      } else if (this.mode === 'tower' || this.mode === 'training') {
        // Tower advances via 3 reward doors; training stays open!
      } else if (bid === 'sentry_construct') {
        this.enterIntermission(2);
      } else if (bid === 'dragon_of_dirge') {
        this.enterIntermission(3);
      } else if (!this.isEndless) {
        this.finishRun(true);
      }
    }
  }

  private damagePlayer(raw: number): void {
    const active = this.getActiveLeader();
    if (active.invulnTimer > 0) return;
    // 【大草帽绝对领域】every 12s auto-blocks 1 hit & counter-stuns nearby enemies!
    if (this.getMetaphorLv('strawhat_aegis') > 0 && this.aegisCooldown <= 0) {
      this.aegisCooldown = 12;
      active.invulnTimer = 0.85;
      this.shockwaves.push({ x: active.x, y: active.y, radius: 22, maxRadius: 260, life: 0.42, maxLife: 0.42, color: '#fde047', lineWidth: 10 });
      this.vfx.spawnFeathers(active.x, active.y, '#fde047', 16);
      for (const e of this.enemyHash.queryCircle(active.x, active.y, 260, this.queryBuf)) {
        e.freezeTimer = Math.max(e.freezeTimer, 2.0);
        this.damageVibration(e, 75);
      }
      this.pushJudgment('大草帽绝对领域 · 免疫反震!', '#fde047');
      return;
    }
    if (this.mode === 'tutorial') return; // Zero-death safe tutorial lawn!
    if (this.mode === 'training' && this.modeCtrl.trainingFlags.infiniteHp) return;
    if (this.modeCtrl.hecateDrillActive) this.modeCtrl.drillParryStreak = 0;
    const armorMult = this.hoartoiseArmorTimer > 0 ? 0.5 : 1;
    const defMult = 100 / (100 + this.getEchoStats().flatDef * 0.4);
    const qMult = 1 + this.getMetaphorLv('counter_quake') * 0.15;
    const dmg = Math.max(4, Math.round(raw * armorMult * defMult * qMult));
    this.hp -= dmg;
    active.invulnTimer = 0.75;
    active.hitFlash = 0.25;
    this.combo = 0;
    const pen = this.style.penalizeHit();
    this.camera.addShake(9);
    this.audio.playPlayerHurt();
    this.particles.spawnDamage(active.x, active.y - 68, `-${dmg} (${pen.prevRank}→${pen.newRank})`, { crit: true, color: '#ff6b81', size: 22 });
    if (this.hp <= 0) {
      this.hp = 0;
      this.finishRun(false);
    }
  }

  private updatePickups(dt: number, active: CharacterEntity): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { this.pickups.splice(i, 1); continue; }
      const dx = active.x - pk.x; const dy = active.y - pk.y; const d = Math.hypot(dx, dy) || 1;
      if (d < 155 || pk.magnetized) { pk.magnetized = true; pk.vx = (dx / d) * 480; pk.vy = (dy / d) * 480; }
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
      if (d < 34) {
        if (pk.kind === 'xp') {
          this.xp += pk.value;
          if (this.xp >= this.xpNext) this.levelUp();
        } else if (pk.kind === 'skewer') {
          const blockSkewer = this.modeCtrl.hasCrisis('no_skewer') || (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'crit_no_heal');
          if (!blockSkewer) {
            this.hp = Math.min(this.maxHp, this.hp + pk.value);
            this.metaSave.cumulativeStats.skewers += 1;
          }
        } else {
          this.runTickets += pk.value;
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private levelUp(): void {
    this.xp -= this.xpNext;
    this.level++;
    this.xpNext = Math.round(52 + this.level * 26);
    this.forceGoldNextLevelUp = false;
    this.openLevelUpChoices();
  }

  private openLevelUpChoices(): void {
    this.camera.reset(this.getShakeDomTargets());
    this.audio.playLevelUp();
    this.audio.pause();
    const available = [...ALL_METAPHOR_IDS].filter((id) => (this.metaphors.get(id) ?? 0) < METAPHOR_DEFS[id].maxLevel);
    const goldPool = available.filter((id) => METAPHOR_DEFS[id].isMetamorphosis);
    const normalPool = available.filter((id) => !METAPHOR_DEFS[id].isMetamorphosis);
    this.rng.shuffle(goldPool);
    this.rng.shuffle(normalPool);
    const picked: UpgradeMetaphorId[] = [];
    if ((this.forceAllMetamorph || this.forceGoldNextLevelUp) && goldPool.length > 0) {
      picked.push(...goldPool.slice(0, 3));
    } else {
      // Guarantee at least 1 golden 【心象蜕变】 card per Level Up!
      if (goldPool.length > 0) picked.push(goldPool[0]);
      const rest = [...goldPool.slice(1), ...normalPool];
      this.rng.shuffle(rest);
      while (picked.length < 3 && rest.length > 0) picked.push(rest.shift()!);
    }
    this.forceGoldNextLevelUp = false;
    this.upgradeChoices = picked.map((id) => {
      const d = METAPHOR_DEFS[id];
      return { id, name: d.name, owner: d.owner, level: (this.metaphors.get(id) ?? 0) + 1, maxLevel: d.maxLevel, icon: d.icon, tag: d.tag, description: d.description, tradeoff: d.tradeoff, flavor: d.flavor, isMetamorphosis: d.isMetamorphosis };
    });
    this.phase = 'levelup';
    this.emitHud();
  }

  selectUpgrade(id: UpgradeMetaphorId): void {
    this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
    if (id === 'moonlit_blessing') {
      this.baseMaxHp = Math.max(50, Math.round(this.baseMaxHp * 0.85));
      this.syncMaxHpFromEchoes();
    }
    this.phase = 'playing';
    this.loop?.resetClock();
    this.audio.resume();
    this.input.clearPending();
    if (this.mode === 'tower' && this.pendingDoorReward) {
      this.pendingDoorReward = null;
      this.startTowerFloor(this.modeCtrl.towerFloor + 1);
    }
    this.emitHud();
  }

  private updateEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const r = this.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) this.shockwaves.splice(i, 1);
      else r.radius = r.maxRadius * (1 - Math.pow(r.life / r.maxLife, 3));
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      if ((this.lasers[i].life -= dt) <= 0) this.lasers.splice(i, 1);
    }
    for (let i = this.overheadBubbles.length - 1; i >= 0; i--) {
      if ((this.overheadBubbles[i].life -= dt) <= 0) this.overheadBubbles.splice(i, 1);
    }
  }

  private findNearestEnemy(x: number, y: number, maxD: number): EchoEnemyEntity | null {
    let best: EchoEnemyEntity | null = null;
    let bd = maxD * maxD;
    for (const e of this.enemyHash.queryCircle(x, y, maxD, this.queryBuf)) {
      if (e.mimicDisguised) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private finishRun(victory: boolean): void {
    this.audio.stop();
    if (victory) {
      this.deathShakeTimer = 0;
      this.camera.reset(this.getShakeDomTargets());
      this.audio.playVictory();
    } else {
      // Allow a brief <=0.3s decaying death thump, then fixedUpdate hard-resets CameraDirector!
      this.deathShakeTimer = 0.3;
      this.camera.clampForDeath(0.3);
      this.audio.playGameOver();
    }
    const mult = DIFFICULTY_DEFS[this.difficulty].ticketMult;
    const ticketsEarned = Math.round((this.runTickets + this.timeSec / 12 + (victory ? 160 : 0)) * mult);
    const astriteEarned = Math.round(
      (victory ? 320 : 80) +
      this.redMobsKilled * 160 +
      (this.mode === 'hologram_rush' && victory ? (calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)) * 30) : 0) +
      (this.mode === 'tower' ? this.modeCtrl.towerTotalStars * 25 : 0) +
      Math.floor(this.kills / 10) * 5
    );
    const prevAchSet = new Set(this.metaSave.unlockedAchievements);
    const phoebeW = this.metaSave.equippedWeapons.phoebe;
    const phrolovaW = this.metaSave.equippedWeapons.phrolova;
    const hologramStars = this.mode === 'hologram_rush' ? calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)) : undefined;
    const hologramEmblem = (victory && this.difficulty === 'hologram') || (victory && this.mode === 'hologram_rush');
    const summary: RunSummary = {
      victory,
      endless: this.isEndless,
      seed: this.currentSeed,
      mode: this.mode,
      difficulty: this.difficulty,
      survivalSec: Math.round(this.timeSec),
      exactTimeSec: Number(this.timeSec.toFixed(2)),
      hologramStars,
      towerFloor: this.mode === 'tower' ? this.modeCtrl.towerFloor : undefined,
      towerStars: this.mode === 'tower' ? this.modeCtrl.towerTotalStars : undefined,
      pickedMetamorphNames: this.pickedMetamorphIds.map((id) => METAPHOR_DEFS[id].name),
      level: this.level,
      kills: this.kills,
      ticketsEarned,
      parryCount: this.parryCount,
      staggerCount: this.staggerCount,
      perfectDodges: this.perfectDodges,
      concertoSwitches: this.concertoSwitches,
      echoCasts: this.echoCasts,
      echoesAbsorbed: this.echoesAbsorbed,
      shinyAbsorbed: this.shinyAbsorbed,
      redMobsKilled: this.redMobsKilled,
      bestStyleRank: this.style.bestRank,
      phoebeDamage: Math.round(this.phoebeDamage),
      phrolovaDamage: Math.round(this.phrolovaDamage),
      echoDamage: Math.round(this.echoDamage),
      mainEcho: this.equippedEchoes[0] ?? null,
      equippedEchoes: [...this.equippedEchoes],
      activeSonatas: computeSonataBonuses(this.equippedEchoes),
      metaphors: Array.from(this.metaphors.entries()).map(([id, level]) => ({ id, level })),
      defeatedBosses: [...this.defeatedBosses],
      title: hologramEmblem ? '全息6·双生共鸣传说' : this.redMobsKilled > 0 ? '屠红名战神' : victory ? '拉古那协奏冠军' : '声骸觉醒见习生',
      commentary: `“逆势回击 ${this.parryCount} 次 · 极限闪避 ${this.perfectDodges} 次 · 吸收声骸 ${this.echoesAbsorbed} 枚！”`,
      phoebeEmote: victory ? 1 : 5,
      phrolovaEmote: this.redMobsKilled > 0 ? 4 : victory ? 2 : 5,
      hologramEmblem,
      astriteEarned,
      dpsSamples: [...this.dpsSamples],
      peakDps: Math.max(this.peakDps, this.dpsBucketDmg),
      damageBreakdown: {
        phoebe: Math.round(this.phoebeDamage),
        phrolova: Math.round(this.phrolovaDamage),
        hecate: Math.round(this.hecateDamage),
        echo: Math.round(this.echoDamage),
        reaction: Math.round(this.reactionDamage),
      },
      parryAttempts: Math.max(this.parryCount, this.parryAttempts),
      equippedPhoebeWeapon: phoebeW && (this.metaSave.weapons[phoebeW] ?? 0) > 0 ? { id: phoebeW, refine: this.metaSave.weapons[phoebeW]! } : null,
      equippedPhrolovaWeapon: phrolovaW && (this.metaSave.weapons[phrolovaW] ?? 0) > 0 ? { id: phrolovaW, refine: this.metaSave.weapons[phrolovaW]! } : null,
      phoebeSkinId: this.metaSave.equippedSkins.phoebe,
      phrolovaSkinId: this.metaSave.equippedSkins.phrolova,
      newlyUnlockedAchievements: [],
    };
    this.metaSave = applyRunToMeta(this.metaSave, summary);
    summary.newlyUnlockedAchievements = this.metaSave.unlockedAchievements.filter((id) => !prevAchSet.has(id));
    this.summary = summary;
    this.phase = victory ? 'victory' : 'gameover';
    this.emitHud();
  }

  private buildRadarDots(): RadarDot[] {
    const active = this.getActiveLeader();
    const dots: RadarDot[] = [{ nx: active.x / WORLD_W, ny: active.y / WORLD_H, kind: 'player' }];
    if (this.boss) dots.push({ nx: this.boss.x / WORLD_W, ny: this.boss.y / WORLD_H, kind: 'boss' });
    for (const d of this.echoDrops) dots.push({ nx: d.x / WORLD_W, ny: d.y / WORLD_H, kind: 'echo_drop' });
    if (this.biomeStage === 3) for (const s of this.spotlights) dots.push({ nx: s.x / WORLD_W, ny: s.y / WORLD_H, kind: 'spotlight', r: s.radius / WORLD_W });
    for (const e of this.enemies) {
      if (e.isRed120) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'red120' });
      else if (e.isShiny) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'shiny' });
      else if (e.mimicDisguised) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'chest' });
      else if (e.isElite) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'elite' });
      else dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'enemy' });
    }
    return dots;
  }

  private render(): void {
    if (!this.renderer) return;
    const mp = this.input.getMouseScreenPos();
    const bp = this.audio.getBeatPhase();
    const beatPulse = Math.pow(Math.max(0, 1 - bp * 2.4), 2);
    const allowRenderShake = this.phase === 'playing' || (this.phase === 'gameover' && this.deathShakeTimer > 0);
    if (!allowRenderShake) {
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
      this.camera.shakeOffsetX = 0;
      this.camera.shakeOffsetY = 0;
      if (this.phase === 'menu') this.camera.zoom = 1;
    }
    const activeHero = this.getActiveLeader();
    this.renderer.render(
      this.ctx,
      {
        timeSec: this.timeSec,
        beatPulse,
        vfxQuality: this.settings.vfxQuality,
        vfx: this.vfx,
        camera: this.camera,
        biomeStage: this.biomeStage,
        arenaRingRadius: this.arenaRingRadius,
        arenaRingActive: this.arenaRingActive,
        timeFreezeActive: this.timeFreezeTimer > 0,
        camX: this.camX,
        camY: this.camY,
        shakeX: allowRenderShake ? this.camera.shakeOffsetX : 0,
        shakeY: allowRenderShake ? this.camera.shakeOffsetY : 0,
        activeHeroX: activeHero.x,
        activeHeroY: activeHero.y,
        showParryPrompt: this.mode === 'tutorial' || this.parryHintsShown <= 3,
        viewW: this.viewW,
        viewH: this.viewH,
        leaderId: this.leader,
        phoebe: this.phoebe,
        phoebeAnim: this.lastPhoebeAnim,
        phoebeStance: this.phoebeStance,
        phoebeSkinId: this.metaSave.equippedSkins.phoebe,
        phoebeWeaponId: this.metaSave.equippedWeapons.phoebe,
        phoebeHaloColor: SKIN_DEFS[this.metaSave.equippedSkins.phoebe]?.haloColor,
        phoebeTrailColor: SKIN_DEFS[this.metaSave.equippedSkins.phoebe]?.trailColor,
        phrolova: this.phrolova,
        phrolovaAnim: this.lastPhrolovaAnim,
        phrolovaReincarnation: this.phrolovaReincarnation,
        phrolovaSkinId: this.metaSave.equippedSkins.phrolova,
        phrolovaWeaponId: this.metaSave.equippedWeapons.phrolova,
        phrolovaHaloColor: SKIN_DEFS[this.metaSave.equippedSkins.phrolova]?.haloColor,
        phrolovaTrailColor: SKIN_DEFS[this.metaSave.equippedSkins.phrolova]?.trailColor,
        phrolovaMaestroActive: this.hecatePhantom !== null,
        mirrorRings: this.mirrorRings,
        hecatePhantom: this.hecatePhantom,
        trioHecateActive: this.hecatePhantom !== null && this.getMetaphorLv('trio_hecate') > 0,
        lilyNodes: this.lilyNodes,
        lilyChainActive: this.getMetaphorLv('lily_chain') > 0,
        phoebeGliding: this.phoebeGliding,
        phoebeStamina: this.phoebeStamina,
        aegisReady: this.getMetaphorLv('strawhat_aegis') > 0 && this.aegisCooldown <= 0,
        grappleAnchors: this.grappleAnchors,
        grappleState: this.grappleState,
        grappleLockTarget: this.phase === 'playing' && !this.grappleState && this.grappleCooldown <= 0 ? this.getSmartGrappleTarget(this.getActiveLeader(), mp.x + this.camX, mp.y + this.camY) : null,
        intermissionActive: this.intermissionActive,
        arenaHalfW: this.arenaHalfW,
        arenaHalfH: this.arenaHalfH,
        towerChoosingDoor: this.mode === 'tower' && this.modeCtrl.towerChoosingDoor,
        inSpotlight: this.inSpotlight,
        obstacles: this.obstacles,
        picnicPads: this.picnicPads,
        fissures: this.fissures,
        spotlights: this.spotlights,
        enemies: this.enemies,
        boss: this.boss,
        echoDrops: this.echoDrops,
        groundZones: this.groundZones,
        projectiles: this.projectiles,
        pickups: this.pickups,
        shockwaves: this.shockwaves,
        lasers: this.lasers,
        overheadBubbles: this.overheadBubbles,
        mouseWorldX: mp.x + this.camX,
        mouseWorldY: mp.y + this.camY,
        isPlaying: this.phase === 'playing',
      },
      this.particles
    );
  }

  private emitHud(): void {
    const active = this.getActiveLeader();
    const nearbyDrop = this.echoDrops.find((d) => Math.hypot(d.x - active.x, d.y - active.y) < 125);
    const tier = this.style.getTier();
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      biomeStage: this.biomeStage,
      biomeName: BIOME_DEFS[this.biomeStage].name,
      seed: this.currentSeed,
      timeSec: this.timeSec,
      maxTimeSec: RUN_DURATION_SEC,
      leader: this.leader,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      xp: this.xp,
      xpNext: this.xpNext,
      level: this.level,
      kills: this.kills,
      tickets: this.runTickets,
      phoebePrayer: Math.round(this.phoebePrayer),
      phoebeFervor: Math.round(this.phoebeFervor),
      phoebeStance: this.phoebeStance,
      phoebeSkillCd: this.phoebeSkillCd,
      phoebeMirrorActive: this.mirrorRings.length > 0,
      phoebeMirrorCount: this.mirrorRings.length,
      phoebeLibCd: this.phoebeLibCd,
      phoebeLibMaxCd: this.phoebeLibMaxCd,
      phoebeHeavyReady: this.phoebeHeavyReady,
      phoebeGliding: this.phoebeGliding,
      phoebeStamina: Math.round(this.phoebeStamina),
      grappleReady: this.grappleCooldown <= 0,
      grappleLockedBoss: Boolean(this.boss && this.boss.staggerTimer > 0 && Math.hypot(this.boss.x - active.x, this.boss.y - active.y) <= 780),
      aegisReady: this.getMetaphorLv('strawhat_aegis') > 0 && this.aegisCooldown <= 0,
      phrolovaNotes: [...this.phrolovaNotes],
      phrolovaAftersound: this.phrolovaAftersound,
      phrolovaReincarnation: this.phrolovaReincarnation,
      phrolovaTuned: this.phrolovaTuned,
      phrolovaMaestroActive: this.hecatePhantom !== null,
      phrolovaMaestroRemaining: this.hecatePhantom ? this.hecatePhantom.life : 0,
      phrolovaSkillCd: this.phrolovaSkillCd,
      phrolovaLibCd: this.phrolovaLibCd,
      concerto: Math.round(this.concerto),
      dodgeCdRatio: clamp(1 - active.dodgeCooldown / 0.65, 0, 1),
      dodgeCounterReady: this.dodgeCounterTimer > 0,
      timeFreezeActive: this.timeFreezeTimer > 0,
      echoSkillCd: this.echoSkillCd,
      echoSkillMaxCd: this.echoSkillMaxCd,
      echoCostUsed: totalEchoCost(this.equippedEchoes),
      echoCostMax: MAX_ECHO_COST,
      tuners: this.tuners,
      equippedEchoes: [...this.equippedEchoes],
      echoInventory: [...this.echoInventory],
      activeSonatas: computeSonataBonuses(this.equippedEchoes),
      heroStats: (() => {
        const st = this.getEchoStats();
        return {
          critRate: Math.round(st.critRate * 100),
          critDmg: Math.round(st.critDmg * 100),
          spectroDmg: Math.round(st.spectroDmg * 100),
          havocDmg: Math.round(st.havocDmg * 100),
          energyRegen: Math.round(st.energyRegen * 100),
          atkPct: Math.round(st.atkPct * 100),
          flatDef: Math.round(st.flatDef),
          bonusHp: Math.round(st.bonusHp),
        };
      })(),
      nearbyEchoDropName: nearbyDrop ? `${nearbyDrop.echo.shiny ? '🌈 异相·' : ''}${ECHO_DEFS[nearbyDrop.echo.id].name} (${nearbyDrop.echo.cost}C)` : null,
      hasTunableGoldEcho: this.tuners > 0 && this.echoInventory.some((e) => e.rarity === 'gold' && (!e.subStats || e.subStats.length === 0)),
      showComboHints: this.settings.showComboHints,
      comboHintText: (() => {
        if (this.mode === 'tutorial') {
          if (!this.tutorialSteps[0]) return '步骤 1：WASD 移动 + 菲比长按 Shift 御杖滑行 1 秒';
          if (!this.tutorialSteps[1]) return '步骤 2：按 E 放镜之环，再长按 E/左键 切形态打星辉重击';
          if (!this.tutorialSteps[2]) return '步骤 3：按 Tab 切弗洛洛，等黄白双圈重合按 Space 弹反！';
          if (!this.tutorialSteps[3]) return this.tutorialAbsorbed ? '步骤 4：太好了！现在按 Q 释放声骸技能！' : '步骤 4：击倒教学木桩，靠近按 F 吸收声骸，再按 Q 释放';
          if (!this.tutorialSteps[4]) return '步骤 5：瞄准发光锚点按 T 钩锁飞跃！';
          return '🎉 新手教学全部完成！即将返回主菜单...';
        }
        if (this.boss && this.boss.staggerTimer > 0 && this.grappleCooldown <= 0) return 'Boss 破韧！按 T 钩锁下落猛击！';
        if (this.concerto >= 100) return '协奏满！按 Tab 触发变奏切人！';
        if (this.leader === 'phrolova' && this.phrolovaTuned && !this.hecatePhantom) return '定音就绪！按 R 召唤赫卡忒！';
        if (this.leader === 'phrolova' && this.phrolovaNotes.length >= 6) return '6 乐声满！长按左键 · 谱曲终末！';
        if (this.leader === 'phoebe' && this.phoebePrayer >= 100) return '祈愿满！长按 E·告解 / 长按左键·赦罪';
        const parryNear = this.allLivingTargets().some((e) => e.parryWindowTimer > 0 && Math.hypot(e.x - active.x, e.y - active.y) <= 340);
        if (parryNear) return '黄白双圈闪烁！按 Space 逆势回击！';
        return null;
      })(),
      dodgeCooldownSec: Math.max(0, active.dodgeCooldown),
      grappleCooldownSec: Math.max(0, this.grappleCooldown),
      tutorialActive: this.mode === 'tutorial',
      tutorialSteps: [...this.tutorialSteps],
      tutorialCompleteBanner: this.mode === 'tutorial' && this.tutorialSteps.every(Boolean),
      intermissionActive: this.intermissionActive,
      intermissionSec: Math.max(0, this.intermissionSec),
      intermissionNextStage: this.intermissionNextStage,
      lastTuneFeedback: this.lastTuneFeedback,
      hologramStars: calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)),
      hologramBossIndex: this.modeCtrl.bossRushStage,
      hologramInterludeSec: Math.max(0, this.modeCtrl.bossRushInterlude),
      towerFloor: this.modeCtrl.towerFloor,
      towerTotalStars: this.modeCtrl.towerTotalStars,
      towerAffixName: this.modeCtrl.towerAffix.name,
      towerAffixDesc: this.modeCtrl.towerAffix.desc,
      towerFloorTimeSec: this.modeCtrl.towerFloorTimeSec,
      towerChoosingDoor: this.modeCtrl.towerChoosingDoor,
      towerIsBossFloor: this.modeCtrl.towerFloor % 3 === 0,
      trainingFlags: { ...this.modeCtrl.trainingFlags },
      dummyActive: this.dummyId !== null,
      dummyDps3s: this.dummyDmgLog.reduce((a, b) => a + b.dmg, 0) / 3,
      dummyPeakDps: this.dummyPeakDps,
      dummyTotalDmg: this.dummyTotalDmg,
      hecateDrillActive: this.modeCtrl.hecateDrillActive,
      drillParryStreak: this.modeCtrl.drillParryStreak,
      styleRank: this.style.rank,
      styleProgress: this.style.getProgressRatio(),
      styleFresh: this.style.lastFresh,
      styleLabel: tier.label,
      parryCount: this.parryCount,
      staggerCount: this.staggerCount,
      perfectDodges: this.perfectDodges,
      redMobsKilled: this.redMobsKilled,
      inSpotlight: this.inSpotlight,
      combo: this.combo,
      lastJudgment: this.lastJudgment ? { id: this.lastJudgment.id, text: this.lastJudgment.text, color: this.lastJudgment.color } : null,
      beatPhase: this.audio.getBeatPhase(),
      beatIndex: this.audio.getBeatIndexInBar(),
      phoebeSkinId: this.metaSave.equippedSkins.phoebe,
      phrolovaSkinId: this.metaSave.equippedSkins.phrolova,
      phoebeEmote: this.banter.phoebeEmote,
      phrolovaEmote: this.banter.phrolovaEmote,
      phoebeBanter: this.banter.phoebeBanter ? { ...this.banter.phoebeBanter } : null,
      phrolovaBanter: this.banter.phrolovaBanter ? { ...this.banter.phrolovaBanter } : null,
      concertoSplash: this.concertoSplash ? { ...this.concertoSplash } : null,
      echoToast: this.echoToast ? { ...this.echoToast } : null,
      activeBoss: this.boss ? {
        id: this.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate',
        name: BOSS_ECHO_META[this.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'].name,
        hp: Math.max(0, Math.round(this.boss.hp)),
        maxHp: this.boss.maxHp,
        vibration: Math.round(this.boss.vibration),
        maxVibration: this.boss.maxVibration,
        staggered: this.boss.staggerTimer > 0,
        phase: this.boss.phase,
      } : null,
      bossBanner: this.bossBanner ? { ...this.bossBanner } : null,
      biomeBanner: this.biomeBanner ? { ...this.biomeBanner } : null,
      radarDots: this.buildRadarDots(),
      arenaRingRatio: this.arenaRingActive ? clamp(this.arenaRingRadius / 1400, 0, 1) : 1,
      upgradeChoices: this.upgradeChoices,
      metaphors: Array.from(this.metaphors.entries()).map(([id, level]) => ({ id, level })),
      summary: this.summary,
      isEndless: this.isEndless,
    });
  }
}
