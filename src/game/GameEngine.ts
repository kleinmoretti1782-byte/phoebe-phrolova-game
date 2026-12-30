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
import { applyRunToMeta, loadMetaSave, loadSettings, saveMetaSave, saveSettings } from './MetaStorage';
import { Renderer } from './Renderer';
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
  RUN_DURATION_SEC,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BeatJudgment,
  type BossBanner,
  type BossKind,
  type EmoteIndex,
  type EvolutionId,
  type EvolutionToast,
  type GameMode,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type MetaSave,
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
  private readonly phoebeAnim = new SpriteAnimator(true);
  private readonly phrolovaAnim = new SpriteAnimator(false);
  private lastPhoebeAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private lastPhrolovaAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private loop: GameLoop | null = null;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  public phase: GamePhase = 'menu';
  public mode: GameMode = 'standard';
  public isEndless = false;
  public settings: GameSettings = loadSettings();
  public metaSave: MetaSave = loadMetaSave();
  private rng = new SeededRNG(getDailySeed());
  private currentSeed = getDailySeed();
  private isDailyChallenge = false;

  // World entities
  private props: PicnicProp[] = [];
  private phoebe: CharacterEntity = this.makeHero(WORLD_W / 2 - 70, WORLD_H / 2);
  private phrolova: CharacterEntity = this.makeHero(WORLD_W / 2 + 80, WORLD_H / 2 + 12);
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
  private xpNext = 55;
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

  private weapons = new Map<WeaponId, number>();
  private relics = new Map<RelicId, number>();
  private evolutions = new Set<EvolutionId>();
  private defeatedBosses: BossKind[] = [];

  // Beat & combat counters
  private combo = 0;
  private maxCombo = 0;
  private perfectCount = 0;
  private goodCount = 0;
  private missCount = 0;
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

  // Timers & Juice
  private camX = WORLD_W / 2 - 640;
  private camY = WORLD_H / 2 - 360;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private batonCd = 0;
  private skewerThrowCd = 0;
  private basketCd = 3.5;
  private starlightCd = 1.4;
  private lilySeedCd = 1.8;
  private noteCd = 1.5;
  private ticketBladeCd = 1.9;
  private vipFieldId = -1;
  private lastBossBanner: BossBanner | null = null;
  private lastEvolutionToast: EvolutionToast | null = null;
  private upgradeChoices: UpgradeChoice[] = [];
  private lockedChoiceIds = new Set<string>();
  private rerollCount = 0;
  private summary: RunSummary | null = null;
  private nextEntityId = 100000;
  private hudEmitTimer = 0;
  private regenAccum = 0;

  // Listeners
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
    this.props = this.director.generateMeadowProps(this.rng);
    this.onResize();
    window.addEventListener('resize', this.onResize);
    this.input.attach(this.canvas);
  }

  async init(): Promise<void> {
    const assets = await loadGameAssets();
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
      invulnTimer: 0,
      hitFlash: 0,
      speedBoostTimer: 0,
      charredDizzyTimer: 0,
      afterimages: [],
    };
  }

  startRun(seed: string, mode: GameMode, isDaily = false): void {
    this.audio.unlock();
    this.currentSeed = seed.trim().toUpperCase() || getDailySeed();
    this.mode = mode;
    this.isEndless = mode === 'endless';
    this.isDailyChallenge = isDaily;
    this.rng = new SeededRNG(this.currentSeed);
    this.director.reset();
    this.tether.reset();
    this.banter.reset();
    this.particles.clear();

    this.props = this.director.generateMeadowProps(this.rng);
    this.phoebe = this.makeHero(WORLD_W / 2 - 72, WORLD_H / 2);
    this.phrolova = this.makeHero(WORLD_W / 2 + 88, WORLD_H / 2 + 10);
    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.orbitSkewers = [];
    this.groundZones = [];
    this.pickups = [];
    this.shockwaves = [];
    this.lasers = [];
    this.overheadBubbles = [];

    // Stats + permanent meta upgrades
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

    this.weapons.clear();
    this.relics.clear();
    this.evolutions.clear();
    this.defeatedBosses = [];

    // Starting dual signature weapons so both players feel awesome on frame 1!
    this.weapons.set('roast_skewer', 1);
    this.weapons.set('spider_lily', 1);
    this.rebuildOrbitSkewers();

    this.timeSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.yankCount = 0;
    this.charredCount = 0;
    this.overdriveCount = 0;
    this.damageTaken = 0;
    this.phoebeDamage = 0;
    this.phrolovaDamage = 0;
    this.tetherDamage = 0;
    this.lastJudgment = null;
    this.lastBossBanner = null;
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
    this.basketCd = 3.2;
    this.starlightCd = 1.2;
    this.lilySeedCd = 1.2;
    this.noteCd = 1.2;
    this.ticketBladeCd = 1.4;
    this.regenAccum = 0;

    this.camX = this.phoebe.x - this.viewW / 2;
    this.camY = this.phoebe.y - this.viewH / 2;
    this.phase = 'playing';
    this.input.clearPending();
    this.audio.setIntensity('calm');
    this.audio.start();

    this.banter.triggerPair(0, 0, {
      phoebe: '野餐大冒险出发！谁抢我烤串我砸谁！',
      phrolova: '……红圈亮到第四拍按空格，别乱来。',
    }, 3.6, 1.0);
    // Spawn a tiny welcoming starter wave so action begins immediately!
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      this.enemies.push({
        id: this.director.allocateId(),
        kind: 'greedy_slime',
        x: this.phoebe.x + Math.cos(a) * 320,
        y: this.phoebe.y + Math.sin(a) * 260,
        vx: 0,
        vy: 0,
        radius: 21,
        hp: 26,
        maxHp: 26,
        speed: 82,
        damage: 8,
        xpValue: 12,
        elite: false,
        hitFlash: 0,
        stunTimer: 0,
        slowTimer: 0,
        vulnTimer: 0,
        burnTick: 0,
        attackCd: 2,
        facingX: 1,
        facingY: 0,
        wobblePhase: i,
        lilyMarked: i < 2,
        lilyTimer: 10,
        beatDashTimer: 0,
        beatDashDirX: 0,
        beatDashDirY: 0,
        tetherHitCd: 0,
      });
    }
    this.emitHud();
  }

  continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.isEndless = true;
    this.phase = 'playing';
    this.summary = null;
    this.audio.resume();
    this.banter.triggerPair(1, 1, {
      phoebe: '哇！还能继续加班吃烤串吗！',
      phrolova: '……这是加班费翻倍的意思，跟紧了。',
    }, 3.2, 1.0);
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
    this.projectiles = [];
    this.groundZones = [];
    this.pickups = [];
    this.shockwaves = [];
    this.lasers = [];
    this.phoebe = this.makeHero(WORLD_W / 2 - 72, WORLD_H / 2);
    this.phrolova = this.makeHero(WORLD_W / 2 + 88, WORLD_H / 2 + 10);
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

  private getCritChance(): number {
    return clamp(0.12 + (this.conductor / 100) * 0.25 + this.getRelicLv('baton_rosin') * 0.08, 0, 0.85);
  }

  private getCritMult(): number {
    return 1.65 + this.metaSave.upgrades.critPower * 0.12 + this.getRelicLv('red_ribbon') * 0.25;
  }

  private getCooldownMult(): number {
    const musicStand = Math.pow(0.88, this.getRelicLv('sheet_music_stand'));
    const vip = this.evolutions.has('vip_picnic_seat') ? 0.56 : 1;
    return musicStand * vip;
  }

  private getRerollCost(): number {
    return 10 + this.rerollCount * 8;
  }

  private fixedUpdate(dt: number): void {
    // Soft ambient menu scene
    if (this.phase === 'menu') {
      this.timeSec += dt;
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX = WORLD_W / 2 - this.viewW / 2 + Math.sin(this.timeSec * 0.25) * 32;
      this.camY = WORLD_H / 2 - this.viewH / 2 + Math.cos(this.timeSec * 0.2) * 18;
      return;
    }

    const input = this.input.consume();

    if (input.pausePressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
      return;
    }

    if (this.phase !== 'playing') {
      // Allow ambient particles to drift lightly
      return;
    }

    // Hitstop micro-freeze for juicy Perfect beats!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeMag *= 0.9;
      return;
    }

    this.timeSec += dt;
    this.shakeMag *= Math.pow(0.84, dt * 60);
    if (this.xpComboReset > 0) {
      this.xpComboReset -= dt;
      if (this.xpComboReset <= 0) this.xpCombo = 0;
    }

    // Update UI toast timers
    if (this.lastJudgment) {
      this.lastJudgment.ttl -= dt;
      if (this.lastJudgment.ttl <= 0) this.lastJudgment = null;
    }
    if (this.lastBossBanner) {
      this.lastBossBanner.ttl -= dt;
      if (this.lastBossBanner.ttl <= 0) this.lastBossBanner = null;
    }
    if (this.lastEvolutionToast) {
      this.lastEvolutionToast.ttl -= dt;
      if (this.lastEvolutionToast.ttl <= 0) this.lastEvolutionToast = null;
    }

    // Manual emote hotkeys 1..6 (great for screenshots & banter!)
    if (input.emotePressed !== null) {
      this.triggerEmoteHotkey(input.emotePressed);
    }

    // Update music intensity
    if (this.overdriveActive) {
      this.audio.setIntensity('overdrive');
    } else if (this.boss) {
      this.audio.setIntensity('boss');
    } else {
      this.audio.setIntensity('calm');
    }

    // Consume discrete 124 BPM beat pulse
    const beatPulse = this.audio.consumeBeatPulse();
    if (beatPulse.fired) {
      this.onMusicalBeat(beatPulse.beatInBar);
    }

    // Duet Overdrive activation (Q / E)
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

    // Giant sunhat shield recharge
    if (this.getRelicLv('giant_sunhat') > 0 && this.shieldCd > 0) {
      this.shieldCd = Math.max(0, this.shieldCd - dt);
    }

    // Thermos passive HP regen
    const thermosLv = this.getRelicLv('picnic_thermos');
    if (thermosLv > 0 && this.hp < this.maxHp) {
      this.regenAccum += dt * (1.5 * thermosLv);
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }
    }

    // 1. Update Phoebe movement & dash
    this.updatePhoebe(dt, input.moveX, input.moveY, input.dashPressed);

    // 2. Camera follows midpoint weighted toward Phoebe smoothly
    const mouseWorldX = input.mouseScreenX + this.camX;
    const mouseWorldY = input.mouseScreenY + this.camY;
    const targetCamX = clamp(this.phoebe.x - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW));
    const targetCamY = clamp(this.phoebe.y - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6.5);

    // 3. Update Phrolova & Emotion Resonance Tether physics
    const tetherRes = this.tether.update(
      dt,
      this.phoebe,
      this.phrolova,
      mouseWorldX,
      mouseWorldY,
      this.overdriveActive
    );
    this.phrolova.x = clamp(this.phrolova.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    this.phrolova.y = clamp(this.phrolova.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
    this.phoebe.x = clamp(this.phoebe.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
    this.phoebe.y = clamp(this.phoebe.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);

    if (tetherRes.yanked) {
      this.handleTetherYank(tetherRes.yankStartX, tetherRes.yankStartY, tetherRes.yankEndX, tetherRes.yankEndY);
    }

    // 4. Animations
    const beatPhase = this.audio.getBeatPhase();
    this.lastPhoebeAnim = this.phoebeAnim.update(dt, this.phoebe.vx, this.phoebe.vy, beatPhase, this.phoebe.dashTimer > 0);
    this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, this.phrolova.vx, this.phrolova.vy, beatPhase, false);

    // 5. Handle Conductor Downbeat (`Space` or Right Click)
    if (input.beatPressed) {
      this.handleBeatInput();
    }

    // 6. Rebuild SpatialHash for enemies
    this.enemyHash.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemyHash.insert(this.enemies[i]);
    }

    // 7. Tether resonance cutting damage
    this.updateTetherDamage(dt);

    // 8. Weapons & Phrolova baton ray (LMB held boosts fire rate toward cursor!)
    this.updateWeapons(dt, mouseWorldX, mouseWorldY, input.mouseDownLeft);

    // 9. Director wave & boss spawning
    const skewerDropMult = 1 + this.metaSave.upgrades.skewerRate * 0.15;
    const spawnEvt = this.director.update(
      dt,
      this.timeSec,
      this.enemies.length,
      this.boss !== null,
      this.isEndless,
      this.phoebe.x,
      this.phoebe.y,
      this.hyper / 100,
      skewerDropMult,
      this.rng
    );
    if (spawnEvt.enemies.length > 0) {
      this.enemies.push(...spawnEvt.enemies);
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
    }
    if (spawnEvt.spawnAmbientBasket) {
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'picnic_basket_warn',
        x: spawnEvt.spawnAmbientBasket.x,
        y: spawnEvt.spawnAmbientBasket.y,
        radius: 68,
        life: 0.9,
        maxLife: 0.9,
        damage: 34 + this.level * 5,
        tickCd: 0,
        owner: 'phoebe',
      });
    }

    // 10. Update Ground Zones, Projectiles, Enemies, Boss, Pickups, Shockwaves, Lasers, Bubbles
    this.updateGroundZones(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);

    // 11. Banter & Particles
    this.banter.update(dt, this.timeSec, this.hp / this.maxHp, this.overdriveActive);
    this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);

    // 12. Throttled HUD updates (~20Hz) so React never slows 60fps canvas!
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  public triggerEmoteHotkey(idx: EmoteIndex): void {
    this.overheadBubbles = this.overheadBubbles.filter((b) => b.character !== 'phoebe' && b.character !== 'phrolova');
    this.overheadBubbles.push(
      { character: 'phoebe', emote: idx, life: 2.3, maxLife: 2.3 },
      { character: 'phrolova', emote: idx, life: 2.3, maxLife: 2.3 }
    );
    const pMeta = EMOTE_CATALOG.find((e) => e.char === 'phoebe' && e.index === idx);
    const rMeta = EMOTE_CATALOG.find((e) => e.char === 'phrolova' && e.index === idx);
    this.banter.triggerPair(idx, idx, {
      phoebe: pMeta?.quote ?? '',
      phrolova: rMeta?.quote ?? '',
    }, 2.4, 1.0);
    this.audio.playEmote('phoebe', idx);
    this.emitHud();
  }

  private updatePhoebe(dt: number, mx: number, my: number, dashPressed: boolean): void {
    const p = this.phoebe;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.speedBoostTimer > 0) p.speedBoostTimer -= dt;
    if (p.charredDizzyTimer > 0) p.charredDizzyTimer -= dt;

    // Fade dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].life -= dt * 3.5;
      if (p.afterimages[i].life <= 0) p.afterimages.splice(i, 1);
    }

    const hyperSpeedBonus = 1 + (this.hyper / 100) * 0.24;
    const relicSpeed = 1 + this.getRelicLv('spicy_cumin') * 0.08 + this.metaSave.upgrades.moveSpeed * 0.05;
    const chiliBonus = p.speedBoostTimer > 0 ? 1.38 : 1;
    const baseSpeed = 248 * hyperSpeedBonus * relicSpeed * chiliBonus;

    if (dashPressed && p.dashCooldown <= 0) {
      p.dashTimer = 0.21;
      p.dashCooldown = 1.15 * Math.pow(0.92, this.getRelicLv('sheet_music_stand'));
      p.invulnTimer = Math.max(p.invulnTimer, 0.28);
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
      this.particles.burst(p.x, p.y, 10, {
        colors: ['#fde047', '#fff8d6', '#93c5fd'],
        speedMin: 40,
        speedMax: 150,
        shape: 'spark',
      });
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * baseSpeed * 2.5;
      p.vy = p.dashDirY * baseSpeed * 2.5;
      p.afterimages.push({
        x: p.x,
        y: p.y,
        life: 0.7,
        flipX: this.phoebeAnim.flipX,
        view: this.phoebeAnim.view,
      });
    } else {
      const targetVx = mx * baseSpeed;
      const targetVy = my * baseSpeed;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);
      p.vy += (targetVy - p.vy) * Math.min(1, dt * 14);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  private handleTetherYank(sx: number, sy: number, ex: number, ey: number): void {
    this.yankCount++;
    this.audio.playYank();
    this.phoebeAnim.triggerSquash(0.76, 1.32, 0.28);
    this.shakeMag = Math.max(this.shakeMag, 6);
    const pair = BANTER_LINES.yank[this.yankCount % BANTER_LINES.yank.length];
    this.banter.triggerPair(2, 1, pair, 2.8, 1.1);
    this.overheadBubbles.push(
      { character: 'phoebe', emote: 2, life: 1.6, maxLife: 1.6 },
      { character: 'phrolova', emote: 1, life: 1.6, maxLife: 1.6 }
    );
    this.particles.ring(ex, ey, 16, 95, '#fb7185', 0.35);

    const dmg = (42 + this.level * 6) * (1 + this.getRelicLv('taut_string') * 0.55);
    const hits = this.enemyHash.querySegment(sx, sy, ex, ey, 46, this.queryBuf);
    for (const e of hits) {
      this.damageEnemy(e, dmg, 'tether', false, true);
      e.stunTimer = Math.max(e.stunTimer, 0.75);
      const ang = Math.atan2(e.y - ey, e.x - ex);
      e.vx += Math.cos(ang) * 280;
      e.vy += Math.sin(ang) * 280;
    }
    if (this.boss && distToSegmentSq(this.boss.x, this.boss.y, sx, sy, ex, ey) <= (this.boss.radius + 46) ** 2) {
      this.damageBoss(this.boss, dmg * 1.2, 'tether', false);
    }
    this.addConductor(9);
  }

  private addHyper(amt: number): void {
    if (this.overdriveActive) return;
    const mult = 1 + this.getRelicLv('stray_sparkle') * 0.35 + this.getRelicLv('encore_bell') * 0.18;
    this.hyper = clamp(this.hyper + amt * mult, 0, 100);
  }

  private addConductor(amt: number): void {
    if (this.overdriveActive) return;
    const mult = 1 + this.getRelicLv('red_ribbon') * 0.38 + this.getRelicLv('encore_bell') * 0.18;
    this.conductor = clamp(this.conductor + amt * mult, 0, 100);
  }

  private activateOverdrive(): void {
    this.overdriveActive = true;
    this.overdriveDuration = 12 + this.getRelicLv('encore_bell') * 3;
    this.overdriveRemaining = this.overdriveDuration;
    this.overdriveCount++;
    this.audio.playOverdriveStart();
    this.shakeMag = 10;
    this.banter.triggerPair(1, 2, BANTER_LINES.overdrive[0], 3.4, 1.8);
    this.overheadBubbles.push(
      { character: 'phoebe', emote: 1, life: 2.2, maxLife: 2.2 },
      { character: 'phrolova', emote: 2, life: 2.2, maxLife: 2.2 }
    );
    this.shockwaves.push({
      x: (this.phoebe.x + this.phrolova.x) / 2,
      y: (this.phoebe.y + this.phrolova.y) / 2,
      radius: 20,
      maxRadius: 560,
      life: 0.65,
      maxLife: 0.65,
      color: '#facc15',
      lineWidth: 10,
    });

    // Clear ALL enemy bullets into XP gems & skewers!
    let converted = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.owner === 'enemy' || pr.owner === 'boss') {
        this.pickups.push({
          id: this.nextEntityId++,
          kind: converted % 5 === 0 ? 'skewer' : 'xp',
          x: pr.x,
          y: pr.y,
          vx: 0,
          vy: 0,
          value: converted % 5 === 0 ? 18 : 16,
          radius: 12,
          bobPhase: Math.random() * 6,
          magnetized: true,
          life: 16,
        });
        converted++;
        this.projectiles.splice(i, 1);
      }
    }
    this.emitHud();
  }

  private onMusicalBeat(beatInBar: number): void {
    // 1. Metronome imps dash strictly on beat!
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.kind === 'metronome_imp') {
        const dx = this.phoebe.x - e.x;
        const dy = this.phoebe.y - e.y;
        const l = Math.hypot(dx, dy) || 1;
        e.beatDashDirX = dx / l;
        e.beatDashDirY = dy / l;
        e.beatDashTimer = 0.2;
      }
    }

    // 2. Duet Overdrive auto-fires full-screen Perfect spider-lily burst EVERY beat!
    if (this.overdriveActive) {
      this.triggerDownbeatWave('perfect', true);
    }

    // 3. Evolution: 【没头脑与不高兴二重奏】 fires dual-color cross laser rays every beat!
    if (this.evolutions.has('duet_resonator')) {
      const baseAng = this.timeSec * 0.9 + beatInBar * 0.785;
      const mx = (this.phoebe.x + this.phrolova.x) / 2;
      const my = (this.phoebe.y + this.phrolova.y) / 2;
      const colors = ['#facc15', '#fb7185'];
      for (let k = 0; k < 2; k++) {
        const ang = baseAng + (k * Math.PI) / 2;
        const x1 = mx - Math.cos(ang) * 780;
        const y1 = my - Math.sin(ang) * 780;
        const x2 = mx + Math.cos(ang) * 780;
        const y2 = my + Math.sin(ang) * 780;
        this.lasers.push({ x1, y1, x2, y2, color: colors[k], width: 16, life: 0.24, maxLife: 0.24 });
        const hits = this.enemyHash.querySegment(x1, y1, x2, y2, 24, this.queryBuf);
        const dmg = 38 + this.level * 5;
        for (const e of hits) this.damageEnemy(e, dmg, k === 0 ? 'phoebe' : 'phrolova', false, true);
        if (this.boss && distToSegmentSq(this.boss.x, this.boss.y, x1, y1, x2, y2) <= (this.boss.radius + 22) ** 2) {
          this.damageBoss(this.boss, dmg * 0.9, k === 0 ? 'phoebe' : 'phrolova', false);
        }
      }
    }

    // 4. Evolution: 【地狱烧烤交响曲】 summons mega flaming spider-lily grill on beat 4!
    if (this.evolutions.has('hell_bbq_symphony') && beatInBar === 3) {
      const gx = this.boss ? this.boss.x : (this.phoebe.x + this.phrolova.x) / 2 + this.rng.range(-120, 120);
      const gy = this.boss ? this.boss.y : (this.phoebe.y + this.phrolova.y) / 2 + this.rng.range(-100, 100);
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'grill',
        x: gx,
        y: gy,
        radius: 145,
        life: 3.4,
        maxLife: 3.4,
        damage: 24 + this.level * 4,
        tickCd: 0.1,
        owner: 'duo',
      });
    }
  }

  private handleBeatInput(): void {
    const anyBeat = this.overdriveActive || this.getRelicLv('sheet_music_stand') > 0;
    const extraWin =
      this.metaSave.upgrades.beatBonus * 15 + this.getRelicLv('phrolova_painkiller') * 40;
    const res = this.audio.judgeBeat({
      forgiving: this.settings.forgivingBeat,
      anyBeatAllowed: anyBeat,
      extraWindowMs: extraWin,
    });

    if (res.judgment === 'perfect') {
      this.perfectCount++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastJudgment = { kind: 'perfect', id: this.judgeId++, text: `PERFECT! ×${this.combo}`, ttl: 0.95 };
      this.audio.playPerfect(this.combo);
      this.hitstopTimer = 0.024;
      this.shakeMag = Math.max(this.shakeMag, 6.5);
      this.addConductor(18);
      this.addHyper(6);
      this.triggerDownbeatWave('perfect', false);

      // Easter egg: 10 consecutive Perfects triggers smug Phoebe + tsundere blush Phrolova!
      if (this.combo > 0 && this.combo % 10 === 0) {
        const pair = BANTER_LINES.combo10[(this.combo / 10) % BANTER_LINES.combo10.length];
        this.banter.triggerPair(4, 4, pair, 3.0, 1.4);
        this.overheadBubbles.push(
          { character: 'phoebe', emote: 4, life: 2.0, maxLife: 2.0 },
          { character: 'phrolova', emote: 4, life: 2.0, maxLife: 2.0 }
        );
      }
    } else if (res.judgment === 'good') {
      this.goodCount++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastJudgment = { kind: 'good', id: this.judgeId++, text: `GOOD ×${this.combo}`, ttl: 0.85 };
      this.audio.playGood();
      this.addConductor(10);
      this.addHyper(3);
      this.triggerDownbeatWave('good', false);
    } else {
      this.missCount++;
      this.combo = 0;
      this.lastJudgment = { kind: 'miss', id: this.judgeId++, text: '走音啦~', ttl: 0.78 };
      this.audio.playMiss();
      this.banter.setEmote(
        'phrolova',
        3,
        BANTER_LINES.missBeat[this.missCount % BANTER_LINES.missBeat.length].phrolova,
        2.0,
        0.5
      );
      this.particles.spawnDamage(this.phrolova.x, this.phrolova.y - 70, '♪?', {
        crit: false,
        color: '#fda4af',
        size: 22,
      });
    }
    this.emitHud();
  }

  private triggerDownbeatWave(kind: 'perfect' | 'good', fromOverdrive: boolean): void {
    const isPerfect = kind === 'perfect';
    const radiusMult = 1 + this.getRelicLv('metronome_weight') * 0.25 + (this.conductor / 100) * 0.3;
    const dmgMult = 1 + this.getRelicLv('metronome_weight') * 0.3 + (this.combo * 0.02);
    const waveR = (isPerfect ? 265 : 190) * radiusMult;
    const waveDmg = (isPerfect ? 58 : 34) * (1 + (this.level - 1) * 0.14) * dmgMult;

    this.shockwaves.push({
      x: this.phrolova.x,
      y: this.phrolova.y,
      radius: 26,
      maxRadius: waveR,
      life: 0.42,
      maxLife: 0.42,
      color: isPerfect ? '#ff2a55' : '#f59e0b',
      lineWidth: isPerfect ? 8 : 5,
    });
    this.phrolovaAnim.triggerSquash(1.24, 0.82, 0.2);

    // Push & damage enemies inside wave
    const inWave = this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, waveR, this.queryBuf);
    for (const e of inWave) {
      this.damageEnemy(e, waveDmg, 'phrolova', isPerfect);
      const a = Math.atan2(e.y - this.phrolova.y, e.x - this.phrolova.x);
      e.vx += Math.cos(a) * (isPerfect ? 240 : 120);
      e.vy += Math.sin(a) * (isPerfect ? 240 : 120);
    }

    // Clear enemy orbs inside wave on Perfect!
    if (isPerfect) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        if ((pr.owner === 'enemy' || pr.owner === 'boss') && Math.hypot(pr.x - this.phrolova.x, pr.y - this.phrolova.y) < waveR) {
          this.particles.burst(pr.x, pr.y, 4, { colors: ['#fda4af', '#fef08a'], speedMin: 30, speedMax: 90, shape: 'spark' });
          this.projectiles.splice(i, 1);
          this.addConductor(2);
        }
      }
    }

    // Heavy sonic shield shatter on Boss!
    if (this.boss) {
      const d = Math.hypot(this.boss.x - this.phrolova.x, this.boss.y - this.phrolova.y);
      if (d <= waveR + this.boss.radius + (fromOverdrive ? 400 : 0)) {
        if (this.boss.shield > 0) {
          const shieldHit = isPerfect ? 160 : 85;
          this.boss.shield = Math.max(0, this.boss.shield - shieldHit);
          this.particles.spawnDamage(this.boss.x, this.boss.y - 54, `破盾 -${shieldHit}`, {
            crit: true,
            color: '#7dd3fc',
            size: 24,
          });
          if (this.boss.shield <= 0) {
            this.boss.state = 'stagger';
            this.boss.stateTimer = 2.6;
            this.shakeMag = 11;
            this.particles.burst(this.boss.x, this.boss.y, 26, { colors: ['#38bdf8', '#fde047', '#fff'], speedMin: 90, speedMax: 320, shape: 'star' });
          }
        }
        this.damageBoss(this.boss, waveDmg * 1.15, 'phrolova', isPerfect);
      }
    }

    // DETONATE ALL SPIDER LILY MARKS across the map!
    const lilyLv = this.getWeaponLv('spider_lily');
    const lilyR = (88 + lilyLv * 22) * radiusMult;
    const lilyDmg = (48 + lilyLv * 24) * (isPerfect ? 1.5 : 1.0) * dmgMult;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.lilyMarked && !fromOverdrive) continue;
      if (fromOverdrive && !e.lilyMarked && i % 3 !== 0) continue;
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
      this.particles.burst(e.x, e.y, isPerfect ? 10 : 6, {
        colors: ['#e11d48', '#ff6b81', '#fef08a'],
        speedMin: 40,
        speedMax: 180,
        shape: 'petal',
      });
      const near = this.enemyHash.queryCircle(e.x, e.y, lilyR, this.queryBuf);
      for (const n of near) {
        this.damageEnemy(n, lilyDmg, 'phrolova', isPerfect);
        if (lilyLv >= 3) n.slowTimer = Math.max(n.slowTimer, 1.5);
      }
    }
    if (this.boss && (this.boss.lilyMarked || fromOverdrive)) {
      this.boss.lilyMarked = false;
      this.particles.burst(this.boss.x, this.boss.y, 14, { colors: ['#e11d48', '#fde047'], speedMin: 70, speedMax: 240, shape: 'petal' });
      this.damageBoss(this.boss, lilyDmg * 1.4, 'phrolova', isPerfect);
    }
  }

  private updateTetherDamage(dt: number): void {
    if (this.tether.state === 'relaxed') return;
    const widthBonus = (1 + this.getRelicLv('taut_string') * 0.4) * (this.tether.state === 'overdrive' ? 1.8 : 1);
    const pad = 16 * widthBonus;
    const dmg = (24 + this.level * 4) * (1 + this.getRelicLv('taut_string') * 0.55) * (this.overdriveActive ? 2.1 : 1);

    const hits = this.enemyHash.querySegment(
      this.phoebe.x,
      this.phoebe.y - 12,
      this.phrolova.x,
      this.phrolova.y - 12,
      pad,
      this.queryBuf
    );
    for (const e of hits) {
      if (e.tetherHitCd > 0) continue;
      e.tetherHitCd = 0.24;
      e.slowTimer = Math.max(e.slowTimer, 0.5);
      this.damageEnemy(e, dmg, 'tether', false, true); // Bypasses front shields!
      this.addConductor(1.6);
      this.tether.vibAmp = Math.max(this.tether.vibAmp, 10);
    }

    if (this.boss) {
      this.boss.tetherHitCd = Math.max(0, this.boss.tetherHitCd - dt);
      if (
        this.boss.tetherHitCd <= 0 &&
        distToSegmentSq(this.boss.x, this.boss.y, this.phoebe.x, this.phoebe.y - 12, this.phrolova.x, this.phrolova.y - 12) <=
          (this.boss.radius + pad) ** 2
      ) {
        this.boss.tetherHitCd = 0.25;
        this.damageBoss(this.boss, dmg * 1.1, 'tether', false);
        this.addConductor(3.5);
      }
    }
  }

  private rebuildOrbitSkewers(): void {
    const lv = this.getWeaponLv('roast_skewer');
    const count = lv >= 4 ? 4 : lv >= 2 ? 3 : lv >= 1 ? 2 : 0;
    this.orbitSkewers = [];
    for (let i = 0; i < count; i++) {
      this.orbitSkewers.push({
        angle: (i * Math.PI * 2) / count,
        radius: 86 + lv * 5,
        hitCooldowns: new Map(),
        burnDropTimer: 0.45 * i,
      });
    }
  }

  private updateWeapons(dt: number, mouseWorldX: number, mouseWorldY: number, mouseDown: boolean): void {
    const cdMult = this.getCooldownMult();
    const hyperRate = 1 + (this.hyper / 100) * 0.35;
    const rosinRate = 1 + this.getRelicLv('baton_rosin') * 0.18;

    // A. Phrolova baton ray toward cursor (hold LMB for rapid stream, gentle auto-wave otherwise!)
    this.batonCd -= dt * rosinRate;
    const fireInterval = (mouseDown ? 0.19 : 0.62) * cdMult;
    if (this.batonCd <= 0) {
      this.batonCd = fireInterval;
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
      const spd = 620;
      this.projectiles.push({
        id: this.nextEntityId++,
        owner: 'phrolova',
        kind: 'baton_ray',
        x: this.phrolova.x,
        y: this.phrolova.y - 14,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        radius: 10,
        damage: 16 + this.level * 2.5,
        critChance: this.getCritChance(),
        pierce: mouseDown ? 2 : 1,
        bouncesLeft: 0,
        life: 1.0,
        maxLife: 1.0,
        rot: Math.atan2(dy, dx),
        rotSpeed: 0,
        color: '#e11d48',
        hitIds: new Set(),
      });
    }

    // B. Weapon 1: 回旋圣光烤串 (roast_skewer)
    const skLv = this.getWeaponLv('roast_skewer');
    if (skLv > 0) {
      const rotSpd = (2.6 + skLv * 0.45) * hyperRate;
      const dmg = (19 + skLv * 8) * (1 + this.getRelicLv('spicy_cumin') * 0.25);
      for (const sk of this.orbitSkewers) {
        sk.angle += rotSpd * dt;
        const sx = this.phoebe.x + Math.cos(sk.angle) * sk.radius;
        const sy = this.phoebe.y - 18 + Math.sin(sk.angle) * sk.radius * 0.85;
        for (const [id, cd] of sk.hitCooldowns) {
          if (cd - dt <= 0) sk.hitCooldowns.delete(id);
          else sk.hitCooldowns.set(id, cd - dt);
        }
        const hits = this.enemyHash.queryCircle(sx, sy, 28, this.queryBuf);
        for (const e of hits) {
          if (sk.hitCooldowns.has(e.id)) continue;
          sk.hitCooldowns.set(e.id, 0.34);
          this.damageEnemy(e, dmg, 'phoebe');
        }
        if (this.boss && !sk.hitCooldowns.has(this.boss.id) && Math.hypot(this.boss.x - sx, this.boss.y - sy) < this.boss.radius + 26) {
          sk.hitCooldowns.set(this.boss.id, 0.34);
          this.damageBoss(this.boss, dmg, 'phoebe');
        }
        sk.burnDropTimer -= dt;
        if (sk.burnDropTimer <= 0) {
          sk.burnDropTimer = 0.85;
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'burn',
            x: sx,
            y: sy + 16,
            radius: 30 + skLv * 6,
            life: 1.9,
            maxLife: 1.9,
            damage: 7 + skLv * 3.5,
            tickCd: 0.2,
            owner: 'phoebe',
          });
        }
      }
      if (skLv >= 3) {
        this.skewerThrowCd -= dt * hyperRate;
        if (this.skewerThrowCd <= 0) {
          this.skewerThrowCd = 2.4 * cdMult;
          const target = this.findNearestEnemy(this.phoebe.x, this.phoebe.y, 440);
          const ang = target ? Math.atan2(target.y - this.phoebe.y, target.x - this.phoebe.x) : this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phoebe',
            kind: 'skewer_throw',
            x: this.phoebe.x,
            y: this.phoebe.y - 14,
            vx: Math.cos(ang) * 440,
            vy: Math.sin(ang) * 440,
            radius: 14,
            damage: dmg * 1.4,
            critChance: this.getCritChance(),
            pierce: 4,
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

    // C. Weapon 2: 野餐篮空投 (picnic_basket)
    const pbLv = this.getWeaponLv('picnic_basket');
    if (pbLv > 0) {
      this.basketCd -= dt;
      if (this.basketCd <= 0) {
        this.basketCd = Math.max(1.8, 4.2 - pbLv * 0.4) * cdMult;
        const count = pbLv >= 4 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const target = this.enemies.length > 0 ? this.enemies[this.rng.int(0, Math.min(this.enemies.length - 1, 14))] : null;
          const tx = target ? target.x + this.rng.range(-40, 40) : this.phoebe.x + this.rng.range(-180, 180);
          const ty = target ? target.y + this.rng.range(-40, 40) : this.phoebe.y + this.rng.range(-150, 150);
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'picnic_basket_warn',
            x: clamp(tx, WORLD_MARGIN + 32, WORLD_W - WORLD_MARGIN - 32),
            y: clamp(ty, WORLD_MARGIN + 32, WORLD_H - WORLD_MARGIN - 32),
            radius: 68 + pbLv * 12,
            life: 0.78,
            maxLife: 0.78,
            damage: 40 + pbLv * 18,
            tickCd: 0,
            owner: 'phoebe',
          });
        }
      }
    }

    // D. Weapon 3: 大草帽星光弹幕 (starlight_hat)
    const shLv = this.getWeaponLv('starlight_hat');
    if (shLv > 0) {
      this.starlightCd -= dt * hyperRate;
      if (this.starlightCd <= 0) {
        this.starlightCd = 1.38 * cdMult;
        const count = shLv >= 4 ? 7 : shLv >= 2 ? 5 : 3;
        const dmg = (18 + shLv * 8) * (1 + this.getRelicLv('stray_sparkle') * 0.18);
        for (let i = 0; i < count; i++) {
          const ang = this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phoebe',
            kind: 'starlight',
            x: this.phoebe.x,
            y: this.phoebe.y - 24,
            vx: Math.cos(ang) * 380,
            vy: Math.sin(ang) * 380,
            radius: 12,
            damage: dmg,
            critChance: this.getCritChance(),
            pierce: 1,
            bouncesLeft: shLv >= 5 ? 4 : shLv >= 4 ? 3 : shLv >= 2 ? 2 : 1,
            life: 2.1,
            maxLife: 2.1,
            rot: 0,
            rotSpeed: 8,
            color: '#facc15',
            hitIds: new Set(),
          });
        }
      }
    }

    // E. Weapon 4: 彼岸花印记阵 (spider_lily)
    const slLv = this.getWeaponLv('spider_lily');
    if (slLv > 0) {
      this.lilySeedCd -= dt;
      if (this.lilySeedCd <= 0) {
        this.lilySeedCd = Math.max(0.75, 1.85 - slLv * 0.18) * cdMult;
        const maxMarks = slLv >= 4 ? 7 : slLv >= 2 ? 5 : 3;
        let placed = 0;
        for (let i = 0; i < this.enemies.length && placed < maxMarks; i++) {
          const e = this.enemies[i];
          if (!e.lilyMarked && Math.hypot(e.x - this.phrolova.x, e.y - this.phrolova.y) < 520) {
            e.lilyMarked = true;
            e.lilyTimer = 12;
            placed++;
          }
        }
        if (this.boss && !this.boss.lilyMarked) {
          this.boss.lilyMarked = true;
        }
      }
    }

    // F. Weapon 5: 死鱼眼追魂音符 (deadeye_note)
    const dnLv = this.getWeaponLv('deadeye_note');
    if (dnLv > 0) {
      this.noteCd -= dt * rosinRate;
      if (this.noteCd <= 0) {
        this.noteCd = (dnLv >= 4 ? 1.1 : 1.45) * cdMult;
        const count = dnLv >= 4 ? 4 : dnLv >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const ang = this.rng.range(0, Math.PI * 2);
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phrolova',
            kind: 'deadeye_note',
            x: this.phrolova.x,
            y: this.phrolova.y - 20,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            radius: 13,
            damage: 22 + dnLv * 9,
            critChance: this.getCritChance(),
            pierce: dnLv >= 2 ? 3 : 2,
            bouncesLeft: 0,
            life: 2.3,
            maxLife: 2.3,
            rot: 0,
            rotSpeed: 0,
            color: '#8b5cf6',
            hitIds: new Set(),
            homing: true,
            slowSec: dnLv >= 3 ? 1.6 : 0.8,
            vulnSec: 3.0,
          });
        }
      }
    }

    // G. Weapon 6: 过期演出票飞刃 (ticket_blade)
    const tbLv = this.getWeaponLv('ticket_blade');
    if (tbLv > 0) {
      this.ticketBladeCd -= dt * rosinRate;
      if (this.ticketBladeCd <= 0) {
        this.ticketBladeCd = 1.9 * cdMult;
        const count = tbLv >= 4 ? 7 : tbLv >= 2 ? 5 : 3;
        const baseAng = Math.atan2(mouseWorldY - this.phrolova.y, mouseWorldX - this.phrolova.x);
        const spread = 0.65;
        for (let i = 0; i < count; i++) {
          const off = (i / (count - 1) - 0.5) * spread;
          const a = baseAng + off;
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'phrolova',
            kind: 'ticket_blade',
            x: this.phrolova.x,
            y: this.phrolova.y - 16,
            vx: Math.cos(a) * 540,
            vy: Math.sin(a) * 540,
            radius: 12,
            damage: 22 + tbLv * 10,
            critChance: this.getCritChance() + (tbLv >= 2 ? 0.1 : 0),
            pierce: tbLv >= 3 ? 3 : 2,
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

    // H. Evolution: 【VIP 野餐终末席位】 maintains moving picnic field
    if (this.evolutions.has('vip_picnic_seat')) {
      const mx = (this.phoebe.x + this.phrolova.x) / 2;
      const my = (this.phoebe.y + this.phrolova.y) / 2;
      let field = this.groundZones.find((z) => z.id === this.vipFieldId);
      if (!field) {
        field = {
          id: this.nextEntityId++,
          kind: 'vip_field',
          x: mx,
          y: my,
          radius: 260,
          life: 99999,
          maxLife: 99999,
          damage: 0,
          tickCd: 0.25,
          owner: 'duo',
        };
        this.vipFieldId = field.id;
        this.groundZones.unshift(field);
      }
      field.x = mx;
      field.y = my;
      // Magnetize ALL XP gems across the map!
      for (const pk of this.pickups) {
        if (pk.kind === 'xp') pk.magnetized = true;
      }
    }
  }

  private updateGroundZones(dt: number): void {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      if (z.kind !== 'vip_field') z.life -= dt;

      if (z.kind === 'picnic_basket_warn' && z.life <= 0) {
        // Basket impact stun + snack burst!
        this.shockwaves.push({
          x: z.x,
          y: z.y,
          radius: 12,
          maxRadius: z.radius,
          life: 0.35,
          maxLife: 0.35,
          color: '#10b981',
          lineWidth: 6,
        });
        this.particles.burst(z.x, z.y, 12, { colors: ['#fef08a', '#34d399', '#fb923c'], shape: 'star' });
        const hits = this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf);
        for (const e of hits) {
          this.damageEnemy(e, z.damage, 'phoebe');
          e.stunTimer = Math.max(e.stunTimer, 1.3);
        }
        // Spawn snack pickup!
        const r = this.rng.next();
        const kind = r < 0.5 ? 'skewer' : r < 0.78 ? 'chili' : r < 0.9 ? 'ticket' : 'charred';
        this.pickups.push({
          id: this.nextEntityId++,
          kind,
          x: z.x + this.rng.range(-14, 14),
          y: z.y + this.rng.range(-14, 14),
          vx: 0,
          vy: 0,
          value: kind === 'ticket' ? 12 : 24,
          radius: 16,
          bobPhase: this.rng.range(0, 6),
          magnetized: false,
          life: 24,
        });
        this.groundZones.splice(i, 1);
        continue;
      }

      if (z.kind === 'boss_telegraph_circle' && z.life <= 0) {
        this.shockwaves.push({
          x: z.x,
          y: z.y,
          radius: 10,
          maxRadius: z.radius,
          life: 0.32,
          maxLife: 0.32,
          color: '#ef4444',
          lineWidth: 7,
        });
        if (Math.hypot(this.phoebe.x - z.x, this.phoebe.y - z.y) <= z.radius) {
          this.damagePlayer(z.damage);
        }
        this.groundZones.splice(i, 1);
        continue;
      }

      if (z.kind === 'burn' || z.kind === 'grill') {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.28;
          const hits = this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf);
          for (const e of hits) {
            this.damageEnemy(e, z.damage, z.kind === 'grill' ? 'duo' : 'phoebe', false, true);
          }
          if (this.boss && Math.hypot(this.boss.x - z.x, this.boss.y - z.y) <= z.radius + this.boss.radius) {
            this.damageBoss(this.boss, z.damage * 0.9, z.kind === 'grill' ? 'duo' : 'phoebe', false);
          }
          if (z.kind === 'grill' && this.rng.chance(0.08)) {
            this.pickups.push({
              id: this.nextEntityId++,
              kind: 'skewer',
              x: z.x + this.rng.range(-40, 40),
              y: z.y + this.rng.range(-40, 40),
              vx: 0,
              vy: 0,
              value: 20,
              radius: 15,
              bobPhase: 0,
              magnetized: false,
              life: 16,
            });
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
      } else if (z.kind === 'vip_field') {
        const inside = this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf);
        for (const e of inside) e.slowTimer = Math.max(e.slowTimer, 0.3);
      }

      if (z.life <= 0) {
        if (z.kind === 'boss_safe_zone') {
          // Final Maestro arena pulse! Anyone outside safe zone gets zapped!
          if (Math.hypot(this.phoebe.x - z.x, this.phoebe.y - z.y) > z.radius) {
            this.damagePlayer(22);
          } else {
            this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 68, '安全!', { color: '#4ade80', size: 22 });
          }
          this.shakeMag = Math.max(this.shakeMag, 8);
        }
        this.groundZones.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homing) {
        const target = this.boss ?? this.findNearestEnemy(p.x, p.y, 440);
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          const spd = Math.hypot(p.vx, p.vy) || 320;
          p.vx += ((dx / len) * spd - p.vx) * Math.min(1, dt * 6.5);
          p.vy += ((dy / len) * spd - p.vy) * Math.min(1, dt * 6.5);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      // Bouncing starlight bounds
      if (p.bouncesLeft > 0) {
        if (p.x < WORLD_MARGIN || p.x > WORLD_W - WORLD_MARGIN) {
          p.vx *= -1;
          p.x = clamp(p.x, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
          p.bouncesLeft--;
        }
        if (p.y < WORLD_MARGIN || p.y > WORLD_H - WORLD_MARGIN) {
          p.vy *= -1;
          p.y = clamp(p.y, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);
          p.bouncesLeft--;
        }
      }

      if (p.owner === 'enemy' || p.owner === 'boss') {
        // Phrolova can intercept weak enemy bullets while running high Conductor!
        if (Math.hypot(p.x - this.phrolova.x, p.y - this.phrolova.y) <= this.phrolova.radius + p.radius + 4) {
          this.addConductor(5);
          this.particles.burst(p.x, p.y, 5, { colors: ['#fda4af', '#fff'], speedMin: 30, speedMax: 100, shape: 'spark' });
          this.projectiles.splice(i, 1);
          continue;
        }
        if (Math.hypot(p.x - this.phoebe.x, p.y - this.phoebe.y) <= this.phoebe.radius + p.radius - 4) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
          continue;
        }
        continue;
      }

      // Friendly projectile hitting enemies
      const hits = this.enemyHash.queryCircle(p.x, p.y, p.radius + 6, this.queryBuf);
      let consumed = false;
      for (const e of hits) {
        if (p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);
        const crit = this.rng.chance(p.critChance);
        if (p.slowSec) e.slowTimer = Math.max(e.slowTimer, p.slowSec);
        if (p.vulnSec) e.vulnTimer = Math.max(e.vulnTimer, p.vulnSec);
        this.damageEnemy(e, p.damage, p.owner === 'phoebe' ? 'phoebe' : 'phrolova', crit);

        if (crit && p.kind === 'ticket_blade') {
          this.ticketBladeCd = Math.max(0, this.ticketBladeCd - (this.getWeaponLv('ticket_blade') >= 4 ? 0.36 : 0.18));
        }

        if (p.bouncesLeft > 0) {
          p.bouncesLeft--;
          const ang = Math.atan2(p.vy, p.vx) + this.rng.range(1.3, 2.4);
          const spd = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(ang) * spd;
          p.vy = Math.sin(ang) * spd;
        } else if (p.pierce > 0) {
          p.pierce--;
        } else {
          consumed = true;
          break;
        }
      }

      if (!consumed && this.boss && !p.hitIds.has(this.boss.id)) {
        if (Math.hypot(p.x - this.boss.x, p.y - this.boss.y) <= p.radius + this.boss.radius) {
          p.hitIds.add(this.boss.id);
          const crit = this.rng.chance(p.critChance);
          this.damageBoss(this.boss, p.damage, p.owner === 'phoebe' ? 'phoebe' : 'phrolova', crit);
          if (p.pierce > 0) p.pierce--;
          else consumed = true;
        }
      }

      if (consumed) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.onEnemyKilled(e);
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.vulnTimer > 0) e.vulnTimer -= dt;
      if (e.tetherHitCd > 0) e.tetherHitCd -= dt;

      if (e.stunTimer <= 0) {
        const dx = this.phoebe.x - e.x;
        const dy = this.phoebe.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        e.facingX = dx / dist;
        e.facingY = dy / dist;
        const slowMult = e.slowTimer > 0 ? 0.5 : 1;

        if (e.kind === 'metronome_imp' && e.beatDashTimer > 0) {
          e.beatDashTimer -= dt;
          e.vx = e.beatDashDirX * e.speed * 3.1 * slowMult;
          e.vy = e.beatDashDirY * e.speed * 3.1 * slowMult;
        } else {
          const desiredSpd = e.kind === 'offkey_ghost' && dist < 240 ? e.speed * 0.25 : e.speed * slowMult;
          e.vx += (e.facingX * desiredSpd - e.vx) * Math.min(1, dt * 6);
          e.vy += (e.facingY * desiredSpd - e.vy) * Math.min(1, dt * 6);
        }

        // Off-key ghost ranged shot
        if (e.kind === 'offkey_ghost') {
          e.attackCd -= dt;
          if (e.attackCd <= 0 && dist < 560) {
            e.attackCd = 3.1;
            this.projectiles.push({
              id: this.nextEntityId++,
              owner: 'enemy',
              kind: 'sonic_orb',
              x: e.x,
              y: e.y,
              vx: e.facingX * 185,
              vy: e.facingY * 185,
              radius: 9,
              damage: e.damage,
              critChance: 0,
              pierce: 0,
              bouncesLeft: 0,
              life: 3.2,
              maxLife: 3.2,
              rot: 0,
              rotSpeed: 0,
              color: '#a855f7',
              hitIds: new Set(),
            });
          }
        }
      } else {
        e.vx *= Math.pow(0.85, dt * 60);
        e.vy *= Math.pow(0.85, dt * 60);
      }

      // Soft separation from neighbors so swarms look organic, not stacked!
      const sepNeighbors = this.enemyHash.queryCircle(e.x, e.y, e.radius * 1.9, this.queryBuf);
      let sx = 0;
      let sy = 0;
      let count = 0;
      for (let k = 0; k < sepNeighbors.length && count < 6; k++) {
        const o = sepNeighbors[k];
        if (o.id === e.id) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const d = Math.hypot(ox, oy) || 0.1;
        if (d < e.radius + o.radius) {
          sx += (ox / d) * (e.radius + o.radius - d);
          sy += (oy / d) * (e.radius + o.radius - d);
          count++;
        }
      }
      e.x = clamp(e.x + (e.vx + sx * 3.5) * dt, WORLD_MARGIN, WORLD_W - WORLD_MARGIN);
      e.y = clamp(e.y + (e.vy + sy * 3.5) * dt, WORLD_MARGIN, WORLD_H - WORLD_MARGIN);

      // Contact damage on Phoebe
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

    b.wobblePhase += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.slowTimer > 0) b.slowTimer -= dt;
    if (b.vulnTimer > 0) b.vulnTimer -= dt;

    // Final Maestro Phase 2 transition at 50% HP!
    if (b.kind === 'finale_maestro' && b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      b.shield = b.maxShield;
      b.laserActive = true;
      this.shakeMag = 12;
      this.banter.triggerPair(3, 2, {
        phoebe: '呜哇它变身成紫色大章鱼啦！',
        phrolova: '二阶段旋转激光——绕着走，踩拍破盾！',
      }, 3.6, 1.5);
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
    const spd = (b.kind === 'charcoal_knight' ? 112 : b.kind === 'finale_maestro' ? 96 : 74) * (b.slowTimer > 0 ? 0.65 : 1);

    if (b.state === 'charge') {
      b.stateTimer -= dt;
      b.x = clamp(b.x + b.chargeDirX * 420 * dt, WORLD_MARGIN + 20, WORLD_W - WORLD_MARGIN - 20);
      b.y = clamp(b.y + b.chargeDirY * 420 * dt, WORLD_MARGIN + 20, WORLD_H - WORLD_MARGIN - 20);
      if (b.kind === 'charcoal_knight' && Math.floor(b.stateTimer * 16) % 2 === 0) {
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
          damage: 14,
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
      if (b.kind === 'tuba_giant') {
        b.actionCd = 2.8;
        const count = 12;
        for (let k = 0; k < count; k++) {
          const a = (k * Math.PI * 2) / count + b.wobblePhase;
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'boss',
            kind: 'boss_ring_orb',
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 195,
            vy: Math.sin(a) * 195,
            radius: 12,
            damage: 15,
            critChance: 0,
            pierce: 0,
            bouncesLeft: 0,
            life: 4.5,
            maxLife: 4.5,
            rot: 0,
            rotSpeed: 0,
            color: '#f59e0b',
            hitIds: new Set(),
          });
        }
      } else if (b.kind === 'charcoal_knight') {
        b.actionCd = 3.6;
        b.state = 'windup';
        b.stateTimer = 0.7;
        b.chargeDirX = dx / dist;
        b.chargeDirY = dy / dist;
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'boss_telegraph_circle',
          x: this.phoebe.x,
          y: this.phoebe.y,
          radius: 90,
          life: 1.0,
          maxLife: 1.0,
          damage: 20,
          tickCd: 0,
          owner: 'enemy',
        });
      } else {
        // finale_maestro: beat safe zones + radial barrages!
        b.actionCd = b.phase === 2 ? 2.5 : 3.2;
        const safeX = clamp(this.phoebe.x + this.rng.range(-180, 180), WORLD_MARGIN + 100, WORLD_W - WORLD_MARGIN - 100);
        const safeY = clamp(this.phoebe.y + this.rng.range(-150, 150), WORLD_MARGIN + 100, WORLD_H - WORLD_MARGIN - 100);
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'boss_safe_zone',
          x: safeX,
          y: safeY,
          radius: 88,
          life: 2.2,
          maxLife: 2.2,
          damage: 0,
          tickCd: 0,
          owner: 'enemy',
        });
        const count = b.phase === 2 ? 16 : 10;
        for (let k = 0; k < count; k++) {
          const a = (k * Math.PI * 2) / count + b.wobblePhase * 1.4;
          this.projectiles.push({
            id: this.nextEntityId++,
            owner: 'boss',
            kind: 'boss_ring_orb',
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * (b.phase === 2 ? 225 : 185),
            vy: Math.sin(a) * (b.phase === 2 ? 225 : 185),
            radius: 11,
            damage: 16,
            critChance: 0,
            pierce: 0,
            bouncesLeft: 0,
            life: 4.5,
            maxLife: 4.5,
            rot: 0,
            rotSpeed: 0,
            color: b.phase === 2 ? '#c084fc' : '#e11d48',
            hitIds: new Set(),
          });
        }
      }
    }

    // Final Boss rotating laser in Phase 2
    if (b.laserActive) {
      b.laserAngle += b.laserSpeed * dt;
      for (let k = 0; k < 2; k++) {
        const ang = b.laserAngle + k * Math.PI;
        const lx = b.x + Math.cos(ang) * 420;
        const ly = b.y + Math.sin(ang) * 420;
        this.lasers.push({ x1: b.x, y1: b.y, x2: lx, y2: ly, color: 'rgba(225, 29, 72, 0.72)', width: 14, life: 0.06, maxLife: 0.06 });
        if (distToSegmentSq(this.phoebe.x, this.phoebe.y, b.x, b.y, lx, ly) <= 22 ** 2) {
          this.damagePlayer(14);
        }
      }
    }

    // Boss contact damage
    if (Math.hypot(b.x - this.phoebe.x, b.y - this.phoebe.y) < b.radius + this.phoebe.radius - 10) {
      this.damagePlayer(20);
    }
  }

  private onEnemyKilled(e: EnemyEntity): void {
    this.kills++;
    this.particles.burst(e.x, e.y, e.elite ? 16 : 8, {
      colors: e.kind === 'charcoal_bomb' ? ['#f97316', '#facc15', '#57534e'] : ['#fde047', '#fda4af', '#fff'],
      speedMin: 40,
      speedMax: 180,
      shape: e.elite ? 'star' : 'circle',
    });

    if (e.kind === 'charcoal_bomb') {
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'boss_telegraph_circle',
        x: e.x,
        y: e.y,
        radius: 68,
        life: 0.85,
        maxLife: 0.85,
        damage: 13,
        tickCd: 0,
        owner: 'enemy',
      });
    }

    const ticketMult = 1 + this.metaSave.upgrades.ticketMult * 0.2 + this.getRelicLv('vintage_ticket') * 0.3;
    // Drop XP gem
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'xp',
      x: e.x,
      y: e.y,
      vx: this.rng.range(-40, 40),
      vy: this.rng.range(-40, 40),
      value: Math.round(e.xpValue * (1 + this.getRelicLv('vintage_ticket') * 0.3)),
      radius: 12,
      bobPhase: this.rng.range(0, 6),
      magnetized: false,
      life: 32,
    });

    // Chance to drop Performance Ticket or Skewer
    if (e.elite || this.rng.chance(0.08 * ticketMult)) {
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'ticket',
        x: e.x + 12,
        y: e.y - 8,
        vx: 0,
        vy: 0,
        value: Math.round((e.elite ? 14 : 3) * ticketMult),
        radius: 14,
        bobPhase: 0,
        magnetized: false,
        life: 30,
      });
    }
    if (this.rng.chance(0.032 * (1 + this.metaSave.upgrades.skewerRate * 0.15))) {
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'skewer',
        x: e.x - 10,
        y: e.y + 8,
        vx: 0,
        vy: 0,
        value: 20,
        radius: 15,
        bobPhase: 1,
        magnetized: false,
        life: 25,
      });
    }
  }

  private onBossDefeated(b: BossEntity): void {
    this.kills += 5;
    this.defeatedBosses.push(b.kind);
    const ticketBonus = Math.round((b.kind === 'finale_maestro' ? 120 : 55) * (1 + this.metaSave.upgrades.ticketMult * 0.2));
    this.runTickets += ticketBonus;
    this.shakeMag = 14;
    this.particles.burst(b.x, b.y, 42, { colors: ['#facc15', '#e11d48', '#fff', '#60a5fa'], speedMin: 120, speedMax: 420, shape: 'star' });
    this.shockwaves.push({ x: b.x, y: b.y, radius: 20, maxRadius: 480, life: 0.7, maxLife: 0.7, color: '#facc15', lineWidth: 12 });

    // Burst big XP shower & celebratory skewer
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: i % 4 === 0 ? 'skewer' : 'xp',
        x: b.x + Math.cos(a) * 55,
        y: b.y + Math.sin(a) * 55,
        vx: Math.cos(a) * 140,
        vy: Math.sin(a) * 140,
        value: 35,
        radius: 14,
        bobPhase: i,
        magnetized: true,
        life: 40,
      });
    }

    if (b.kind === 'finale_maestro' && !this.isEndless) {
      this.finishRun(true);
    } else {
      this.banter.triggerPair(4, 0, {
        phoebe: '耶！大坏蛋打跑啦，开吃！',
        phrolova: '……呼。不错，总算没有拖我后腿。',
      }, 3.6, 1.4);
      this.audio.playLevelUp();
    }
  }

  private damageEnemy(e: EnemyEntity, rawDmg: number, src: 'phoebe' | 'phrolova' | 'tether' | 'duo', crit = false, bypassShield = false): void {
    let dmg = rawDmg;
    // Queue Shield Guard reduces frontal attacks unless flanked by tether / AoE!
    if (e.kind === 'queue_shield' && !bypassShield && src !== 'tether') {
      const hitFrom = src === 'phoebe' ? this.phoebe : this.phrolova;
      const toHitX = hitFrom.x - e.x;
      const toHitY = hitFrom.y - e.y;
      const l = Math.hypot(toHitX, toHitY) || 1;
      const dot = (toHitX / l) * e.facingX + (toHitY / l) * e.facingY;
      if (dot > 0.35) dmg *= 0.42;
    }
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

    if (this.settings.showDamageNumbers && (crit || this.rng.chance(0.55))) {
      this.particles.spawnDamage(e.x, e.y - 16, dmg, {
        crit,
        color: src === 'tether' ? '#fda4af' : crit ? '#ffdf4d' : '#fffdf5',
      });
    }
    this.audio.playHit(crit);
  }

  private damageBoss(b: BossEntity, rawDmg: number, src: 'phoebe' | 'phrolova' | 'tether' | 'duo', crit = false): void {
    let dmg = rawDmg;
    if (b.vulnTimer > 0) dmg *= 1.22;
    if (crit) dmg *= this.getCritMult();
    if (b.shield > 0) dmg *= 0.35; // Shielded bosses resist raw DPS -> encourages beat breaking!

    b.hp -= dmg;
    b.hitFlash = 0.1;
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else if (src === 'tether') this.tetherDamage += dmg;
    else {
      this.phoebeDamage += dmg * 0.5;
      this.phrolovaDamage += dmg * 0.5;
    }

    if (this.settings.showDamageNumbers) {
      this.particles.spawnDamage(b.x + this.rng.range(-20, 20), b.y - 34, dmg, {
        crit,
        color: b.shield > 0 ? '#bae6fd' : crit ? '#ffdf4d' : '#fffdf5',
      });
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.phoebe.invulnTimer > 0 || this.overdriveActive) return;

    // Giant Sunhat block!
    const hatLv = this.getRelicLv('giant_sunhat');
    if (hatLv > 0 && this.shieldCd <= 0) {
      this.shieldCd = Math.max(6, 15 - (hatLv - 1) * 2);
      this.phoebe.invulnTimer = 0.65;
      this.particles.ring(this.phoebe.x, this.phoebe.y, 20, 120, '#60a5fa', 0.4);
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 68, '草帽格挡!', { color: '#93c5fd', size: 22 });
      return;
    }

    const earplugMult = Math.pow(0.86, this.getRelicLv('earplugs'));
    const armor = this.getRelicLv('bbq_apron') * 2;
    const dmg = Math.max(2, Math.round(rawDmg * earplugMult - armor));
    this.hp -= dmg;
    this.damageTaken += dmg;
    this.phoebe.invulnTimer = 0.72;
    this.phoebe.hitFlash = 0.25;
    this.shakeMag = Math.max(this.shakeMag, 8);
    this.audio.playPlayerHurt();
    this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 64, `-${dmg}`, {
      crit: true,
      color: '#ff6b81',
      size: 24,
    });

    // Earplugs knockback wave
    if (this.getRelicLv('earplugs') > 0) {
      const knock = this.enemyHash.queryCircle(this.phoebe.x, this.phoebe.y, 130, this.queryBuf);
      for (const e of knock) {
        const a = Math.atan2(e.y - this.phoebe.y, e.x - this.phoebe.x);
        e.vx += Math.cos(a) * 280;
        e.vy += Math.sin(a) * 280;
      }
    }

    if (this.hp <= 0) {
      if (this.reviveAvailable) {
        // Half-Eaten Skewer revive easter egg!
        this.reviveAvailable = false;
        this.reviveUsed = true;
        this.hp = this.maxHp;
        this.phoebe.invulnTimer = 2.0;
        this.shakeMag = 12;
        this.shockwaves.push({ x: this.phoebe.x, y: this.phoebe.y, radius: 18, maxRadius: 340, life: 0.55, maxLife: 0.55, color: '#f59e0b', lineWidth: 10 });
        const knock = this.enemyHash.queryCircle(this.phoebe.x, this.phoebe.y, 320, this.queryBuf);
        for (const e of knock) {
          const a = Math.atan2(e.y - this.phoebe.y, e.x - this.phoebe.x);
          e.vx += Math.cos(a) * 380;
          e.vy += Math.sin(a) * 380;
          e.stunTimer = Math.max(e.stunTimer, 1.5);
        }
        this.banter.triggerPair(5, 4, BANTER_LINES.revive[0], 3.8, 1.8);
        this.audio.playEvolution();
      } else {
        this.hp = 0;
        this.finishRun(false);
      }
    }
  }

  private updatePickups(dt: number): void {
    const magnetR = 128 * (1 + this.getRelicLv('magnet_fork') * 0.45);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      pk.vx *= Math.pow(0.88, dt * 60);
      pk.vy *= Math.pow(0.88, dt * 60);
      const dx = this.phoebe.x - pk.x;
      const dy = this.phoebe.y - pk.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < magnetR || pk.magnetized) {
        pk.magnetized = true;
        const spd = 460;
        pk.vx = (dx / d) * spd;
        pk.vy = (dy / d) * spd;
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
      if (this.xp >= this.xpNext) {
        this.levelUp();
      }
    } else if (pk.kind === 'ticket') {
      this.runTickets += pk.value;
      this.audio.playPickup('ticket');
      this.particles.spawnDamage(pk.x, pk.y - 24, `+${pk.value} 票`, { color: '#fde047', size: 18 });
    } else if (pk.kind === 'skewer') {
      const heal = Math.round(20 * (1 + this.getRelicLv('picnic_thermos') * 0.3));
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.addHyper(22);
      this.audio.playPickup('skewer');
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 60, `+${heal} HP`, { color: '#4ade80', size: 22 });
      this.banter.triggerPair(0, 0, BANTER_LINES.pickupSkewer[this.kills % BANTER_LINES.pickupSkewer.length], 2.2, 0.5);
    } else if (pk.kind === 'chili') {
      this.phoebe.speedBoostTimer = 5.0;
      this.addHyper(30);
      this.audio.playPickup('chili');
      this.particles.spawnDamage(this.phoebe.x, this.phoebe.y - 60, '超辣冲刺!', { color: '#fb923c', size: 22 });
    } else if (pk.kind === 'charred') {
      // Silly charred skewer easter egg: dizzy Phoebe + FULL-SCREEN flame breath!
      this.charredCount++;
      this.phoebe.charredDizzyTimer = 2.4;
      this.addHyper(35);
      this.audio.playPickup('charred');
      this.banter.triggerPair(3, 3, BANTER_LINES.charred[0], 3.0, 1.2);
      this.overheadBubbles.push({ character: 'phoebe', emote: 3, life: 2.0, maxLife: 2.0 });
      const dmg = 34 + this.level * 6 + this.getWeaponLv('picnic_basket') * 14;
      for (let k = 0; k < 18; k++) {
        const a = (k * Math.PI * 2) / 18;
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'phoebe',
          kind: 'flame_breath',
          x: this.phoebe.x,
          y: this.phoebe.y - 16,
          vx: Math.cos(a) * 410,
          vy: Math.sin(a) * 410,
          radius: 18,
          damage: dmg,
          critChance: 0.25,
          pierce: 4,
          bouncesLeft: 0,
          life: 1.0,
          maxLife: 1.0,
          rot: 0,
          rotSpeed: 0,
          color: '#f97316',
          hitIds: new Set(),
        });
      }
    }
  }

  private levelUp(): void {
    this.xp -= this.xpNext;
    this.level++;
    this.xpNext = Math.round(48 + this.level * 22 + Math.pow(this.level, 1.38) * 6);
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
      const evoName = EVOLUTIONS[def.evolutionId].name;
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
        evolutionHint: partnerLv > 0 ? `羁绊已就绪 → 【${evoName}】` : `搭配 ${WEAPONS[def.partnerWeapon].name} 进化【${evoName}】`,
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
        flavor: def.flavor,
      });
    }

    // Keep any locked choices first
    const result: UpgradeChoice[] = [...locked.map((c) => ({ ...c, locked: true }))];
    const pool = candidates.filter((c) => !this.lockedChoiceIds.has(c.id));
    this.rng.shuffle(pool);

    for (const item of pool) {
      if (result.length >= 3) break;
      result.push(item);
    }

    // Fallback healing snack if maxed out!
    while (result.length < 3) {
      result.push({
        id: `snack_${result.length}`,
        kind: 'snack',
        itemId: 'heal_skewer',
        name: '豪华秘制大烤串',
        owner: 'common',
        level: 1,
        maxLevel: 1,
        icon: '🍢',
        tag: '补给 · 满分',
        description: '立即恢复 45 HP 并装满 35% 双人情绪槽！',
        flavor: '全武装毕业了，那就趁热吃串吧！',
      });
    }
    return result;
  }

  toggleLockChoice(choiceId: string): void {
    if (this.lockedChoiceIds.has(choiceId)) {
      this.lockedChoiceIds.delete(choiceId);
    } else {
      this.lockedChoiceIds.add(choiceId);
    }
    this.upgradeChoices = this.upgradeChoices.map((c) => ({
      ...c,
      locked: this.lockedChoiceIds.has(c.id),
    }));
    this.emitHud();
  }

  rerollChoices(): void {
    if (this.phase !== 'levelup') return;
    const cost = this.getRerollCost();
    const totalAvailable = this.metaSave.tickets + this.runTickets;
    if (totalAvailable < cost) return;
    if (this.runTickets >= cost) {
      this.runTickets -= cost;
    } else {
      const rem = cost - this.runTickets;
      this.runTickets = 0;
      this.metaSave = { ...this.metaSave, tickets: Math.max(0, this.metaSave.tickets - rem) };
      saveMetaSave(this.metaSave);
    }
    this.rerollCount++;
    this.audio.playPickup('ticket');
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
        this.maxHp += 28;
        this.hp += 28;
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
    const list = Object.values(EVOLUTIONS);
    for (const evo of list) {
      if (this.evolutions.has(evo.id)) continue;
      const lvA = this.getWeaponLv(evo.weaponA);
      const lvB = this.getWeaponLv(evo.weaponB);
      if (lvA > 0 && lvB > 0 && (lvA >= 5 || lvB >= 5)) {
        this.evolutions.add(evo.id);
        this.lastEvolutionToast = {
          id: evo.id,
          name: evo.name,
          subtitle: evo.subtitle,
          ttl: 4.5,
          maxTtl: 4.5,
        };
        this.audio.playEvolution();
        this.shakeMag = 11;
        this.particles.burst(this.phoebe.x, this.phoebe.y, 32, {
          colors: ['#facc15', '#fb7185', '#ffffff'],
          speedMin: 80,
          speedMax: 320,
          shape: 'star',
        });
        this.banter.triggerPair(1, 4, {
          phoebe: `超级进化【${evo.name}】！`,
          phrolova: evo.flavor,
        }, 4.0, 1.8);
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const r = this.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.radius = r.maxRadius * (1 - Math.pow(1 - t, 3));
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

  private finishRun(victory: boolean): void {
    this.audio.stop();
    if (victory) this.audio.playVictory();
    else this.audio.playGameOver();

    const totalBeats = this.perfectCount + this.goodCount + this.missCount;
    const perfectRate = totalBeats > 0 ? Math.round((this.perfectCount / totalBeats) * 100) : 0;

    // Bonus tickets on victory & endurance
    const ticketMult = 1 + this.metaSave.upgrades.ticketMult * 0.2;
    const timeBonus = Math.round((this.timeSec / 15) * ticketMult);
    const victoryBonus = victory ? Math.round(120 * ticketMult) : 0;
    const totalTicketsEarned = this.runTickets + timeBonus + victoryBonus;

    // Compute funny personalized title & commentary!
    const { title, commentary, pEmote, rEmote } = this.evaluateRunTitle(victory, perfectRate);

    const summary: RunSummary = {
      victory,
      endless: this.isEndless,
      seed: this.currentSeed,
      mode: this.mode,
      survivalSec: Math.round(this.timeSec),
      level: this.level,
      kills: this.kills,
      ticketsEarned: totalTicketsEarned,
      perfectCount: this.perfectCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      maxCombo: this.maxCombo,
      perfectRate,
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
      commentary,
      phoebeEmote: pEmote,
      phrolovaEmote: rEmote,
      damageTaken: this.damageTaken,
      isDailyChallenge: this.isDailyChallenge,
    };

    this.summary = summary;
    this.metaSave = applyRunToMeta(this.metaSave, summary);
    this.phase = victory ? 'victory' : 'gameover';
    this.emitHud();
  }

  private evaluateRunTitle(victory: boolean, perfectRate: number): {
    title: string;
    commentary: string;
    pEmote: EmoteIndex;
    rEmote: EmoteIndex;
  } {
    if (victory && perfectRate >= 75) {
      return {
        title: '音游之神与她的挂件',
        commentary: '“每一拍都踩在弗诺诺心巴上了！”“……别说那么肉麻，只是勉强合拍。”',
        pEmote: 4,
        rEmote: 4,
      };
    }
    if (this.evolutions.has('hell_bbq_symphony')) {
      return {
        title: '米其林彼岸花大厨',
        commentary: '“这顿烤串连终末指挥官都馋哭啦！”“下次把烤炉支远一点谢谢。”',
        pEmote: 1,
        rEmote: 0,
      };
    }
    if (this.yankCount >= 6) {
      return {
        title: '专业坑队友十级',
        commentary: '“绳子弹起来真的好好玩嘛！”“我拉回来的不是队友，是一只野兔。”',
        pEmote: 2,
        rEmote: 1,
      };
    }
    if (this.charredCount >= 2) {
      return {
        title: '野餐消防重点盯防户',
        commentary: '“咳咳……只是火稍微大了那么一点！”“城管已经在路上了。”',
        pEmote: 3,
        rEmote: 3,
      };
    }
    if (victory) {
      return {
        title: '没头脑与不高兴传奇拍档',
        commentary: '“我们天下第一好！”“……勉强算你半个功劳。”',
        pEmote: 1,
        rEmote: 2,
      };
    }
    if (perfectRate < 35 && this.missCount >= 5) {
      return {
        title: '灵魂走音野餐搭子',
        commentary: '“呜哇，是不是草地太滑了？”“我的耳膜工伤谁来报销……”',
        pEmote: 5,
        rEmote: 5,
      };
    }
    return {
      title: '努力营业的草地乐队',
      commentary: '“下次一定要吃饱再打！”“记住，第四拍按空格。”',
      pEmote: 0,
      rEmote: 0,
    };
  }

  private render(_frameDt: number): void {
    if (!this.renderer) return;
    const shakeX = this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.settings.screenShake ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const mousePos = this.input.getMouseScreenPos();
    const mx = mousePos.x + this.camX;
    const my = mousePos.y + this.camY;

    this.renderer.render(
      this.ctx,
      {
        timeSec: this.timeSec,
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
        overdriveActive: this.overdriveActive,
        overdriveRatio: this.overdriveDuration > 0 ? this.overdriveRemaining / this.overdriveDuration : 0,
        hyperRatio: this.hyper / 100,
        conductorRatio: this.conductor / 100,
        shieldReady: this.getRelicLv('giant_sunhat') > 0 && this.shieldCd <= 0,
        props: this.props,
        groundZones: this.groundZones,
        enemies: this.enemies,
        boss: this.boss,
        projectiles: this.projectiles,
        orbitSkewers: this.orbitSkewers,
        pickups: this.pickups,
        shockwaves: this.shockwaves,
        lasers: this.lasers,
        overheadBubbles: this.overheadBubbles,
        mouseWorldX: mx,
        mouseWorldY: my,
        showCursorReticle: this.phase === 'playing',
        isPlaying: this.phase === 'playing',
      },
      this.particles
    );
  }

  private emitHud(): void {
    const hatLv = this.getRelicLv('giant_sunhat');
    const hatMax = Math.max(6, 15 - (Math.max(1, hatLv) - 1) * 2);
    const snap: HudSnapshot = {
      phase: this.phase,
      mode: this.mode,
      seed: this.currentSeed,
      timeSec: this.timeSec,
      maxTimeSec: RUN_DURATION_SEC,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      shieldReady: hatLv > 0 && this.shieldCd <= 0,
      shieldCdRatio: hatLv > 0 ? clamp(1 - this.shieldCd / hatMax, 0, 1) : 0,
      xp: this.xp,
      xpNext: this.xpNext,
      level: this.level,
      kills: this.kills,
      tickets: this.runTickets,
      dashCdRatio: clamp(1 - this.phoebe.dashCooldown / 1.15, 0, 1),
      hyper: Math.round(this.hyper),
      conductor: Math.round(this.conductor),
      overdriveActive: this.overdriveActive,
      overdriveRemaining: this.overdriveRemaining,
      overdriveDuration: this.overdriveDuration,
      tetherDist: Math.round(this.tether.dist),
      tetherState: this.tether.state,
      combo: this.combo,
      perfectCount: this.perfectCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      beatPhase: this.audio.getBeatPhase(),
      beatIndex: this.audio.getBeatIndexInBar(),
      anyBeatUnlocked: this.overdriveActive || this.getRelicLv('sheet_music_stand') > 0,
      lastJudgment: this.lastJudgment
        ? { kind: this.lastJudgment.kind, id: this.lastJudgment.id, text: this.lastJudgment.text }
        : null,
      phoebeEmote: this.banter.phoebeEmote,
      phoebeEmoteTick: this.banter.phoebeEmoteTick,
      phrolovaEmote: this.banter.phrolovaEmote,
      phrolovaEmoteTick: this.banter.phrolovaEmoteTick,
      phoebeBanter: this.banter.phoebeBanter ? { ...this.banter.phoebeBanter } : null,
      phrolovaBanter: this.banter.phrolovaBanter ? { ...this.banter.phrolovaBanter } : null,
      weapons: Array.from(this.weapons.entries()).map(([id, level]) => ({ id, level })),
      evolutions: Array.from(this.evolutions.values()),
      relics: Array.from(this.relics.entries()).map(([id, level]) => ({ id, level })),
      activeBoss: this.boss
        ? {
            kind: this.boss.kind,
            name: this.boss.name,
            hp: Math.max(0, Math.round(this.boss.hp)),
            maxHp: this.boss.maxHp,
            shield: Math.round(this.boss.shield),
            maxShield: this.boss.maxShield,
            phase: this.boss.phase,
          }
        : null,
      bossBanner: this.lastBossBanner ? { ...this.lastBossBanner } : null,
      evolutionToast: this.lastEvolutionToast ? { ...this.lastEvolutionToast } : null,
      rerollCost: this.getRerollCost(),
      totalMetaTickets: this.metaSave.tickets + this.runTickets,
      upgradeChoices: this.upgradeChoices,
      lockedChoiceIds: Array.from(this.lockedChoiceIds.values()),
      summary: this.summary,
      isEndless: this.isEndless,
    };
    this.onHudUpdate(snap);
  }
}
