import { loadGameAssets, type LoadedAssets } from '../engine/AssetLoader';
import { AudioBeatEngine } from '../engine/AudioBeatEngine';
import { GameLoop } from '../engine/GameLoop';
import { InputManager } from '../engine/InputManager';
import { ParticleSystem } from '../engine/ParticleSystem';
import { SeededRNG, getDailySeed } from '../engine/SeededRNG';
import { SpatialHash } from '../engine/SpatialHash';
import { SpriteAnimator, type SpriteAnimState } from '../engine/SpriteAnimator';
import { BANTER_LINES, BanterSystem, EMOTE_CATALOG } from './BanterSystem';
import { DirectorSystem } from './DirectorSystem';
import {
  ECHO_DEFS,
  SONATA_DEFS,
  STAT_LABELS,
  computeSonataBonuses,
  createStarterEchoes,
  rollEchoInstance,
  smartAutoEquip,
  totalEchoCost,
} from './EchoSystem';
import type {
  ArenaObstacle,
  CharacterEntity,
  EchoEnemyEntity,
  FissureVent,
  FloatingEchoDrop,
  GroundZone,
  HecatePhantomEntity,
  LaserBeam,
  MirrorRingEntity,
  OverheadEmoteBubble,
  PicnicPad,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
  Spotlight,
} from './Entities';
import { applyRunToMeta, loadMetaSave, loadSettings, recordDiscoveredEcho, saveMetaSave, saveSettings } from './MetaStorage';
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
  private readonly enemyHash = new SpatialHash<EchoEnemyEntity>(112);
  private readonly queryBuf: EchoEnemyEntity[] = [];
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
  private mirrorRing: MirrorRingEntity | null = null;

  // Phrolova Resonance Circuit
  private phrolovaNotes: PhrolovaNoteType[] = [];
  private phrolovaAftersound = 0;
  private phrolovaReincarnation = false;
  private phrolovaTuned = false;
  private phrolovaCombo = 0;
  private phrolovaSkillCd = 0;
  private phrolovaLibCd = 0;
  private hecatePhantom: HecatePhantomEntity | null = null;

  // Shared WuWa Combat Systems
  private concerto = 0;
  private attackCd = 0;
  private partnerAutoCd = 0.8;
  private dodgeCounterTimer = 0;
  private timeFreezeTimer = 0;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private introAtkBuffTimer = 0; // Moonlit Clouds 5pc / Midnight Veil 5pc buff!
  private introAtkBuffMult = 1;
  private prismShieldTimer = 0;
  private hoartoiseArmorTimer = 0;

  // Echo Inventory & 12-COST Loadout
  private echoInventory: EchoInstance[] = [];
  private equippedEchoes: EchoInstance[] = [];
  private echoSkillCd = 0;
  private echoSkillMaxCd = 8;
  private echoDrops: FloatingEchoDrop[] = [];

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
  private echoDamage = 0;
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
  updateSettings(next: GameSettings): void { this.settings = { ...next }; saveSettings(this.settings); this.audio.setSettings(this.settings); this.emitHud(); }
  setMetaSave(next: MetaSave): void { this.metaSave = next; saveMetaSave(next); this.emitHud(); }

  private makeHero(id: CharacterId, x: number, y: number): CharacterEntity {
    return { id, x, y, vx: 0, vy: 0, radius: 22, dodgeTimer: 0, dodgeCooldown: 0, dodgeDirX: 1, dodgeDirY: 0, invulnTimer: 0, hitFlash: 0, afterimages: [] };
  }

  private getActiveLeader(): CharacterEntity { return this.leader === 'phoebe' ? this.phoebe : this.phrolova; }
  private getPartner(): CharacterEntity { return this.leader === 'phoebe' ? this.phrolova : this.phoebe; }
  private getMetaphorLv(id: UpgradeMetaphorId): number { return this.metaphors.get(id) ?? 0; }

  startRun(seed: string, mode: GameMode, difficulty: DifficultyId = 'inferno', initialStage: BiomeStage = 1): void {
    this.audio.unlock();
    this.currentSeed = seed.trim().toUpperCase() || getDailySeed();
    this.mode = mode;
    this.difficulty = difficulty;
    this.biomeStage = initialStage;
    this.isEndless = mode === 'endless';
    this.rng = new SeededRNG(this.currentSeed);
    this.director.reset();
    this.tether.reset();
    this.banter.reset();
    this.style.reset();
    this.particles.clear();
    this.rebuildArena();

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
    this.mirrorRing = null;

    this.phrolovaNotes = [];
    this.phrolovaAftersound = 0;
    this.phrolovaReincarnation = false;
    this.phrolovaTuned = false;
    this.phrolovaCombo = 0;
    this.phrolovaSkillCd = 0;
    this.phrolovaLibCd = 0;
    this.hecatePhantom = null;

    // Starter Echoes (Diurnus Knight 3C + Gulpuff 1C + Chest Mimic 1C = 5 COST)
    this.echoInventory = createStarterEchoes();
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillCd = 0;
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown;
    this.echoDrops = [];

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
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.introAtkBuffTimer = 0;
    this.introAtkBuffMult = 1;
    this.prismShieldTimer = 0;
    this.hoartoiseArmorTimer = 0;
    this.arenaRingActive = false;
    this.arenaRingRadius = 1480;

    this.timeSec = 0;
    this.maxHp = 145 + this.metaSave.upgrades.maxHp * 18;
    this.hp = this.maxHp;
    this.xp = 0;
    this.xpNext = 52;
    this.level = 1;
    this.kills = 0;
    this.runTickets = 0;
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
    this.echoDamage = 0;
    this.defeatedBosses = [];
    this.metaphors.clear();
    this.upgradeChoices = [];
    this.lastJudgment = null;
    this.bossBanner = null;
    this.biomeBanner = initialStage > 1 ? { stage: initialStage, ...BIOME_DEFS[initialStage], ttl: 3.2, maxTtl: 3.2 } : null;
    this.concertoSplash = null;
    this.echoToast = null;
    this.summary = null;

    // Immediate exciting starter pack: 1 Diurnus Knight (parry ring!), 2 Gulpuff, 1 Mimic Chest, 1 Spectro Prism!
    this.enemies.push(
      this.director.createEchoEnemy('diurnus_knight', this.phoebe.x + 280, this.phoebe.y - 20, 0, difficulty, this.rng),
      this.director.createEchoEnemy('gulpuff', this.phoebe.x - 290, this.phoebe.y - 70, 0, difficulty, this.rng),
      this.director.createEchoEnemy('gulpuff', this.phoebe.x - 280, this.phoebe.y + 85, 0, difficulty, this.rng),
      this.director.createEchoEnemy('chest_mimic', this.phoebe.x + 170, this.phoebe.y + 165, 0, difficulty, this.rng),
      this.director.createEchoEnemy('prism', this.phoebe.x + 320, this.phoebe.y + 120, 0, difficulty, this.rng, { element: 'spectro' })
    );

    this.camX = this.phoebe.x - this.viewW / 2;
    this.camY = this.phoebe.y - this.viewH / 2;
    this.phase = 'playing';
    this.input.clearPending();
    this.audio.setIntensity(initialStage >= 3 ? 'boss' : 'calm');
    this.audio.start();
    this.banter.triggerPair(0, 0, { phoebe: '按 E 放镜之环，Tab 切弗洛洛！', phrolova: '黄白双圈重合时按 Space 逆势回击。' }, 4.0, 1.0);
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
    if (this.phase === 'playing') { this.phase = 'paused'; this.audio.pause(); }
    else if (this.phase === 'paused') { this.phase = 'playing'; this.audio.resume(); this.input.clearPending(); }
    this.emitHud();
  }

  toggleLoadout(): void {
    if (this.phase === 'playing') { this.phase = 'loadout'; this.audio.pause(); }
    else if (this.phase === 'loadout') { this.phase = 'playing'; this.audio.resume(); this.input.clearPending(); }
    this.emitHud();
  }

  autoEquipOptimal(): void {
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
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
    this.emitHud();
  }

  promoteMainEcho(uid: string): void {
    const idx = this.equippedEchoes.findIndex((e) => e.uid === uid);
    if (idx <= 0) return;
    const item = this.equippedEchoes[idx];
    this.equippedEchoes = [item, ...this.equippedEchoes.slice(0, idx), ...this.equippedEchoes.slice(idx + 1)];
    this.echoSkillMaxCd = ECHO_DEFS[item.id].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.emitHud();
  }

  returnToMenu(): void {
    this.phase = 'menu';
    this.audio.stop();
    this.enemies = [];
    this.boss = null;
    this.echoDrops = [];
    this.mirrorRing = null;
    this.hecatePhantom = null;
    this.biomeStage = 1;
    this.phoebe = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
    this.phrolova = this.makeHero('phrolova', WORLD_W / 2 + 56, WORLD_H / 2 + 12);
    this.camX = WORLD_W / 2 - this.viewW / 2;
    this.camY = WORLD_H / 2 - this.viewH / 2;
    this.emitHud();
  }

  private getEchoStats(): { critRate: number; critDmg: number; spectroDmg: number; havocDmg: number; energyRegen: number } {
    const s = { critRate: 0.14, critDmg: 1.65 + this.metaSave.upgrades.critPower * 0.12, spectroDmg: 1.0, havocDmg: 1.0, energyRegen: 1.0 };
    for (const e of this.equippedEchoes) {
      if (e.mainStat === 'critRate') s.critRate += e.mainVal / 100;
      else if (e.mainStat === 'critDmg') s.critDmg += e.mainVal / 100;
      else if (e.mainStat === 'spectroDmg') s.spectroDmg += e.mainVal / 100;
      else if (e.mainStat === 'havocDmg') s.havocDmg += e.mainVal / 100;
      else s.energyRegen += e.mainVal / 100;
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
    s.critRate = Math.min(0.95, s.critRate + this.style.getTier().critBonus);
    return s;
  }

  private fixedUpdate(dt: number): void {
    if (this.phase === 'menu') {
      this.timeSec += dt;
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX = WORLD_W / 2 - this.viewW / 2 + Math.sin(this.timeSec * 0.25) * 32;
      this.camY = WORLD_H / 2 - this.viewH / 2 + Math.cos(this.timeSec * 0.2) * 18;
      return;
    }

    const input = this.input.consume(dt);
    if (input.pausePressed) {
      if (this.phase === 'loadout') this.toggleLoadout();
      else if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
      return;
    }
    if (input.loadoutTogglePressed && (this.phase === 'playing' || this.phase === 'loadout')) {
      this.toggleLoadout();
      return;
    }
    if (this.phase !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Perfect Dodge Time Freeze: enemies crawl at 15% speed while player runs at 100%!
    const enemyDt = this.timeFreezeTimer > 0 ? dt * 0.15 : dt;
    if (this.timeFreezeTimer > 0) this.timeFreezeTimer = Math.max(0, this.timeFreezeTimer - dt);
    if (this.dodgeCounterTimer > 0) this.dodgeCounterTimer = Math.max(0, this.dodgeCounterTimer - dt);
    if (this.introAtkBuffTimer > 0) this.introAtkBuffTimer = Math.max(0, this.introAtkBuffTimer - dt);
    if (this.prismShieldTimer > 0) this.prismShieldTimer = Math.max(0, this.prismShieldTimer - dt);
    if (this.hoartoiseArmorTimer > 0) this.hoartoiseArmorTimer = Math.max(0, this.hoartoiseArmorTimer - dt);

    this.timeSec += dt;
    this.shakeMag *= Math.pow(0.84, dt * 60);
    if (this.lastJudgment && (this.lastJudgment.ttl -= dt) <= 0) this.lastJudgment = null;
    if (this.bossBanner && (this.bossBanner.ttl -= dt) <= 0) this.bossBanner = null;
    if (this.biomeBanner && (this.biomeBanner.ttl -= dt) <= 0) this.biomeBanner = null;
    if (this.concertoSplash && (this.concertoSplash.ttl -= dt) <= 0) this.concertoSplash = null;
    if (this.echoToast && (this.echoToast.ttl -= dt) <= 0) this.echoToast = null;

    if (input.emotePressed !== null) this.triggerEmoteHotkey(input.emotePressed);

    // Passive circuit & cooldown timers
    const stats = this.getEchoStats();
    const absolutionSlow = this.phoebeStance === 'absolution' && this.getMetaphorLv('absolution_nova') > 0 ? 0.85 : 1;
    this.phoebePrayer = clamp(this.phoebePrayer + dt * 6.5 * stats.energyRegen * absolutionSlow, 0, 100);
    this.phoebeSkillCd = Math.max(0, this.phoebeSkillCd - dt);
    this.phoebeLibCd = Math.max(0, this.phoebeLibCd - dt);
    this.phrolovaSkillCd = Math.max(0, this.phrolovaSkillCd - dt);
    this.phrolovaLibCd = Math.max(0, this.phrolovaLibCd - dt);
    this.echoSkillCd = Math.max(0, this.echoSkillCd - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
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

    // Leader movement & Dodge (with 0.6s Perfect Dodge Time Freeze!)
    this.updateLeaderMovement(active, dt, input.moveX, input.moveY, input.dodgePressed);
    this.resolvePillarCollisions(active);
    this.tether.update(dt, active, partner, mouseWorldX, mouseWorldY);
    active.x = clamp(active.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    active.y = clamp(active.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
    partner.x = clamp(partner.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    partner.y = clamp(partner.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);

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

    // Active Phoebe Mirror Ring & Phrolova Hecate Phantom updates!
    this.updateMirrorRing(dt);
    this.updateHecatePhantom(dt);

    // Director spawns (all 9 Echoes + Shiny + Lv.120 Red-Name!)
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
      this.shakeMag = 9;
      if (ev.boss.echoId === 'nightmare_hecate') {
        this.arenaRingActive = true;
        this.arenaRingRadius = 1140;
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

  private updateLeaderMovement(hero: CharacterEntity, dt: number, mx: number, my: number, dodgePressed: boolean): void {
    if (hero.invulnTimer > 0) hero.invulnTimer -= dt;
    if (hero.hitFlash > 0) hero.hitFlash -= dt;
    if (hero.dodgeCooldown > 0) hero.dodgeCooldown -= dt;
    for (let i = hero.afterimages.length - 1; i >= 0; i--) {
      hero.afterimages[i].life -= dt * 3.5;
      if (hero.afterimages[i].life <= 0) hero.afterimages.splice(i, 1);
    }

    const onPad = this.picnicPads.some((p) => Math.abs(hero.x - p.x) < p.w * 0.5 && Math.abs(hero.y - p.y) < p.h * 0.5);
    const spd = 278 * (1 + this.style.getTier().speedBonus + this.metaSave.upgrades.moveSpeed * 0.05) * (onPad ? 1.28 : 1);

    if (dodgePressed && hero.dodgeCooldown <= 0) {
      hero.dodgeTimer = 0.2;
      hero.dodgeCooldown = 0.65;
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
        this.audio.playDodgeTimeFreeze();
        this.style.addAction('dodge', 58);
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
    } else {
      hero.vx += (mx * spd - hero.vx) * Math.min(1, dt * 14);
      hero.vy += (my * spd - hero.vy) * Math.min(1, dt * 14);
    }
    hero.x += hero.vx * dt;
    hero.y += hero.vy * dt;
  }

  // --- Phoebe & Phrolova Prototype Kits ---

  private spawnMirrorRing(x: number, y: number): void {
    const r = MIRROR_RING_RADIUS + this.getMetaphorLv('twin_mirror') * 45;
    this.mirrorRing = { id: this.nextEntityId++, x, y, radius: r, life: 22, maxLife: 22, freezeDone: false, pulseCd: 0.9 };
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
      if (this.mirrorRing && this.phoebeSkillCd <= 0.1) {
        // 2nd tap E: Blink straight into Mirror Ring center & detonate!
        const mr = this.mirrorRing;
        this.phoebe.x = mr.x;
        this.phoebe.y = mr.y;
        this.phoebe.invulnTimer = 0.4;
        this.shockwaves.push({ x: mr.x, y: mr.y, radius: 18, maxRadius: mr.radius, life: 0.38, maxLife: 0.38, color: '#fde047', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
          this.dealDamage(e, 145, 'spectro', 'phoebe', 48);
        }
        this.mirrorRing = null;
        this.phoebeSkillCd = 4.5;
        this.addConcerto(16);
        this.audio.playMirrorRing();
      } else if (this.phoebeSkillCd <= 0) {
        this.spawnMirrorRing(mx, my);
        this.phoebeSkillCd = 0.8; // quick window to press E again to blink!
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
      this.banter.setEmote('phoebe', 0, '告解形态！先给它们叠满光噪！', 2.4, 0.4);
      this.shockwaves.push({ x: this.phoebe.x, y: this.phoebe.y, radius: 18, maxRadius: 170, life: 0.35, maxLife: 0.35, color: '#38bdf8', lineWidth: 8 });
      this.addConcerto(18);
    }
  }

  private handleNormalAttack(hero: CharacterEntity, mx: number, my: number): void {
    const ang = Math.atan2(my - hero.y, mx - hero.x);
    const dodgeBonus = this.dodgeCounterTimer > 0 ? 1.85 : 1.0;

    if (hero.id === 'phoebe') {
      const inMirror = this.mirrorRing !== null && Math.hypot(hero.x - this.mirrorRing.x, hero.y - this.mirrorRing.y) <= this.mirrorRing.radius;
      this.attackCd = inMirror ? 0.16 : 0.24;
      this.phoebeCombo = (this.phoebeCombo + 1) % 3;
      if (this.phoebeCombo === 2) this.phoebeHeavyReady = true;
      this.addConcerto(6);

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
      const r = 135 * (isConf ? 1.1 : 1 + this.getMetaphorLv('absolution_nova') * 0.5);
      this.shockwaves.push({ x: mx, y: my, radius: 18, maxRadius: r, life: 0.38, maxLife: 0.38, color: isConf ? '#38bdf8' : '#fde047', lineWidth: 10 });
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
      const pullR = 320 + this.getMetaphorLv('aftersound_echo') * 60;
      this.shockwaves.push({ x: this.phrolova.x, y: this.phrolova.y, radius: 22, maxRadius: pullR, life: 0.5, maxLife: 0.5, color: '#e11d48', lineWidth: 12 });
      const dmg = 340 + this.phrolovaAftersound * 28;
      for (const e of this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, pullR, this.queryBuf)) {
        e.x += (this.phrolova.x - e.x) * 0.5;
        e.y += (this.phrolova.y - e.y) * 0.5;
        e.freezeTimer = Math.max(e.freezeTimer, 1.5);
        this.dealDamage(e, dmg, 'havoc', 'echo', 110 + this.getMetaphorLv('aftersound_echo') * 45);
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
      this.audio.playLiberation();
      this.style.addAction('liberation', 75);
      this.banter.triggerPair(1, 0, BANTER_LINES.libPhoebe[0], 3.0, 1.0);
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 24, maxRadius: 680, life: 0.65, maxLife: 0.65, color: '#fde047', lineWidth: 16 });
      const isConf = this.phoebeStance === 'confession';
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 720) {
          if (isConf) this.applyFrazzle(e, 8);
          this.dealDamage(e, isConf ? 260 : 520 * (e.frazzleStacks > 0 ? 1.8 : 1), 'spectro', 'phoebe', 120);
        }
      }
      this.shakeMag = 12;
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
      this.audio.playLiberation();
      this.style.addAction('liberation', 80);
      this.banter.triggerPair(1, 2, BANTER_LINES.libPhrolova[0], 3.4, 1.2);
      this.pushJudgment('指挥状态! 赫卡忒降临!', '#e11d48');
    }
  }

  private triggerHecateCurtainCall(): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    this.shockwaves.push({ x: h.x, y: h.y, radius: 24, maxRadius: 560, life: 0.65, maxLife: 0.65, color: '#ff2a55', lineWidth: 14 });
    for (const e of this.allLivingTargets()) {
      if (Math.hypot(e.x - h.x, e.y - h.y) <= 580) {
        this.dealDamage(e, 460 + this.phrolovaAftersound * 35, 'havoc', 'phrolova', 130);
      }
    }
    this.hecatePhantom = null;
    this.shakeMag = 12;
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
    if (!free) this.echoSkillCd = this.echoSkillMaxCd;
    this.echoCasts++;
    this.style.addAction('echo', 46);
    this.addConcerto(15);

    // Trigger Hecate Phantom cross-character combo EVERY time Q is cast!
    if (this.hecatePhantom) this.triggerHecateConcertoSlash();

    const ang = Math.atan2(my - hero.y, mx - hero.x);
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
      this.shakeMag = 10;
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
    const extraWin = this.getMetaphorLv('golden_ring') * 0.09 + this.metaSave.upgrades.beatBonus * 0.02;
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
      this.parryCount += countered;
      this.combo += countered;
      this.audio.playReverseCounter();
      this.hitstopTimer = 0.045;
      this.shakeMag = 11;
      this.style.addAction('parry', 68 + countered * 18);
      this.addConcerto(18 + this.getMetaphorLv('golden_ring') * 10);
      this.phoebePrayer = Math.min(100, this.phoebePrayer + this.getMetaphorLv('golden_ring') * 20);
      if (this.getMetaphorLv('scarlet_parry') > 0) {
        this.addPhrolovaNote('string');
        this.addPhrolovaNote('vocal');
        this.phrolovaAftersound += this.getMetaphorLv('scarlet_parry');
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
      this.style.addAction('stagger', 72);
      this.banter.triggerPair(1, 2, BANTER_LINES.stagger[0], 3.0, 0.8);
      this.pushJudgment('破韧瘫痪! 5秒爆发窗口!', '#fde047');
    }
  }

  private applyFrazzle(e: EchoEnemyEntity, stacks: number): void {
    e.frazzleStacks = Math.min(10, e.frazzleStacks + stacks);
  }

  private dealDamage(e: EchoEnemyEntity, raw: number, el: ElementType | 'none', src: 'phoebe' | 'phrolova' | 'echo', vibDmg = 0): void {
    // Element Immunity mechanic for Prisms!
    if (e.echoId === 'prism' && e.prismElement && el === e.prismElement) {
      if (this.settings.showDamageNumbers) this.particles.spawnDamage(e.x, e.y - 38, '免疫! 切人', { color: '#cbd5e1', size: 15 });
      return;
    }

    const stats = this.getEchoStats();
    let dmg = raw * this.introAtkBuffMult;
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
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else this.echoDamage += dmg;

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

  private updateMirrorRing(dt: number): void {
    if (!this.mirrorRing) return;
    const mr = this.mirrorRing;
    mr.life -= dt;
    mr.pulseCd -= dt;
    if (this.getMetaphorLv('twin_mirror') > 0 && mr.pulseCd <= 0) {
      mr.pulseCd = 0.95;
      for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
        e.x += (mr.x - e.x) * 0.25;
        e.y += (mr.y - e.y) * 0.25;
        this.dealDamage(e, 45, 'spectro', 'phoebe', 12);
      }
    }
    if (mr.life <= 0) this.mirrorRing = null;
  }

  private updateHecatePhantom(dt: number): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    h.life -= dt;
    if (h.slashAnim > 0) h.slashAnim -= dt;
    h.actCd -= dt;
    if (h.actCd <= 0) {
      h.actCd = 1.6;
      const note = h.notes[h.noteIndex % h.notes.length];
      h.noteIndex++;
      const t = this.boss ?? this.findNearestEnemy(this.getActiveLeader().x, this.getActiveLeader().y, 580);
      if (t) { h.x = t.x + 48; h.y = t.y; }
      h.slashAnim = 0.28;
      h.slashAngle = 0;
      const r = note === 'vocal' ? 190 : 145;
      this.shockwaves.push({ x: h.x, y: h.y, radius: 18, maxRadius: r, life: 0.35, maxLife: 0.35, color: note === 'vocal' ? '#c084fc' : '#ff2a55', lineWidth: 8 });
      for (const e of this.enemyHash.queryCircle(h.x, h.y, r, this.queryBuf)) {
        this.dealDamage(e, 145 + this.phrolovaAftersound * 16, 'havoc', 'phrolova', 35);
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
    this.shakeMag = Math.max(this.shakeMag, 12);
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 18, maxRadius: 230, life: 0.45, maxLife: 0.45, color: '#fb923c', lineWidth: 12 });
    this.particles.burst(ob.x, ob.y, 26, { colors: ['#fde047', '#fb923c', '#ff2a55'], shape: 'star' });
    this.audio.playStaggerBreak();
    for (const e of this.enemyHash.queryCircle(ob.x, ob.y, 230, this.queryBuf)) {
      this.dealDamage(e, 340, 'havoc', 'echo', 150);
    }
    if (Math.hypot(active.x - ob.x, active.y - ob.y) < 155) this.damagePlayer(18);
  }

  private updateStageHazards(dt: number, active: CharacterEntity): void {
    if (this.biomeStage >= 2) {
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
            if (Math.abs(active.x - f.x) < f.w * 0.5 && Math.abs(active.y - f.y) < f.h * 0.5) this.damagePlayer(14);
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
      } else if (z.owner === 'enemy' && (z.kind === 'lamentation_domain' || z.kind === 'enemy_fire' || z.kind === 'frost_sweep')) {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.45;
          if (Math.hypot(active.x - z.x, active.y - z.y) < z.radius) this.damagePlayer(z.damage);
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

      // Phoebe Mirror Ring Refraction Pull + golden bounce laser!
      if (p.owner === 'phoebe' && !p.ringRefracted && this.mirrorRing) {
        if (Math.hypot(p.x - this.mirrorRing.x, p.y - this.mirrorRing.y) < this.mirrorRing.radius) {
          p.ringRefracted = true;
          const inside = this.enemyHash.queryCircle(this.mirrorRing.x, this.mirrorRing.y, this.mirrorRing.radius, this.queryBuf);
          for (const e of inside) {
            e.x += (this.mirrorRing.x - e.x) * 0.16;
            e.y += (this.mirrorRing.y - e.y) * 0.16;
          }
          if (inside.length > 0) {
            const tgt = inside[0];
            this.lasers.push({ x1: p.x, y1: p.y, x2: tgt.x, y2: tgt.y - 16, color: '#fde047', width: 4, life: 0.16, maxLife: 0.16, owner: 'friendly' });
          }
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
          this.dealDamage(e, fDmg, 'spectro', 'phoebe', 4);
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
      const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1);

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
        if (e.attackCd <= 0 && dist < 240) {
          e.parryWindowTimer = 0.58;
          e.parryWindowMax = 0.58;
          e.attackCd = e.isRed120 ? 2.1 : 3.2;
          this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: active.x, y: active.y, radius: e.echoId === 'cuddle_wuddle' ? 92 : 76, life: 0.62, maxLife: 0.62, damage: e.damage, tickCd: 0, owner: 'enemy' });
        }
      } else if (e.isBoss) {
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        const aggro = DIFFICULTY_DEFS[this.difficulty].bossAggroMult;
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
                for (let p = 0; p < 5; p++) {
                  this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: active.x + this.rng.range(-180, 180), y: active.y + this.rng.range(-150, 150), radius: 88, life: 1.0 + p * 0.2, maxLife: 1.0 + p * 0.2, damage: e.damage, tickCd: 0, owner: 'enemy' });
                }
                e.attackCd = 2.6 / aggro;
              }
            } else {
              e.parryWindowTimer = 0.6;
              e.parryWindowMax = 0.6;
              if (e.phase === 2) e.comboStep = 3;
              e.attackCd = (e.phase === 2 ? 0.74 : 2.5) / aggro;
              for (let p = 0; p < 3; p++) {
                this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: active.x + this.rng.range(-150, 150), y: active.y + this.rng.range(-130, 130), radius: 85, life: 1.0 + p * 0.25, maxLife: 1.0 + p * 0.25, damage: e.damage, tickCd: 0, owner: 'enemy' });
              }
            }
          }
        }
      }

      if (!e.isBoss && !e.mimicDisguised) this.resolvePillarCollisions(e);
      e.x = clamp(e.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
      e.y = clamp(e.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
      if (dist < e.radius + active.radius - 6) this.damagePlayer(e.damage);
    }
  }

  private onEchoKilled(e: EchoEnemyEntity): void {
    this.kills++;
    this.particles.burst(e.x, e.y, e.isBoss || e.isRed120 ? 34 : 10, { colors: e.isShiny ? ['#f472b6', '#fde047', '#38bdf8'] : ['#fde047', '#fb7185', '#fff'], shape: 'star' });

    // Spread Frazzle on death metaphor!
    if (e.frazzleStacks > 0 && this.getMetaphorLv('frazzle_spread') > 0) {
      for (const n of this.enemyHash.queryCircle(e.x, e.y, 200, this.queryBuf)) this.applyFrazzle(n, 3);
    }

    // Echo Drop roll! (3C=45%, 4C/Shiny/Red120/Mimic=100%, 1C=22%)
    const dropChance = e.isBoss || e.isShiny || e.isRed120 || e.echoId === 'chest_mimic' ? 1.0 : e.isElite ? 0.45 : 0.22;
    if (this.rng.chance(dropChance + this.metaSave.upgrades.skewerRate * 0.04)) {
      const echoInst = rollEchoInstance(e.echoId, this.rng, { shiny: e.isShiny, forceGold: e.isRed120 || e.isBoss });
      this.echoDrops.push({ id: this.nextEntityId++, echo: echoInst, x: e.x, y: e.y, bobPhase: this.rng.range(0, 6), life: 36 });
    }

    this.pickups.push({ id: this.nextEntityId++, kind: 'xp', x: e.x, y: e.y, vx: this.rng.range(-40, 40), vy: this.rng.range(-40, 40), value: e.xpValue, bobPhase: 0, magnetized: false, life: 30 });
    if (e.echoId === 'chest_mimic' || e.isRed120 || this.rng.chance(0.08)) {
      this.pickups.push({ id: this.nextEntityId++, kind: 'skewer', x: e.x + 14, y: e.y, vx: 0, vy: 0, value: 26, bobPhase: 0, magnetized: false, life: 24 });
    }
    if (e.isRed120) {
      this.redMobsKilled++;
      this.runTickets += 120;
      this.pushJudgment('🏆 屠红名成功! 掉落极品金声骸!', '#fde047');
    }

    if (e.isBoss) {
      const bid = e.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate';
      this.defeatedBosses.push(bid);
      if (bid === 'sentry_construct') {
        this.biomeStage = 2;
        this.biomeBanner = { stage: 2, ...BIOME_DEFS[2], ttl: 3.6, maxTtl: 3.6 };
        this.audio.playBiomeShift(2);
        this.banter.triggerPair(1, 0, BANTER_LINES.biome2[0], 3.8, 1.2);
      } else if (bid === 'dragon_of_dirge') {
        this.biomeStage = 3;
        this.biomeBanner = { stage: 3, ...BIOME_DEFS[3], ttl: 3.6, maxTtl: 3.6 };
        this.audio.playBiomeShift(3);
        this.banter.triggerPair(1, 2, BANTER_LINES.biome3[0], 3.8, 1.2);
      } else if (!this.isEndless) {
        this.finishRun(true);
      }
    }
  }

  private damagePlayer(raw: number): void {
    const active = this.getActiveLeader();
    if (active.invulnTimer > 0) return;
    const armorMult = this.hoartoiseArmorTimer > 0 ? 0.5 : 1;
    const qMult = 1 + this.getMetaphorLv('counter_quake') * 0.15;
    const dmg = Math.max(4, Math.round(raw * armorMult * qMult));
    this.hp -= dmg;
    active.invulnTimer = 0.75;
    active.hitFlash = 0.25;
    this.combo = 0;
    const pen = this.style.penalizeHit();
    this.shakeMag = 9;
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
          this.hp = Math.min(this.maxHp, this.hp + pk.value);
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
    this.audio.playLevelUp();
    this.audio.pause();
    const pool = [...ALL_METAPHOR_IDS].filter((id) => (this.metaphors.get(id) ?? 0) < METAPHOR_DEFS[id].maxLevel);
    this.rng.shuffle(pool);
    this.upgradeChoices = pool.slice(0, 3).map((id) => {
      const d = METAPHOR_DEFS[id];
      return { id, name: d.name, owner: d.owner, level: (this.metaphors.get(id) ?? 0) + 1, maxLevel: d.maxLevel, icon: d.icon, tag: d.tag, description: d.description, tradeoff: d.tradeoff, flavor: d.flavor };
    });
    this.phase = 'levelup';
    this.emitHud();
  }

  selectUpgrade(id: UpgradeMetaphorId): void {
    this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
    if (id === 'moonlit_blessing') {
      this.maxHp = Math.max(50, Math.round(this.maxHp * 0.85));
      this.hp = Math.min(this.hp, this.maxHp);
    }
    this.phase = 'playing';
    this.audio.resume();
    this.input.clearPending();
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
    if (victory) this.audio.playVictory();
    else this.audio.playGameOver();
    const mult = DIFFICULTY_DEFS[this.difficulty].ticketMult;
    const ticketsEarned = Math.round((this.runTickets + this.timeSec / 12 + (victory ? 160 : 0)) * mult);
    const hologramEmblem = victory && this.difficulty === 'hologram';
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
    };
    this.summary = summary;
    this.metaSave = applyRunToMeta(this.metaSave, summary);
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
    this.renderer.render(
      this.ctx,
      {
        timeSec: this.timeSec,
        biomeStage: this.biomeStage,
        arenaRingRadius: this.arenaRingRadius,
        arenaRingActive: this.arenaRingActive,
        timeFreezeActive: this.timeFreezeTimer > 0,
        camX: this.camX,
        camY: this.camY,
        shakeX: this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0,
        shakeY: this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0,
        viewW: this.viewW,
        viewH: this.viewH,
        leaderId: this.leader,
        phoebe: this.phoebe,
        phoebeAnim: this.lastPhoebeAnim,
        phoebeStance: this.phoebeStance,
        phrolova: this.phrolova,
        phrolovaAnim: this.lastPhrolovaAnim,
        phrolovaReincarnation: this.phrolovaReincarnation,
        phrolovaMaestroActive: this.hecatePhantom !== null,
        mirrorRing: this.mirrorRing,
        hecatePhantom: this.hecatePhantom,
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
      phoebeMirrorActive: this.mirrorRing !== null,
      phoebeLibCd: this.phoebeLibCd,
      phoebeLibMaxCd: this.phoebeLibMaxCd,
      phoebeHeavyReady: this.phoebeHeavyReady,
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
      equippedEchoes: [...this.equippedEchoes],
      echoInventory: [...this.echoInventory],
      activeSonatas: computeSonataBonuses(this.equippedEchoes),
      nearbyEchoDropName: nearbyDrop ? `${nearbyDrop.echo.shiny ? '🌈 异相·' : ''}${ECHO_DEFS[nearbyDrop.echo.id].name} (${nearbyDrop.echo.cost}C)` : null,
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
