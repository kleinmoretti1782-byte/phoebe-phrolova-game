import {
  ActionSpriteManager,
  mapBossEchoToActionId,
  type HeroActionPose,
  type PhoebeActionPose,
  type PhrolovaActionPose,
  type ShorekeeperActionPose,
  type ZaniActionPose,
} from '../engine/ActionSpriteManager';
import { loadGameAssets, type LoadedAssets } from '../engine/AssetLoader';
import { isTouchMobileDevice, resolveTouchMode } from '../utils/device';
import { AudioBeatEngine } from '../engine/AudioBeatEngine';
import { BeatAnalyzer, type BeatAnalyzerState } from '../audio/BeatAnalyzer';
import { CameraDirector } from '../engine/CameraDirector';
import { GameLoop } from '../engine/GameLoop';
import { INPUT_BIT, InputManager, type InputSnapshot } from '../engine/InputManager';
import {
  CoopNetwork,
  type CoopConnectionStatus,
  type CoopGuestSlot,
  type CoopPacket,
  type CoopPlayerProfile,
  type CoopPvpveSnap,
  type CoopRole,
  type CoopTransportMode,
  type CoopVfxEvent,
  type CoopWorldSnapshot,
} from '../net/CoopNetwork';
import {
  decodeWorkshopCode,
  encodeWorkshopCode,
  type WorkshopStageConfig,
} from '../modes/CustomStageWorkshop';
import {
  GhostRecorder,
  computeGhostPaceDelta,
  decodeGhostCode,
  encodeGhostCode,
  sampleGhostAtTime,
  type GhostReplayData,
} from '../modes/GhostReplay';
import {
  CoopSyncManager,
  createCoopCombatant,
  type CoopCombatantState,
} from '../net/CoopSyncManager';
import { ParticleSystem } from '../engine/ParticleSystem';
import { ObjectPool, aggregatePoolStats, compactInPlace, swapAndPop } from '../engine/ObjectPool';
import { SeededRNG, getDailySeed } from '../engine/SeededRNG';
import { SpatialHashGrid } from '../engine/SpatialHashGrid';
import { SpriteAnimator, type SpriteAnimState } from '../engine/SpriteAnimator';
import { VFXEngine } from '../engine/VFXEngine';
import { BANTER_LINES, BanterSystem, EMOTE_CATALOG } from './BanterSystem';
import { ALL_BOSS_IDS, FINALE_RUSH_ORDER, getBossDef, isBossEchoId } from './BossRegistry';
import {
  clearIllusiveSuspendedRun,
  generateIllusiveMap,
  getReachableNodeIds,
  saveIllusiveSuspendedRun,
  type IllusiveMapNode,
  type IllusiveMarketItem,
  type IllusiveRunState,
} from '../modes/IllusiveMapGenerator';
import { ILLUSIVE_EVENTS, ILLUSIVE_EVENT_MAP, type IllusiveEventChoice } from '../modes/IllusiveEvents';
import {
  CURSE_ILLUSIVE_RELICS,
  GOLD_ILLUSIVE_RELICS,
  ILLUSIVE_RELIC_MAP,
  POSITIVE_ILLUSIVE_RELICS,
  computeIllusiveBonuses,
  type IllusiveBonusSummary,
} from '../modes/IllusiveRelics';
import { getCharacterDef } from './CharacterRegistry';
import { DirectorSystem } from './DirectorSystem';
import { resolveActiveMapTheme, type SelectableMapId } from './MapRegistry';
import {
  BAD_ROLL_ROASTS,
  DOUBLE_CRIT_CHEERS,
  ECHO_DEFS,
  SONATA_CATALOG,
  SONATA_DEFS,
  STAT_LABELS,
  computeSonataBonuses,
  createStarterEchoes,
  createTrainingSonataEchoes,
  fuseEchoesToNew,
  getActiveFivePieceSonata,
  rollEchoInstance,
  smartAutoEquip,
  smartAutoEquipSonata,
  totalEchoCost,
  tuneEchoInstance,
} from './EchoSystem';
import { computeResonancePassiveStats } from '../systems/ResonanceChain';
import { getUnlockedTitleIds } from './GachaDataBank';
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
import { SKIN_DEFS, computeDataBank, evaluateNewAchievements } from './GachaDataBank';
import { applyRunToMeta, loadMetaSave, loadSettings, recordDiscoveredEcho, saveMetaSave, saveSettings } from './MetaStorage';
import {
  ModeController,
  TOWER_AFFIXES,
  calcCrisisStars,
  createHologramPresetEchoes,
  type HologramConfig,
} from './ModeController';
import { Renderer, type CoopHeroRenderItem, type SoloHeroRenderItem } from './Renderer';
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
  type BossId,
  type CharacterId,
  type ConcertoSplash,
  type DifficultyId,
  type DpsSample,
  type EchoId,
  type EchoInstance,
  type EchoToast,
  type ElementType,
  type EmoteIndex,
  type FinaleSupplyChoice,
  type GameMode,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type IllusiveHudState,
  type MetaSave,
  type PerfTelemetry,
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
  private readonly actionSprites = new ActionSpriteManager();
  private readonly camera = new CameraDirector();
  private readonly enemyHash = new SpatialHashGrid<EchoEnemyEntity>(140, WORLD_W, WORLD_H);
  private readonly queryBuf: EchoEnemyEntity[] = [];
  private readonly softLockBuf: EchoEnemyEntity[] = [];
  private readonly allTargetsBuf: EchoEnemyEntity[] = [];
  private readonly renderEnemiesBuf: EchoEnemyEntity[] = [];
  private readonly renderDropsBuf: FloatingEchoDrop[] = [];
  private readonly renderPickupsBuf: PickupEntity[] = [];
  private readonly renderProjsBuf: ProjectileEntity[] = [];
  private readonly projectilePool = new ObjectPool<ProjectileEntity>(
    'projectiles',
    320,
    () => ({
      id: 0,
      owner: 'phoebe',
      kind: 'spectro_bolt',
      element: 'none',
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      radius: 10,
      damage: 0,
      vibDamage: 0,
      critChance: 0,
      pierce: 0,
      bouncesLeft: 0,
      life: 0,
      maxLife: 1,
      rot: 0,
      rotSpeed: 0,
      color: '#fde047',
      hitIds: new Set<number>(),
    }),
    (p) => {
      p.hitIds.clear();
      p.homing = undefined;
      p.slowSec = undefined;
      p.frazzleAdd = undefined;
      p.ringRefracted = undefined;
      p.dodgeRewarded = undefined;
      p.parryable = undefined;
      p.coopActor = undefined;
    },
    360
  );
  private menuPerfEmitTimer = 0;
  private readonly director = new DirectorSystem();
  private readonly modeCtrl = new ModeController();
  private readonly tether = new TetherPhysics();
  private readonly banter = new BanterSystem();
  private readonly style = new StyleSystem();
  private readonly phoebeAnim = new SpriteAnimator(true);
  private readonly phrolovaAnim = new SpriteAnimator(false);
  private readonly zaniAnim = new SpriteAnimator(true);
  private readonly shorekeeperAnim = new SpriteAnimator(false);
  private lastPhoebeAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private lastPhrolovaAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private lastZaniAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private lastShorekeeperAnim: SpriteAnimState = { view: 'front', flipX: false, scaleX: 1, scaleY: 1, tiltRad: 0, hopY: 0, walkPhase: 0 };
  private loop: GameLoop | null = null;
  private disposed = false;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  public phase: GamePhase = 'menu';
  public mode: GameMode = 'standard';
  public difficulty: DifficultyId = 'inferno';
  public selectedMapId: SelectableMapId = 'classic_auto';
  public biomeStage: BiomeStage = 1;
  public isEndless = false;
  public settings: GameSettings = loadSettings();
  public metaSave: MetaSave = loadMetaSave();
  private rng = new SeededRNG(getDailySeed());
  private currentSeed = getDailySeed();

  // 4-Pick-3 Resonator Squad!
  private squadRoster: CharacterId[] = ['phoebe', 'zani', 'shorekeeper'];
  private leader: CharacterId = 'phoebe';
  private phoebe: CharacterEntity = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
  private phrolova: CharacterEntity = this.makeHero('phrolova', WORLD_W / 2 + 58, WORLD_H / 2 + 12);
  private zani: CharacterEntity = this.makeHero('zani', WORLD_W / 2 - 20, WORLD_H / 2 + 24);
  private shorekeeper: CharacterEntity = this.makeHero('shorekeeper', WORLD_W / 2 + 40, WORLD_H / 2 - 18);

  // v3.3 Milestone 3: Zani Circuit (烈焰值 / 坚壁盾反 / 12秒烈焰大剑狂暴)
  private zaniBlaze = 50;
  private zaniBerserkSec = 0;
  private zaniGuardTimer = 0;
  private zaniGuardCd = 0;
  private zaniSkillCd = 0;
  private zaniLibCd = 0;
  private zaniCombo = 0;
  private zaniActionPose: ZaniActionPose = 'idle';
  private zaniActionTimer = 0;
  private zaniFacingLeft = false;
  private zaniWeaponSwing = 0;
  private zaniAimAngle = 0;

  // v3.3 Milestone 3: Shorekeeper Circuit (化蝶穿梭 / 星蝶群疗 / 3阶进化终极星域 & 免死保命)
  private stellarDomain: StellarDomainEntity | null = null;
  private shorekeeperReviveCharges = 0; // S0..S5 = 1 charge on R; S6 Stage 3 = 2 charges!
  private shorekeeperGliding = false;
  private skS3GlideHealTick = 0;

  // v3.3 Milestone 6: 4-Sonata 5-pc Buff Timers, ObjectPool Aura Emitter & 50-Achievement Trackers
  private sonataCelestialTimer = 0; // 浮星祛暗 5pc: 10s +30% dmg after Heavy or Frazzle detonation
  private sonataEclipseStacks = 0; // 沉日劫明 5pc: 0..5 stacks (+8%/stack = +40% dmg)
  private sonataEclipseTimer = 0;
  private sonataMoonlitCdTimer = 0; // 轻云出月 5pc: 15s -20% skill CD after Concerto/Quick-Swap
  private sonataAuraParticleTimer = 0;
  private runQuickSwapCount = 0;
  private crownlessNoHitParryStreak = 0;
  private lastHitSourceTag: 'normal' | 'skewer_meteor' | 'firework' = 'normal';
  private shorekeeperStamina = 100;
  private shorekeeperSkillCd = 0;
  private shorekeeperShieldTimer = 0;
  private shorekeeperShieldCd = 0;
  private shorekeeperLibCd = 0;
  private shorekeeperCombo = 0;
  private shorekeeperActionPose: ShorekeeperActionPose = 'idle';
  private shorekeeperActionTimer = 0;
  private shorekeeperFacingLeft = false;
  private shorekeeperWeaponSwing = 0;
  private shorekeeperAimAngle = 0;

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

  // v3.2 Milestone 1: Zero-flashback Action Poses, Weapon Choreography & 5 New Skills
  private phoebeActionPose: PhoebeActionPose = 'idle';
  private phoebeActionTimer = 0;
  private phoebeFacingLeft = false;
  private phoebeWeaponSwing = 0;
  private phoebeAimAngle = 0;
  private phoebeShieldTimer = 0;
  private phoebeShieldCd = 0;
  private phoebeMirrorCombo = 0;

  private phrolovaActionPose: PhrolovaActionPose = 'idle';
  private phrolovaActionTimer = 0;
  private phrolovaFacingLeft = false;
  private phrolovaWeaponSwing = 0;
  private phrolovaAimAngle = 0;
  private phrolovaWaltzCd = 0;
  private requiemUsedThisUlt = false;

  private dualUltCharge = 0; // 0..100 shared G Dual Ultimate gauge!
  // v3.2 Milestone 2: Mobile touch mode, smart soft lock-on & perf tiering
  private touchMode = false;
  private mobilePerf = false;
  private lockedTarget: EchoEnemyEntity | null = null;
  private lastMoveDirX = 1;
  private lastMoveDirY = 0;

  // v3.3 Milestone 7: 3P Star-Topology Co-op, 2P PvPvE Race, Custom Workshop, Local MP3 Beat & Hologram Ghost
  public readonly beatAnalyzer = new BeatAnalyzer();
  private beatPerfectCount = 0;
  private ghostRecorder = new GhostRecorder();
  private activeGhost: GhostReplayData | null = null;
  private lastGhostCode: string | null = null;
  private workshopConfig: WorkshopStageConfig | null = null;
  private workshopCode = '';
  private workshopWave = 0;
  private workshopBossPhase = false;
  private lastGamepadName: string | null = null;

  // 2P PvPvE Disruption Race state (Host-authoritative symmetric isolated lanes!)
  private pvpveP1Wave = 1;
  private pvpveP2Wave = 1;
  private readonly pvpveTotalWaves = 5;
  private pvpveP1Score = 0;
  private pvpveP2Score = 0;
  private pvpveP1Pts = 0;
  private pvpveP2Pts = 0;
  private pvpveP1SmokeSec = 0;
  private pvpveP2SmokeSec = 0;
  private pvpveP1Chaos: 'none' | 'haste' | 'gravity' | 'flame' = 'none';
  private pvpveP1ChaosSec = 0;
  private pvpveP2Chaos: 'none' | 'haste' | 'gravity' | 'flame' = 'none';
  private pvpveP2ChaosSec = 0;
  private pvpveP1Alert: string | null = null;
  private pvpveP1AlertSec = 0;
  private pvpveP2Alert: string | null = null;
  private pvpveP2AlertSec = 0;
  private pvpveWinner: { slot: 'p1' | 'p2' | 'draw'; reason: string } | null = null;
  private pvpveClientSnap: CoopPvpveSnap | null = null;
  private pvpveChaosTickCd = 1.2;

  // v3.2/v3.3: Zero-Backend 3P Star-Topology Co-op & 25Hz Sync Engine
  public readonly coopNet = new CoopNetwork();
  private readonly coopSync = new CoopSyncManager();
  public coopActive = false;
  public coopRole: CoopRole = 'none';
  private coopLocalSlot: 'p1' | 'p2' | 'p3' = 'p1';
  private coopP1: CoopCombatantState | null = null;
  private coopP2: CoopCombatantState | null = null;
  private coopP3: CoopCombatantState | null = null;
  private coopOverloadWindowSec = 0;
  private coopOverloadInitiator: 'p1' | 'p2' | 'p3' | null = null;
  private coopOverloadPressed = new Set<'p1' | 'p2' | 'p3'>();
  private coopOverloadCount = 0;
  private coopIntermissionP1Ready = false;
  private coopIntermissionP2Ready = false;
  private coopIntermissionP3Ready = false;
  private coopTowerVoteP1: 'tune' | 'metamorph' | 'skewer' | null = null;
  private coopTowerVoteP2: 'tune' | 'metamorph' | 'skewer' | null = null;
  private coopTowerVoteP3: 'tune' | 'metamorph' | 'skewer' | null = null;
  private coopTowerVoteSec = 0;
  private coopLevelUpActive = false;
  private coopLevelUpSec = 0;
  private coopLevelUpP1Done = false;
  private coopLevelUpP2Done = false;
  private coopLevelUpP3Done = false;
  private coopLevelUpP2Choices: UpgradeChoice[] = [];
  private coopLevelUpP3Choices: UpgradeChoice[] = [];
  // Client-side synced Milestone 4/7 UI state
  private coopClientIntermissionReady: { p1: boolean; p2: boolean; p3?: boolean } = { p1: false, p2: false };
  private coopClientTowerVote: { p1: 'tune' | 'metamorph' | 'skewer' | null; p2: 'tune' | 'metamorph' | 'skewer' | null; p3?: 'tune' | 'metamorph' | 'skewer' | null; sec: number } | null = null;
  private coopClientOverloadPrompt: { initiator: 'p1' | 'p2' | 'p3'; sec: number; pressedCount?: number; neededCount?: number } | null = null;
  private coopClientLevelUp: { level: number; choices: UpgradeChoice[]; myPicked: boolean; matePicked: boolean; timerSec: number } | null = null;
  private coopClientDummyDps: { p1: number; p1Tot: number; p2: number; p2Tot: number; p3?: number; p3Tot?: number } | null = null;
  private coopClientCustomStage: { title: string; wave: number; totalWaves: number; bossPhase: boolean; code: string } | null = null;
  private coopObservers: {
    onStatus?: (
      status: CoopConnectionStatus,
      role: CoopRole,
      roomCode: string,
      errorMsg?: string,
      stageText?: string,
      transportMode?: CoopTransportMode
    ) => void;
    onRtt?: (rttMs: number) => void;
    onLobbyPacket?: (pkt: CoopPacket, fromSlot?: 'p1' | 'p2' | 'p3') => void;
    onGuestLeft?: (slot: CoopGuestSlot, reason: string) => void;
    onPeerDisconnected?: (reason: string) => void;
  } = {};

  // Arena Grapple (`T`)
  private grappleAnchors: GrappleAnchor[] = [];
  private jumpPads: JumpPad[] = [];
  private dataPortals: DataPortal[] = [];
  private lowGravZones: LowGravZone[] = [];
  private readonly quickSwapPool = new ObjectPool<QuickSwapGhost>(
    'quickswap_ghosts',
    8,
    () => ({
      char: 'phoebe',
      skinId: 'phoebe_default',
      weaponId: null,
      pose: 'heavy_cast',
      x: 0,
      y: 0,
      facingLeft: false,
      aimAngle: 0,
      skillTag: 'starflare',
      life: 0,
      maxLife: 0.95,
      pulseCd: 0.2,
      pulsesLeft: 2,
      damagePerPulse: 120,
      haloColor: '#fde047',
    }),
    undefined,
    8
  );
  private comboHeavyChainTimer = 0;
  private surfaceKickupCd = 0;
  private bossFootprintDist = 0;
  private bossFootprintStep = 0;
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
  private get projectiles(): ProjectileEntity[] {
    return this.projectilePool.active;
  }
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
  private zaniDamage = 0;
  private shorekeeperDamage = 0;
  private hecateDamage = 0;
  private echoDamage = 0;
  private reactionDamage = 0;
  private parryAttempts = 0;
  private dpsSamples: DpsSample[] = [];
  private dpsBucketDmg = 0;
  private dpsSampleTimer = 0;
  private peakDps = 0;
  private pendingDpsMarker: 'lib' | 'boss' | undefined = undefined;
  private defeatedBosses: BossId[] = [];
  // v3.3 Milestone 5: Depths of Illusive Realm Roguelike State
  private illusiveState: IllusiveRunState | null = null;
  private illusiveOverlay: 'none' | 'map' | 'event' | 'market' | 'camp' | 'reward' = 'none';
  private illusiveActiveEventId: string | null = null;
  private illusiveEventOutcome: string | null = null;
  private illusiveEventAmbushPending = false;
  private illusiveMarketItems: IllusiveMarketItem[] = [];
  private illusiveCampUsed = false;
  private illusiveRewardChoices: string[] = [];
  private illusiveRewardGoldBanner = false;
  private illusiveRewardQueue = 0;
  private illusiveVoteP1: string | null = null;
  private illusiveVoteP2: string | null = null;
  private illusiveVoteP3: string | null = null;
  private illusiveVoteTimer = 0;
  private illusiveReadyP1 = false;
  private illusiveReadyP2 = false;
  private illusiveReadyP3 = false;
  private illusiveClientHud: IllusiveHudState | null = null;
  private illusiveBbqTimer = 8.0;
  private illusiveVampIcd = 0;
  private illusivePrismBuffTimer = 0;
  private illusiveSkewerFeastTimer = 0;
  private illusiveAutoLilyTimer = 1.0;
  private illusiveButterflySwarmTimer = 0.55;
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
    // Mobile DPR hard-capped at 1.5x to keep 60fps smooth & cool; PC up to 2x!
    const useMobileDpr = this.mobilePerf || isTouchMobileDevice();
    this.dpr = useMobileDpr ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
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
    this.syncTouchAndMobilePerf();
    this.rebuildArena();
    this.onResize();
    window.addEventListener('resize', this.onResize);
    this.input.attach(this.canvas);
    this.coopNet.setCallbacks({
      onStatusChange: (status, role, roomCode, errorMsg, stageText, transportMode) => {
        this.coopObservers.onStatus?.(status, role, roomCode, errorMsg, stageText, transportMode);
        this.emitHud();
      },
      onRttUpdate: (rttMs) => {
        this.coopObservers.onRtt?.(rttMs);
      },
      onPacket: (pkt, fromSlot) => this.handleCoopPacket(pkt, fromSlot),
      onGuestLeft: (slot, reason) => {
        this.coopObservers.onGuestLeft?.(slot, reason);
        if (this.coopActive && this.coopRole === 'host') {
          this.handleSingleGuestLeftInMatch(slot, reason);
        }
      },
      onPeerDisconnected: (reason) => {
        if (this.coopActive && this.phase === 'playing') {
          this.phase = 'paused';
          this.audio.pause();
          this.beatAnalyzer.pauseOrStopPlayback();
          this.camera.reset(this.getShakeDomTargets());
          this.emitHud();
        }
        this.coopObservers.onPeerDisconnected?.(reason);
      },
    });
  }

  private rebuildArena(): void {
    const layout = this.director.generateArenaLayout(this.selectedMapId);
    this.obstacles = layout.obstacles;
    this.picnicPads = layout.picnicPads;
    this.fissures = layout.fissures;
    this.spotlights = layout.spotlights;
    this.grappleAnchors = layout.grappleAnchors;
    this.jumpPads = layout.jumpPads;
    this.dataPortals = layout.dataPortals;
    this.lowGravZones = layout.lowGravZones;
  }

  public setSelectedMap(mapId: SelectableMapId): void {
    if (this.selectedMapId === mapId) return;
    this.selectedMapId = mapId;
    if (this.phase === 'menu') {
      this.rebuildArena();
      this.emitHud();
    }
  }

  async init(): Promise<void> {
    const assets = await loadGameAssets();
    if (this.disposed) return;
    this.assets = assets;
    this.renderer = new Renderer(assets);
    // Lazily preload & decode ONLY the currently worn skins (zero-flashback!)
    void this.actionSprites.preloadSkin(this.metaSave.equippedSkins.phoebe);
    void this.actionSprites.preloadSkin(this.metaSave.equippedSkins.phrolova);
    this.onAssetsReady?.(assets);
    this.loop = new GameLoop((dt) => this.fixedUpdate(dt), (alpha) => this.render(alpha));
    this.loop.start();
    this.emitHud();
  }

  dispose(): void {
    this.disposed = true;
    this.coopNet.disconnect(true);
    this.beatAnalyzer.unload();
    this.loop?.stop();
    this.audio.dispose();
    this.input.detach();
    window.removeEventListener('resize', this.onResize);
  }

  public async loadLocalMusicFile(file: File): Promise<{ ok: true; trackName: string; durationSec: number } | { ok: false; error: string }> {
    const res = await this.beatAnalyzer.loadFile(file);
    if (res.ok) {
      this.beatAnalyzer.setVolume(this.settings.bgmVolume, this.settings.muted);
      this.audio.setSettings({ ...this.settings, bgmVolume: 0 });
      if (this.phase === 'playing') {
        this.beatAnalyzer.startPlayback();
      }
      this.pushJudgment(`🎵 本地鼓点节拍战已载入：${res.trackName}！`, '#38bdf8');
      this.emitHud();
    }
    return res;
  }

  public unloadLocalMusic(): void {
    this.beatAnalyzer.unload();
    this.beatPerfectCount = 0;
    this.audio.setSettings(this.settings);
    this.emitHud();
  }

  public getBeatAnalyzerState(): BeatAnalyzerState {
    return this.beatAnalyzer.getState();
  }

  public setCoopObservers(obs: {
    onStatus?: (
      status: CoopConnectionStatus,
      role: CoopRole,
      roomCode: string,
      errorMsg?: string,
      stageText?: string,
      transportMode?: CoopTransportMode
    ) => void;
    onRtt?: (rttMs: number) => void;
    onLobbyPacket?: (pkt: CoopPacket, fromSlot?: 'p1' | 'p2' | 'p3') => void;
    onGuestLeft?: (slot: CoopGuestSlot, reason: string) => void;
    onPeerDisconnected?: (reason: string) => void;
  }): void {
    this.coopObservers = obs;
  }

  private getAllCoopActors(): CoopCombatantState[] {
    const list: CoopCombatantState[] = [];
    if (this.coopP1) list.push(this.coopP1);
    if (this.coopP2) list.push(this.coopP2);
    if (this.coopP3) list.push(this.coopP3);
    return list;
  }

  private getCoopActor(slot: 'p1' | 'p2' | 'p3'): CoopCombatantState | null {
    if (slot === 'p1') return this.coopP1;
    if (slot === 'p2') return this.coopP2;
    return this.coopP3;
  }

  private getLocalCoopActor(): CoopCombatantState | null {
    return this.getCoopActor(this.coopLocalSlot) ?? this.coopP1;
  }

  private handleSingleGuestLeftInMatch(slot: CoopGuestSlot, reason: string): void {
    if (slot === 'p2') this.coopP2 = null;
    if (slot === 'p3') this.coopP3 = null;
    // Unblock any ready/vote/levelup gate cleanly so remaining 2 players never stall!
    if (slot === 'p2') {
      this.coopIntermissionP2Ready = true;
      this.coopLevelUpP2Done = true;
      this.modeCtrl.finaleP2Picked = true;
      this.illusiveReadyP2 = true;
      this.coopTowerVoteP2 = null;
      this.illusiveVoteP2 = null;
    } else {
      this.coopIntermissionP3Ready = true;
      this.coopLevelUpP3Done = true;
      this.modeCtrl.finaleP3Picked = true;
      this.illusiveReadyP3 = true;
      this.coopTowerVoteP3 = null;
      this.illusiveVoteP3 = null;
    }
    this.coopOverloadPressed.delete(slot);
    const msg = `⚠ ${slot.toUpperCase()} 已离开（${reason}），其余队友无缝继续战斗！`;
    this.pushJudgment(msg, '#fbbf24');
    if (this.coopRole === 'host') {
      this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'judgment', x: 0, y: 0, text: msg, color: '#fbbf24' } });
      if (this.coopLevelUpActive && this.isAllCoopLevelUpDone()) this.finishCoopLevelUp();
      if (this.intermissionActive && this.isAllCoopRestReady()) this.skipIntermission();
    }
    this.emitHud();
  }

  public teardownCoopSession(disconnectNet = true): void {
    if (disconnectNet) {
      this.coopNet.disconnect();
    }
    this.coopActive = false;
    this.coopRole = 'none';
    this.coopLocalSlot = 'p1';
    this.coopP1 = null;
    this.coopP2 = null;
    this.coopP3 = null;
    this.coopOverloadWindowSec = 0;
    this.coopOverloadInitiator = null;
    this.coopOverloadPressed.clear();
    this.coopOverloadCount = 0;
    this.coopIntermissionP1Ready = false;
    this.coopIntermissionP2Ready = false;
    this.coopIntermissionP3Ready = false;
    this.coopTowerVoteP1 = null;
    this.coopTowerVoteP2 = null;
    this.coopTowerVoteP3 = null;
    this.coopTowerVoteSec = 0;
    this.coopLevelUpActive = false;
    this.coopLevelUpSec = 0;
    this.coopLevelUpP1Done = false;
    this.coopLevelUpP2Done = false;
    this.coopLevelUpP3Done = false;
    this.coopLevelUpP2Choices = [];
    this.coopLevelUpP3Choices = [];
    this.coopClientIntermissionReady = { p1: false, p2: false };
    this.coopClientTowerVote = null;
    this.coopClientOverloadPrompt = null;
    this.coopClientLevelUp = null;
    this.coopClientDummyDps = null;
    this.coopClientCustomStage = null;
    this.pvpveClientSnap = null;
    this.pvpveWinner = null;
    this.coopSync.reset();
  }

  /** Host smoothly converts an interrupted 2P match back to 1P single-player without losing progress! */
  public convertCoopToSinglePlayer(): void {
    if (this.coopP1) {
      const p1 = this.coopP1;
      this.leader = p1.char;
      this.hp = Math.max(25, Math.round(p1.hp));
      this.maxHp = p1.maxHp;
      if (p1.char === 'phoebe') {
        this.phoebe.x = p1.entity.x;
        this.phoebe.y = p1.entity.y;
        this.phrolova.x = p1.entity.x + 58;
        this.phrolova.y = p1.entity.y + 12;
        this.phoebeStance = p1.stance;
        this.phoebePrayer = p1.prayer;
        this.phoebeFervor = p1.fervor;
      } else {
        this.phrolova.x = p1.entity.x;
        this.phrolova.y = p1.entity.y;
        this.phoebe.x = p1.entity.x - 58;
        this.phoebe.y = p1.entity.y - 12;
        this.phrolovaNotes = [...p1.notes];
        this.phrolovaAftersound = p1.aftersound;
        this.phrolovaTuned = p1.tuned;
      }
    }
    this.teardownCoopSession(true);
    this.phase = 'playing';
    this.loop?.resetClock();
    this.input.clearPending();
    this.audio.resume();
    this.pushJudgment('已无缝转为单人模式继续战斗!', '#4ade80');
    this.emitHud();
  }

  public startCoopMatch(
    role: 'host' | 'client',
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId,
    p1Profile: CoopPlayerProfile,
    p2Profile?: CoopPlayerProfile,
    crisisIds: string[] = [],
    mapId: SelectableMapId = 'classic_auto',
    p3Profile?: CoopPlayerProfile,
    workshopCode?: string
  ): void {
    const decodedWorkshop = workshopCode ? decodeWorkshopCode(workshopCode) : null;
    const wCfg = decodedWorkshop && decodedWorkshop.ok ? decodedWorkshop.config : undefined;
    const resolvedMapId = wCfg ? wCfg.mapId : mapId;
    this.selectedMapId = resolvedMapId;
    const hologramCfg =
      mode === 'hologram_rush'
        ? { crisisIds, metamorphIds: [...(p1Profile.metamorphIds ?? [])] }
        : undefined;
    this.resetGameSession(seed, mode, difficulty, 1, false, { hologram: hologramCfg, workshop: wCfg }, true, resolvedMapId);
    this.coopActive = true;
    this.coopRole = role;
    this.coopLocalSlot = role === 'host' ? 'p1' : this.coopNet.localSlot;
    this.coopSync.reset();
    this.coopOverloadWindowSec = 0;
    this.coopOverloadInitiator = null;
    this.coopOverloadPressed.clear();
    this.coopOverloadCount = 0;
    this.coopIntermissionP1Ready = false;
    this.coopIntermissionP2Ready = false;
    this.coopIntermissionP3Ready = false;
    this.coopTowerVoteP1 = null;
    this.coopTowerVoteP2 = null;
    this.coopTowerVoteP3 = null;
    this.coopTowerVoteSec = 0;
    this.coopLevelUpActive = false;
    this.coopLevelUpSec = 0;
    this.coopLevelUpP1Done = false;
    this.coopLevelUpP2Done = false;
    this.coopLevelUpP3Done = false;
    this.coopLevelUpP2Choices = [];
    this.coopLevelUpP3Choices = [];
    this.coopClientIntermissionReady = { p1: false, p2: false };
    this.coopClientTowerVote = null;
    this.coopClientOverloadPrompt = null;
    this.coopClientLevelUp = null;
    this.coopClientDummyDps = null;
    this.coopClientCustomStage = null;

    // Lazy-preload ALL active players' chosen skins immediately (Zero-Flashback!)
    void this.actionSprites.preloadSkin(p1Profile.skinId);
    if (p2Profile) void this.actionSprites.preloadSkin(p2Profile.skinId);
    if (p3Profile) void this.actionSprites.preloadSkin(p3Profile.skinId);

    const isPvpve = mode === 'pvpve_race';
    const p1X = isPvpve ? 760 : WORLD_W / 2 - 72;
    const p2X = isPvpve ? 2040 : WORLD_W / 2 + 72;
    this.coopP1 = createCoopCombatant({ ...p1Profile, slot: 'p1' }, p1X, WORLD_H / 2, this.maxHp);
    this.coopP2 = p2Profile ? createCoopCombatant({ ...p2Profile, slot: 'p2' }, p2X, WORLD_H / 2 + (isPvpve ? 0 : 12), this.maxHp) : null;
    this.coopP3 = !isPvpve && p3Profile ? createCoopCombatant({ ...p3Profile, slot: 'p3' }, WORLD_W / 2, WORLD_H / 2 + 78, this.maxHp) : null;

    if (mode === 'training') {
      for (const a of this.getAllCoopActors()) a.dualCharge = 50;
    }

    const actors = this.getAllCoopActors();
    const charCounts = new Map<CharacterId, number>();
    for (const a of actors) charCounts.set(a.char, (charCounts.get(a.char) ?? 0) + 1);
    const hasTwins = Array.from(charCounts.values()).some((n) => n >= 2);
    const prevCs = this.metaSave.cumulativeStats;
    this.metaSave = {
      ...this.metaSave,
      cumulativeStats: {
        ...prevCs,
        coopMatches: (prevCs.coopMatches ?? 0) + 1,
        coopTwinHeroes: Boolean(prevCs.coopTwinHeroes) || hasTwins,
        coopIllusiveRuns: (prevCs.coopIllusiveRuns ?? 0) + (mode === 'illusive' ? 1 : 0),
      },
    };
    this.syncLiveAchievements();

    if (role === 'host') {
      if (isPvpve) {
        this.initPvpveRaceSession();
      } else if (mode !== 'training' && mode !== 'tutorial') {
        for (const e of this.enemies) this.scaleCoopEnemyHp(e);
        if (this.boss) this.scaleCoopEnemyHp(this.boss);
      }
    }

    const me = this.getLocalCoopActor() ?? this.coopP1;
    this.leader = me.char;

    if (role === 'client') {
      this.enemies = [];
      this.boss = null;
      this.projectilePool.releaseAll();
    }

    this.camX = me.entity.x - this.viewW / 2;
    this.camY = me.entity.y - this.viewH / 2;
    if (mode === 'illusive' && role === 'host') {
      this.illusiveVoteTimer = 12.0;
      this.broadcastIllusiveState();
    }
    const pCount = actors.length;
    this.banter.triggerPair(
      1,
      2,
      {
        phoebe: isPvpve ? `🔥 2P 竞速捣乱赛开战！先清 5 波或击倒对手获胜！` : `${pCount}P 联机共斗开启！房间 ${this.coopNet.roomCode}！`,
        phrolova: isPvpve ? '按 [Z] 空投120红名 · [X] 烤串烟雾弹 · [C] 场地词条反转！' : '独立镜头已锁定，出屏有边缘方位箭头与迷你血条指引。',
      },
      4.5,
      1.0
    );
    this.emitHud();
  }

  getLoadedAssets(): LoadedAssets | null { return this.assets; }
  getInput(): InputManager { return this.input; }
  private getShakeDomTargets(): Array<HTMLElement | null> { return [this.canvas, this.canvas.parentElement]; }
  public resetCamera(): void {
    this.deathShakeTimer = 0;
    this.camera.reset(this.getShakeDomTargets());
  }
  updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    saveSettings(this.settings);
    this.beatAnalyzer.setVolume(this.settings.bgmVolume, this.settings.muted);
    this.audio.setSettings(this.beatAnalyzer.isLoaded() ? { ...this.settings, bgmVolume: 0 } : this.settings);
    this.syncTouchAndMobilePerf();
    this.emitHud();
  }

  public syncTouchAndMobilePerf(): void {
    const nextTouch = resolveTouchMode(this.settings.controlMode ?? 'auto');
    const nextMobilePerf = isTouchMobileDevice() || nextTouch;
    const changed = nextTouch !== this.touchMode || nextMobilePerf !== this.mobilePerf;
    this.touchMode = nextTouch;
    this.mobilePerf = nextMobilePerf;
    this.particles.setMobilePerf(nextMobilePerf);
    this.vfx.setMobilePerf(nextMobilePerf);
    if (changed) this.onResize();
  }

  /**
   * Smart Soft Lock-On for touch mode via O(N) SpatialHashGrid neighborhood query:
   * Priority: Staggered Boss > Normal Boss > Red-120 / Elite > Nearest mob visible on screen.
   */
  private resolveSmartSoftLock(hero: CharacterEntity): EchoEnemyEntity | null {
    if (!this.touchMode) return null;
    const pad = 90;
    const minX = this.camX - pad;
    const maxX = this.camX + this.viewW + pad;
    const minY = this.camY - pad;
    const maxY = this.camY + this.viewH + pad;
    let best: EchoEnemyEntity | null = null;
    let bestScore = -1e9;
    const candidates = this.enemyHash.queryCircle(hero.x, hero.y, 760, this.softLockBuf);
    const evalCandidate = (e: EchoEnemyEntity) => {
      if (e.hp <= 0 || e.mimicDisguised) return;
      const d = Math.hypot(e.x - hero.x, e.y - hero.y);
      if (d > 760) return;
      const onScreen = e.x >= minX && e.x <= maxX && e.y >= minY && e.y <= maxY;
      if (!onScreen && d > 520) return;
      const tier =
        e.isBoss && e.staggerTimer > 0 ? 4000 :
        e.isBoss ? 3000 :
        e.isRed120 || e.isElite ? 2000 : 1000;
      const score = tier - d;
      if (score > bestScore) { bestScore = score; best = e; }
    };
    for (let i = 0; i < candidates.length; i++) evalCandidate(candidates[i]);
    if (this.boss) evalCandidate(this.boss);
    return best;
  }

  private spawnProjectile(cfg: Omit<ProjectileEntity, 'id' | 'hitIds' | 'prevX' | 'prevY'>): ProjectileEntity {
    const p = this.projectilePool.acquire();
    p.id = this.nextEntityId++;
    p.owner = cfg.owner;
    p.kind = cfg.kind;
    p.element = cfg.element;
    p.x = cfg.x;
    p.y = cfg.y;
    p.prevX = cfg.x;
    p.prevY = cfg.y;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.radius = cfg.radius;
    p.damage = cfg.damage;
    p.vibDamage = cfg.vibDamage;
    p.critChance = cfg.critChance;
    p.pierce = cfg.pierce;
    p.bouncesLeft = cfg.bouncesLeft;
    p.life = cfg.life;
    p.maxLife = cfg.maxLife;
    p.rot = cfg.rot;
    p.rotSpeed = cfg.rotSpeed;
    p.color = cfg.color;
    p.homing = cfg.homing;
    p.slowSec = cfg.slowSec;
    p.frazzleAdd = cfg.frazzleAdd;
    p.ringRefracted = cfg.ringRefracted;
    p.dodgeRewarded = cfg.dodgeRewarded;
    p.parryable = cfg.parryable;
    p.coopActor = cfg.coopActor;
    return p;
  }

  private capturePrevPositions(): void {
    this.phoebe.prevX = this.phoebe.x;
    this.phoebe.prevY = this.phoebe.y;
    this.phrolova.prevX = this.phrolova.x;
    this.phrolova.prevY = this.phrolova.y;
    this.zani.prevX = this.zani.x;
    this.zani.prevY = this.zani.y;
    this.shorekeeper.prevX = this.shorekeeper.x;
    this.shorekeeper.prevY = this.shorekeeper.y;
    if (this.coopP1) {
      this.coopP1.entity.prevX = this.coopP1.entity.x;
      this.coopP1.entity.prevY = this.coopP1.entity.y;
    }
    if (this.coopP2) {
      this.coopP2.entity.prevX = this.coopP2.entity.x;
      this.coopP2.entity.prevY = this.coopP2.entity.y;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      e.prevX = e.x;
      e.prevY = e.y;
    }
    if (this.boss) {
      this.boss.prevX = this.boss.x;
      this.boss.prevY = this.boss.y;
    }
    const pArr = this.projectilePool.active;
    for (let i = 0; i < pArr.length; i++) {
      const p = pArr[i];
      p.prevX = p.x;
      p.prevY = p.y;
    }
  }

  private buildPerfTelemetry(): PerfTelemetry {
    const sample = this.loop?.getPerfSample() ?? { fps: 60, logicMs: 0, renderMs: 0, stepsLastFrame: 1, alpha: 0 };
    const poolStats = aggregatePoolStats([
      this.projectilePool.getSnapshot(),
      this.quickSwapPool.getSnapshot(),
      ...this.particles.getPoolSnapshots(),
      ...this.vfx.getPoolSnapshots(),
    ]);
    const enemyCount = this.coopActive && this.coopRole === 'client'
      ? this.coopSync.clientEnemies.size
      : this.enemies.length + (this.boss ? 1 : 0);
    const projCount = this.coopActive && this.coopRole === 'client'
      ? this.coopSync.clientProjs.size
      : this.projectilePool.active.length;
    return {
      fps: sample.fps,
      logicMs: sample.logicMs,
      renderMs: sample.renderMs,
      spatialMs: Math.round(this.enemyHash.lastFrameSpatialMs * 100) / 100,
      activeEntities: enemyCount + projCount + this.pickups.length + this.particles.particles.length,
      poolReusePct: poolStats.reuseRatePct,
      visibleChunks: this.renderer?.getLastVisibleChunks() ?? 0,
    };
  }

  setMetaSave(next: MetaSave): void {
    this.metaSave = next;
    saveMetaSave(next);
    if (this.phase === 'menu' && next.squadRoster.length === 3) {
      this.squadRoster = [...next.squadRoster];
      this.leader = this.squadRoster[0];
    }
    // Lazily preload newly equipped skins ONLY for active squad + changed chars so swapping never flashes!
    for (const cid of this.squadRoster) {
      void this.actionSprites.preloadSkin(next.equippedSkins[cid]);
    }
    this.emitHud();
  }

  private makeHero(id: CharacterId, x: number, y: number): CharacterEntity {
    const def = getCharacterDef(id);
    return {
      id,
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      radius: def?.baseRadius ?? 22,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0,
      hitFlash: 0,
      afterimages: [],
      airHeight: 0,
      airVelZ: 0,
      plunging: false,
      hitStunTimer: 0,
      cancelBoostTimer: 0,
      portalCd: 0,
      footprintDist: 0,
      footprintStep: 0,
    };
  }

  private getHeroEntity(id: CharacterId): CharacterEntity {
    if (id === 'phoebe') return this.phoebe;
    if (id === 'phrolova') return this.phrolova;
    if (id === 'zani') return this.zani;
    return this.shorekeeper;
  }

  private getPartnerChar(): CharacterId {
    const idx = this.squadRoster.indexOf(this.leader);
    const nextIdx = idx >= 0 ? (idx + 1) % this.squadRoster.length : 1;
    return this.squadRoster[nextIdx] ?? (this.leader === 'phoebe' ? 'phrolova' : 'phoebe');
  }

  private getActiveLeader(): CharacterEntity { return this.getHeroEntity(this.leader); }
  private getPartner(): CharacterEntity { return this.getHeroEntity(this.getPartnerChar()); }
  private getMetaphorLv(id: UpgradeMetaphorId): number { return this.metaphors.get(id) ?? 0; }

  startRun(
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId = 'inferno',
    initialStage: BiomeStage = 1,
    forceAllMetamorph = false,
    debugFlags?: {
      richTune?: boolean;
      startInRest?: boolean;
      hologram?: HologramConfig;
      workshop?: WorkshopStageConfig;
      mapId?: SelectableMapId;
      resumeIllusive?: IllusiveRunState | null;
    }
  ): void {
    this.resetGameSession(seed, mode, difficulty, initialStage, forceAllMetamorph, debugFlags, false, debugFlags?.workshop?.mapId ?? debugFlags?.mapId ?? this.selectedMapId);
  }

  private resetIllusiveFields(): void {
    this.illusiveState = null;
    this.illusiveOverlay = 'none';
    this.illusiveActiveEventId = null;
    this.illusiveEventOutcome = null;
    this.illusiveEventAmbushPending = false;
    this.illusiveMarketItems = [];
    this.illusiveCampUsed = false;
    this.illusiveRewardChoices = [];
    this.illusiveRewardGoldBanner = false;
    this.illusiveRewardQueue = 0;
    this.illusiveVoteP1 = null;
    this.illusiveVoteP2 = null;
    this.illusiveVoteTimer = 0;
    this.illusiveReadyP1 = false;
    this.illusiveReadyP2 = false;
    this.illusiveClientHud = null;
    this.illusiveBbqTimer = 8.0;
    this.illusiveVampIcd = 0;
    this.illusivePrismBuffTimer = 0;
    this.illusiveSkewerFeastTimer = 0;
    this.illusiveAutoLilyTimer = 1.0;
    this.illusiveButterflySwarmTimer = 0.55;
  }

  private getIllusiveBonuses(): IllusiveBonusSummary {
    return computeIllusiveBonuses(this.illusiveState?.relics ?? []);
  }

  private persistSoloIllusiveIfActive(): void {
    if (this.mode !== 'illusive' || this.coopActive || !this.illusiveState) return;
    this.illusiveState.hp = Math.max(1, Math.round(this.hp));
    this.illusiveState.maxHp = Math.round(this.maxHp);
    this.illusiveState.timeSec = Math.round(this.timeSec);
    this.illusiveState.kills = this.kills;
    this.illusiveState.parryCount = this.parryCount;
    this.illusiveState.perfectDodges = this.perfectDodges;
    this.illusiveState.staggerCount = this.staggerCount;
    this.illusiveState.defeatedBosses = [...this.defeatedBosses];
    saveIllusiveSuspendedRun(this.illusiveState);
  }

  public suspendIllusiveToMenu(): void {
    this.persistSoloIllusiveIfActive();
    this.returnToMenu();
  }

  private buildIllusiveHudState(): IllusiveHudState | null {
    if (this.mode !== 'illusive') return null;
    if (this.coopActive && this.coopRole === 'client') {
      return this.illusiveClientHud;
    }
    const st = this.illusiveState;
    if (!st) return null;
    return {
      overlay: this.illusiveOverlay,
      seed: st.seed,
      floor: st.floorCleared,
      coins: st.coins,
      nodes: st.nodes,
      currentNodeId: st.currentNodeId,
      visitedNodeIds: [...st.visitedNodeIds],
      reachableNodeIds: getReachableNodeIds(st),
      relics: st.relics.map((r) => ({ ...r })),
      bonusAtkPct: st.bonusAtkPct,
      bonusCritRate: st.bonusCritRate,
      activeEventId: this.illusiveActiveEventId,
      eventOutcome: this.illusiveEventOutcome,
      eventAmbushPending: this.illusiveEventAmbushPending,
      marketItems: this.illusiveMarketItems.map((m) => ({ ...m })),
      campUsed: this.illusiveCampUsed,
      rewardChoices: [...this.illusiveRewardChoices],
      rewardGoldBanner: this.illusiveRewardGoldBanner,
      voteP1: this.illusiveVoteP1,
      voteP2: this.illusiveVoteP2,
      voteP3: this.illusiveVoteP3,
      voteTimerSec: Math.max(0, this.illusiveVoteTimer),
      readyP1: this.illusiveReadyP1,
      readyP2: this.illusiveReadyP2,
      readyP3: this.illusiveReadyP3,
      p1Char: this.coopP1?.char,
      p2Char: this.coopP2?.char,
      p3Char: this.coopP3?.char,
    };
  }

  private broadcastIllusiveState(): void {
    const hudSt = this.buildIllusiveHudState();
    if (this.coopActive && this.coopRole === 'host' && hudSt) {
      this.coopNet.send({ t: 'ILLUSIVE_STATE', state: hudSt });
    }
    this.emitHud();
  }

  private grantIllusiveRelic(id: string): string {
    if (!this.illusiveState) return id;
    const def = ILLUSIVE_RELIC_MAP[id];
    if (!def) return id;
    const existing = this.illusiveState.relics.find((r) => r.id === id);
    if (existing) {
      existing.level = Math.min(def.maxLevel, existing.level + 1);
    } else {
      this.illusiveState.relics.push({ id, level: 1 });
    }
    this.syncMaxHpFromEchoes();
    const goldCount = this.illusiveState.relics.filter((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity === 'gold').length;
    if (goldCount > (this.metaSave.cumulativeStats.maxIllusiveGoldRelics ?? 0)) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: {
          ...this.metaSave.cumulativeStats,
          maxIllusiveGoldRelics: goldCount,
        },
      };
      this.syncLiveAchievements();
    }
    return def.name;
  }

  private rollIllusiveRelicChoices(preferGold: boolean): string[] {
    const owned = this.illusiveState?.relics ?? [];
    const pool = POSITIVE_ILLUSIVE_RELICS.filter((r) => {
      const cur = owned.find((o) => o.id === r.id);
      return !cur || cur.level < r.maxLevel;
    });
    const golds = pool.filter((r) => r.rarity === 'gold');
    const source = preferGold && golds.length >= 3 ? golds : pool.length >= 3 ? pool : POSITIVE_ILLUSIVE_RELICS;
    const copy = [...source];
    const picked: string[] = [];
    const activeChars = new Set(this.coopActive ? [this.coopP1?.char, this.coopP2?.char] : this.squadRoster);
    copy.sort((a, b) => {
      const wa = (a.owner && activeChars.has(a.owner) ? 1.8 : 1.0) * (preferGold && a.rarity === 'gold' ? 2.2 : 1.0) * (0.4 + this.rng.next());
      const wb = (b.owner && activeChars.has(b.owner) ? 1.8 : 1.0) * (preferGold && b.rarity === 'gold' ? 2.2 : 1.0) * (0.4 + this.rng.next());
      return wb - wa;
    });
    for (const item of copy) {
      if (picked.length >= 3) break;
      picked.push(item.id);
    }
    return picked;
  }

  private openIllusiveMapOverlay(): void {
    this.illusiveOverlay = 'map';
    this.illusiveActiveEventId = null;
    this.illusiveEventOutcome = null;
    this.illusiveEventAmbushPending = false;
    this.illusiveVoteP1 = null;
    this.illusiveVoteP2 = null;
    this.illusiveVoteTimer = this.coopActive ? 12.0 : 0;
    this.illusiveReadyP1 = false;
    this.illusiveReadyP2 = false;
    this.camera.reset(this.getShakeDomTargets());
    this.persistSoloIllusiveIfActive();
    this.broadcastIllusiveState();
  }

  private enterIllusiveNode(nodeId: string): void {
    const st = this.illusiveState;
    if (!st) return;
    const node = st.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    st.currentNodeId = node.id;
    if (!st.visitedNodeIds.includes(node.id)) st.visitedNodeIds.push(node.id);
    st.floorCleared = Math.max(st.floorCleared, node.floor);
    this.illusiveVoteP1 = null;
    this.illusiveVoteP2 = null;
    this.illusiveVoteTimer = 0;
    this.illusiveReadyP1 = false;
    this.illusiveReadyP2 = false;

    if (node.kind === 'event') {
      const unused = ILLUSIVE_EVENTS.filter((e) => !st.usedEventIds.includes(e.id));
      const picked = unused.length > 0 ? this.rng.pick(unused) : this.rng.pick(ILLUSIVE_EVENTS);
      st.usedEventIds.push(picked.id);
      const prevEvents = this.metaSave.cumulativeStats.seenIllusiveEventIds ?? [];
      if (!prevEvents.includes(picked.id)) {
        this.metaSave = {
          ...this.metaSave,
          cumulativeStats: {
            ...this.metaSave.cumulativeStats,
            seenIllusiveEventIds: [...prevEvents, picked.id],
          },
        };
        this.syncLiveAchievements();
      }
      this.illusiveActiveEventId = picked.id;
      this.illusiveEventOutcome = null;
      this.illusiveEventAmbushPending = false;
      this.illusiveOverlay = 'event';
      this.illusiveVoteTimer = this.coopActive ? 12.0 : 0;
      this.persistSoloIllusiveIfActive();
      this.broadcastIllusiveState();
      return;
    }

    if (node.kind === 'market') {
      const goldChoices = this.rollIllusiveRelicChoices(true);
      const items: IllusiveMarketItem[] = [];
      for (let i = 0; i < Math.min(2, goldChoices.length); i++) {
        const def = ILLUSIVE_RELIC_MAP[goldChoices[i]];
        items.push({
          id: `mkt_r_${i}`,
          kind: 'relic',
          relicId: def.id,
          title: `${def.name} (${def.rarity === 'gold' ? '金' : '紫'})`,
          desc: def.desc,
          icon: def.icon,
          price: def.rarity === 'gold' ? 90 : 60,
          bought: false,
        });
      }
      items.push(
        { id: 'mkt_reforge', kind: 'reforge', title: '声骸词条高阶重铸', desc: '主声骸立即重铸为双暴极品副词条并永久 +6% 暴击！', icon: '🔧', price: 55, bought: false },
        { id: 'mkt_cleanse', kind: 'cleanse', title: '黑市厄运净化', desc: '移除 1 枚负面诅咒（若无诅咒则回复全队 30% HP）', icon: '✨', price: 50, bought: false },
        { id: 'mkt_skewer', kind: 'skewer_buff', title: '黑市秘制黄金烤串', desc: '本局攻击力永久 +18%、暴击率 +8% 并回血 35%！', icon: '🍢', price: 65, bought: false }
      );
      this.illusiveMarketItems = items;
      this.illusiveOverlay = 'market';
      this.persistSoloIllusiveIfActive();
      this.broadcastIllusiveState();
      return;
    }

    if (node.kind === 'camp') {
      this.illusiveCampUsed = false;
      this.illusiveOverlay = 'camp';
      this.persistSoloIllusiveIfActive();
      this.broadcastIllusiveState();
      return;
    }

    this.launchIllusiveCombatRoom(node);
  }

  private launchIllusiveCombatRoom(node: IllusiveMapNode, ambushOverride = false): void {
    this.illusiveOverlay = 'none';
    this.illusiveActiveEventId = null;
    this.illusiveEventOutcome = null;
    this.illusiveEventAmbushPending = false;
    this.selectedMapId = node.mapId;
    this.biomeStage = node.floor >= 10 ? 3 : node.floor >= 5 ? 2 : 1;
    this.rebuildArena();
    this.enemies = [];
    this.boss = null;
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.lasers = [];
    this.arenaRingActive = false;

    const bonuses = this.getIllusiveBonuses();
    if (bonuses.skewerFeastLv > 0) {
      this.illusiveSkewerFeastTimer = 15.0;
      if (this.coopActive) {
        for (const a of this.getLivingCoopActors()) a.hp = Math.min(a.maxHp, Math.round(a.hp + a.maxHp * 0.18));
      } else {
        this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.18));
      }
    }
    if (bonuses.astralOverloadLv > 0) {
      this.dualUltCharge = Math.max(this.dualUltCharge, 40);
      if (this.coopP1) this.coopP1.dualCharge = Math.max(this.coopP1.dualCharge, 40);
      if (this.coopP2) this.coopP2.dualCharge = Math.max(this.coopP2.dualCharge, 40);
    }

    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const active = this.coopActive && this.coopP1 ? this.coopP1.entity : this.getActiveLeader();
    active.x = cx;
    active.y = cy + 120;
    active.prevX = active.x;
    active.prevY = active.y;
    if (this.coopActive && this.coopP2) {
      this.coopP2.entity.x = cx + 64;
      this.coopP2.entity.y = cy + 120;
      this.coopP2.entity.prevX = this.coopP2.entity.x;
      this.coopP2.entity.prevY = this.coopP2.entity.y;
    }

    const scaleTime = node.floor * 28;
    const isRedRoom = ambushOverride || node.kind === 'elite_red120';
    if (node.kind === 'mid_boss' || node.kind === 'final_boss') {
      const bid: BossId = node.bossId ?? (node.kind === 'final_boss' ? 'jue' : 'lorelei');
      const actId = mapBossEchoToActionId(bid);
      if (actId) void this.actionSprites.preloadBoss(actId);
      const b = this.director.createEchoEnemy(bid, cx, cy - 200, scaleTime, 'inferno', this.rng, { isBoss: true });
      if (node.kind === 'final_boss') { b.maxHp = Math.round(b.maxHp * 1.25); b.hp = b.maxHp; }
      if (this.coopActive) this.scaleCoopEnemyHp(b);
      this.boss = b;
      this.bossBanner = {
        bossId: bid,
        name: `奇境第 ${node.floor} 层 · ${BOSS_ECHO_META[bid].name}`,
        subtitle: node.kind === 'final_boss' ? '15层终局关底周本 Boss！' : '8层中继强敌守关！',
        ttl: 3.6,
        maxTtl: 3.6,
      };
    } else if (isRedRoom) {
      const redId: EchoId = this.rng.chance(0.5) ? 'diurnus_knight' : 'cuddle_wuddle';
      const red = this.director.createEchoEnemy(redId, cx, cy - 170, scaleTime * 0.7, 'inferno', this.rng, { isRed120: true });
      red.maxHp = Math.round(red.maxHp * 0.58);
      red.hp = red.maxHp;
      if (this.coopActive) this.scaleCoopEnemyHp(red);
      this.enemies.push(red);
      for (let i = 0; i < 2; i++) {
        const mob = this.director.createEchoEnemy(i === 0 ? 'gulpuff' : 'prism', cx + (i === 0 ? -180 : 180), cy - 110, scaleTime, 'inferno', this.rng);
        if (this.coopActive) this.scaleCoopEnemyHp(mob);
        this.enemies.push(mob);
      }
      this.pushJudgment(ambushOverride ? '☠ 奇遇伏击！击败 120 级红名夺双倍金遗物！' : `☠ 第 ${node.floor} 层 · 120级红名高危房！`, '#ff1744');
    } else {
      const count = 4 + Math.min(5, Math.floor(node.floor * 0.45));
      const pool: EchoId[] = ['gulpuff', 'hoartoise', 'prism', 'chest_mimic', 'diurnus_knight', 'cuddle_wuddle'];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const r = 210 + (i % 2) * 110;
        const mob = this.director.createEchoEnemy(pool[(node.floor + i) % pool.length], cx + Math.cos(ang) * r, cy - 60 + Math.sin(ang) * r, scaleTime, 'inferno', this.rng);
        if (this.coopActive) this.scaleCoopEnemyHp(mob);
        this.enemies.push(mob);
      }
      this.pushJudgment(`⚔ 第 ${node.floor}/15 层 · 声骸战斗房开战！`, '#38bdf8');
    }

    this.loop?.resetClock();
    this.input.clearPending();
    this.broadcastIllusiveState();
  }

  private onIllusiveCombatRoomCleared(): void {
    const st = this.illusiveState;
    if (!st) return;
    const node = st.nodes.find((n) => n.id === st.currentNodeId);
    const bonuses = this.getIllusiveBonuses();
    const isFinal = node?.kind === 'final_boss' || st.floorCleared >= 15;
    if (isFinal) {
      clearIllusiveSuspendedRun();
      this.finishRun(true);
      return;
    }
    const baseCoins = node?.kind === 'mid_boss' ? 140 : node?.kind === 'elite_red120' || this.illusiveRewardQueue > 1 ? 105 : 65;
    st.coins += Math.round(baseCoins * bonuses.coinMult);
    const preferGold = node?.kind === 'mid_boss' || node?.kind === 'elite_red120' || this.illusiveRewardQueue > 1;
    this.illusiveRewardGoldBanner = preferGold;
    this.illusiveRewardChoices = this.rollIllusiveRelicChoices(preferGold);
    this.illusiveOverlay = 'reward';
    this.illusiveReadyP1 = false;
    this.illusiveReadyP2 = false;
    this.audio.playLevelUp();
    this.persistSoloIllusiveIfActive();
    this.broadcastIllusiveState();
  }

  public selectIllusiveMapNode(nodeId: string): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      if (this.illusiveClientHud?.overlay !== 'map') return;
      this.coopNet.send({ t: 'ILLUSIVE_VOTE', kind: 'node', targetId: nodeId });
      this.illusiveClientHud = { ...this.illusiveClientHud, voteP2: nodeId };
      this.emitHud();
      return;
    }
    if (this.illusiveOverlay !== 'map') return;
    const st = this.illusiveState;
    if (!st || !getReachableNodeIds(st).includes(nodeId)) return;
    if (this.coopActive) {
      this.illusiveVoteP1 = nodeId;
      if (this.illusiveVoteP1 === this.illusiveVoteP2) {
        this.enterIllusiveNode(nodeId);
      } else {
        this.broadcastIllusiveState();
      }
      return;
    }
    this.enterIllusiveNode(nodeId);
  }

  private resolveIllusiveEventChoice(choice: IllusiveEventChoice): void {
    const st = this.illusiveState;
    if (!st) return;
    const eff = choice.effect;
    const notes: string[] = [choice.outcomeText];

    if (eff.hpPct) {
      if (this.coopActive) {
        for (const a of this.getLivingCoopActors()) {
          a.hp = Math.max(1, Math.min(a.maxHp, Math.round(a.hp + a.maxHp * eff.hpPct)));
        }
      } else {
        this.hp = Math.max(1, Math.min(this.maxHp, Math.round(this.hp + this.maxHp * eff.hpPct)));
      }
    }
    if (eff.coins) st.coins = Math.max(0, st.coins + eff.coins);
    if (eff.bonusAtkPct) st.bonusAtkPct += eff.bonusAtkPct;
    if (eff.bonusCritRate) st.bonusCritRate += eff.bonusCritRate;
    if (eff.grantSpecificRelic) {
      const n = this.grantIllusiveRelic(eff.grantSpecificRelic);
      notes.push(`获得遗物：【${n}】`);
    }
    if (eff.grantGoldRelic) {
      const picked = this.rng.pick(GOLD_ILLUSIVE_RELICS);
      notes.push(`获得金色遗物：【${this.grantIllusiveRelic(picked.id)}】`);
    }
    if (eff.grantRandomRelic) {
      const picked = this.rng.pick(POSITIVE_ILLUSIVE_RELICS);
      notes.push(`获得遗物：【${this.grantIllusiveRelic(picked.id)}】`);
    }
    if (eff.upgradeRandomRelic) {
      const upgradable = st.relics.filter((r) => {
        const d = ILLUSIVE_RELIC_MAP[r.id];
        return d && d.rarity !== 'curse' && r.level < d.maxLevel;
      });
      if (upgradable.length > 0) {
        const target = this.rng.pick(upgradable);
        target.level++;
        notes.push(`遗物强化：【${ILLUSIVE_RELIC_MAP[target.id].name}】Lv.${target.level}`);
      } else {
        const picked = this.rng.pick(GOLD_ILLUSIVE_RELICS);
        notes.push(`获得金色遗物：【${this.grantIllusiveRelic(picked.id)}】`);
      }
    }
    if (eff.grantCurse) {
      const pool = CURSE_ILLUSIVE_RELICS.filter((c) => !st.relics.some((o) => o.id === c.id));
      const c = pool.length > 0 ? this.rng.pick(pool) : this.rng.pick(CURSE_ILLUSIVE_RELICS);
      this.grantIllusiveRelic(c.id);
      notes.push(`附带诅咒：【${c.name}】`);
    }
    if (eff.removeCurse) {
      const idx = st.relics.findIndex((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity === 'curse');
      if (idx >= 0) {
        const removed = st.relics.splice(idx, 1)[0];
        notes.push(`已净化诅咒：【${ILLUSIVE_RELIC_MAP[removed.id]?.name ?? removed.id}】`);
        this.syncMaxHpFromEchoes();
      }
    }
    if (eff.ambushRed120) {
      this.illusiveEventAmbushPending = true;
      this.illusiveRewardQueue = 2;
    }
    this.illusiveEventOutcome = notes.join(' · ');
    this.illusiveVoteP1 = null;
    this.illusiveVoteP2 = null;
    this.illusiveVoteTimer = 0;
    this.audio.playEchoAbsorb(Boolean(eff.grantGoldRelic));
    this.persistSoloIllusiveIfActive();
    this.broadcastIllusiveState();
  }

  public chooseIllusiveEventOption(choiceId: string): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      if (this.illusiveClientHud?.overlay !== 'event' || this.illusiveClientHud.eventOutcome) return;
      this.coopNet.send({ t: 'ILLUSIVE_VOTE', kind: 'event', targetId: choiceId });
      this.illusiveClientHud = { ...this.illusiveClientHud, voteP2: choiceId };
      this.emitHud();
      return;
    }
    if (this.illusiveOverlay !== 'event' || this.illusiveEventOutcome) return;
    const ev = this.illusiveActiveEventId ? ILLUSIVE_EVENT_MAP[this.illusiveActiveEventId] : null;
    const choice = ev?.choices.find((c) => c.id === choiceId);
    if (!choice) return;
    if (this.coopActive) {
      this.illusiveVoteP1 = choiceId;
      if (this.illusiveVoteP1 === this.illusiveVoteP2) {
        this.resolveIllusiveEventChoice(choice);
      } else {
        this.broadcastIllusiveState();
      }
      return;
    }
    this.resolveIllusiveEventChoice(choice);
  }

  public continueAfterIllusiveEvent(): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      this.coopNet.send({ t: 'ILLUSIVE_ACTION', action: 'event_continue' });
      return;
    }
    if (this.illusiveOverlay !== 'event') return;
    const st = this.illusiveState;
    if (!st) return;
    if (this.illusiveEventAmbushPending) {
      const node = st.nodes.find((n) => n.id === st.currentNodeId);
      if (node) {
        this.launchIllusiveCombatRoom(node, true);
        return;
      }
    }
    this.openIllusiveMapOverlay();
  }

  public buyIllusiveMarketItem(itemId: string): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      this.coopNet.send({ t: 'ILLUSIVE_ACTION', action: 'buy', targetId: itemId });
      return;
    }
    if (this.illusiveOverlay !== 'market') return;
    const st = this.illusiveState;
    const item = this.illusiveMarketItems.find((m) => m.id === itemId);
    if (!st || !item || item.bought || st.coins < item.price) return;
    st.coins -= item.price;
    item.bought = true;
    if (item.kind === 'relic' && item.relicId) {
      this.grantIllusiveRelic(item.relicId);
    } else if (item.kind === 'reforge') {
      const target = this.equippedEchoes[0];
      if (target) {
        target.subStats = [
          { kind: 'critRate', val: 11, isPercent: true },
          { kind: 'critDmg', val: 22, isPercent: true },
          { kind: 'atkPct', val: 13, isPercent: true },
        ];
        target.isDoubleCrit = true;
        target.isBadRoll = false;
      }
      st.bonusCritRate += 0.06;
    } else if (item.kind === 'cleanse') {
      const idx = st.relics.findIndex((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity === 'curse');
      if (idx >= 0) {
        st.relics.splice(idx, 1);
        this.syncMaxHpFromEchoes();
      } else {
        this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.3));
      }
    } else if (item.kind === 'skewer_buff') {
      st.bonusAtkPct += 0.18;
      st.bonusCritRate += 0.08;
      this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.35));
      if (this.coopP1) this.coopP1.hp = Math.min(this.coopP1.maxHp, Math.round(this.coopP1.hp + this.coopP1.maxHp * 0.35));
      if (this.coopP2) this.coopP2.hp = Math.min(this.coopP2.maxHp, Math.round(this.coopP2.hp + this.coopP2.maxHp * 0.35));
    }
    this.audio.playEchoAbsorb(true);
    this.persistSoloIllusiveIfActive();
    this.broadcastIllusiveState();
  }

  public chooseIllusiveCampAction(kind: 'heal' | 'upgrade', relicId?: string): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      this.coopNet.send({ t: 'ILLUSIVE_ACTION', action: kind === 'heal' ? 'camp_heal' : 'camp_upgrade', targetId: relicId });
      return;
    }
    if (this.illusiveOverlay !== 'camp') return;
    const st = this.illusiveState;
    if (!st || this.illusiveCampUsed) return;
    this.illusiveCampUsed = true;
    if (kind === 'heal') {
      this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.6));
      if (this.coopP1) this.coopP1.hp = Math.min(this.coopP1.maxHp, Math.round(this.coopP1.hp + this.coopP1.maxHp * 0.6));
      if (this.coopP2) this.coopP2.hp = Math.min(this.coopP2.maxHp, Math.round(this.coopP2.hp + this.coopP2.maxHp * 0.6));
    } else {
      const target = st.relics.find((r) => r.id === relicId) ?? st.relics.find((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity !== 'curse');
      if (target) {
        const def = ILLUSIVE_RELIC_MAP[target.id];
        if (def) target.level = def.maxLevel;
      } else {
        st.bonusAtkPct += 0.25;
      }
      this.syncMaxHpFromEchoes();
    }
    this.audio.playEchoAbsorb(true);
    this.persistSoloIllusiveIfActive();
    if (!this.coopActive) {
      this.openIllusiveMapOverlay();
    } else {
      this.broadcastIllusiveState();
    }
  }

  public finishIllusiveShopOrCamp(): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive) {
      if (this.coopRole === 'client') {
        this.coopNet.send({ t: 'ILLUSIVE_ACTION', action: 'ready' });
        if (this.illusiveClientHud) {
          this.illusiveClientHud = { ...this.illusiveClientHud, readyP2: true };
          this.emitHud();
        }
        return;
      }
      if (this.illusiveOverlay !== 'market' && this.illusiveOverlay !== 'camp') return;
      this.illusiveReadyP1 = true;
      if (this.illusiveReadyP1 && this.illusiveReadyP2) {
        this.openIllusiveMapOverlay();
      } else {
        this.broadcastIllusiveState();
      }
      return;
    }
    if (this.illusiveOverlay !== 'market' && this.illusiveOverlay !== 'camp') return;
    this.openIllusiveMapOverlay();
  }

  public pickIllusiveRewardRelic(relicId: string): void {
    if (this.mode !== 'illusive') return;
    if (this.coopActive && this.coopRole === 'client') {
      this.coopNet.send({ t: 'ILLUSIVE_ACTION', action: 'reward_pick', targetId: relicId });
      return;
    }
    if (this.illusiveOverlay !== 'reward' || !this.illusiveState) return;
    this.grantIllusiveRelic(relicId);
    this.audio.playEchoAbsorb(true);
    if (this.illusiveRewardQueue > 1) {
      this.illusiveRewardQueue--;
      this.illusiveRewardChoices = this.rollIllusiveRelicChoices(true);
      this.persistSoloIllusiveIfActive();
      this.broadcastIllusiveState();
      return;
    }
    this.illusiveRewardQueue = 0;
    this.openIllusiveMapOverlay();
  }

  /**
   * Centralized lifecycle reset for ALL modes — strictly wipes enemies, projectiles,
   * zones, particles, VFX, camera, crisis modifiers, training cheats, timers & dummy DPS.
   */
  public resetGameSession(
    seed: string,
    mode: GameMode,
    difficulty: DifficultyId = 'inferno',
    initialStage: BiomeStage = 1,
    forceAllMetamorph = false,
    debugFlags?: {
      richTune?: boolean;
      startInRest?: boolean;
      hologram?: HologramConfig;
      workshop?: WorkshopStageConfig;
      resumeIllusive?: IllusiveRunState | null;
    },
    keepCoop = false,
    mapId?: SelectableMapId
  ): void {
    this.resetIllusiveFields();
    this.ghostRecorder.stop();
    this.activeGhost = null;
    this.lastGhostCode = null;
    this.workshopConfig = null;
    this.workshopCode = '';
    this.workshopWave = 0;
    this.workshopBossPhase = false;
    this.beatPerfectCount = 0;
    this.pvpveWinner = null;
    this.pvpveClientSnap = null;
    if (!keepCoop) {
      this.teardownCoopSession(false);
    }
    if (mapId) this.selectedMapId = mapId;
    this.audio.unlock();
    this.audio.stop();
    const rich = Boolean(debugFlags?.richTune || debugFlags?.startInRest);
    this.forceAllMetamorph = forceAllMetamorph;
    this.forceGoldNextLevelUp = false;
    this.currentSeed = seed.trim().toUpperCase() || getDailySeed();
    this.mode = mode;
    this.difficulty = mode === 'hologram_rush' || mode === 'finale_rush' ? 'hologram' : difficulty;
    this.biomeStage = mode === 'hologram_rush' || mode === 'finale_rush' ? 3 : initialStage;
    if (mode === 'finale_rush') {
      this.selectedMapId = FINALE_RUSH_ORDER[0].mapId;
    }
    this.isEndless = mode === 'endless';
    this.rng = new SeededRNG(this.currentSeed);
    this.director.reset();
    this.modeCtrl.reset();
    this.tether.reset();
    this.banter.reset();
    this.style.reset();
    this.particles.clear();
    this.vfx.clear();
    this.quickSwapPool.releaseAll();
    this.comboHeavyChainTimer = 0;
    this.bossFootprintDist = 0;
    this.deathShakeTimer = 0;
    this.camera.reset(this.getShakeDomTargets());
    this.rebuildArena();

    this.arenaHalfW = mode === 'tower' ? 680 : mode === 'tutorial' ? 580 : mode === 'pvpve_race' ? 560 : 1290;
    this.arenaHalfH = mode === 'tower' ? 680 : mode === 'tutorial' ? 480 : mode === 'pvpve_race' ? 540 : 1290;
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
      const target = debugFlags.hologram.targetBoss ?? 'classic_trio';
      this.modeCtrl.hologramTargetBoss = target;
      this.modeCtrl.bossRushQueue =
        target === 'classic_trio' ? ['sentry_construct', 'dragon_of_dirge', 'nightmare_hecate'] : [target];
      this.ghostRecorder.start(target, calcCrisisStars(debugFlags.hologram.crisisIds));
      if (debugFlags.hologram.ghostCode) {
        const dec = decodeGhostCode(debugFlags.hologram.ghostCode);
        if (dec.ok) this.activeGhost = dec.ghost;
      }
    }
    if (mode === 'custom_stage' && debugFlags?.workshop) {
      this.workshopConfig = debugFlags.workshop;
      this.workshopCode = encodeWorkshopCode(debugFlags.workshop);
      this.workshopWave = 1;
      this.workshopBossPhase = false;
      debugFlags.workshop.crisisIds.forEach((id) => this.modeCtrl.activeCrisis.add(id));
    }

    this.squadRoster = mode === 'tutorial'
      ? ['phoebe', 'phrolova', 'zani']
      : (this.metaSave.squadRoster && this.metaSave.squadRoster.length === 3 ? [...this.metaSave.squadRoster] : ['phoebe', 'zani', 'shorekeeper']);
    this.leader = this.squadRoster[0];
    this.phoebe = this.makeHero('phoebe', WORLD_W / 2 - 48, WORLD_H / 2);
    this.phrolova = this.makeHero('phrolova', WORLD_W / 2 + 56, WORLD_H / 2 + 12);
    this.zani = this.makeHero('zani', WORLD_W / 2 - 22, WORLD_H / 2 + 24);
    this.shorekeeper = this.makeHero('shorekeeper', WORLD_W / 2 + 44, WORLD_H / 2 - 20);
    // Align starting leader & partner nicely at center
    const leadEnt = this.getActiveLeader();
    const partEnt = this.getPartner();
    leadEnt.x = WORLD_W / 2 - 40;
    leadEnt.y = WORLD_H / 2;
    leadEnt.prevX = leadEnt.x;
    leadEnt.prevY = leadEnt.y;
    partEnt.x = WORLD_W / 2 + 52;
    partEnt.y = WORLD_H / 2 + 12;
    partEnt.prevX = partEnt.x;
    partEnt.prevY = partEnt.y;

    // Reset Zani & Shorekeeper circuits
    this.zaniBlaze = 55;
    this.zaniBerserkSec = 0;
    this.zaniGuardTimer = 0;
    this.zaniGuardCd = 0;
    this.zaniSkillCd = 0;
    this.zaniLibCd = 0;
    this.zaniCombo = 0;
    this.zaniActionPose = 'idle';
    this.zaniActionTimer = 0;
    this.zaniWeaponSwing = 0;
    this.stellarDomain = null;
    this.shorekeeperReviveCharges = 0;
    this.shorekeeperGliding = false;
    this.skS3GlideHealTick = 0;
    this.sonataCelestialTimer = 0;
    this.sonataEclipseStacks = 0;
    this.sonataEclipseTimer = 0;
    this.sonataMoonlitCdTimer = 0;
    this.sonataAuraParticleTimer = 0;
    this.runQuickSwapCount = 0;
    this.crownlessNoHitParryStreak = 0;
    this.lastHitSourceTag = 'normal';
    this.shorekeeperStamina = 100;
    this.shorekeeperSkillCd = 0;
    this.shorekeeperShieldTimer = 0;
    this.shorekeeperShieldCd = 0;
    this.shorekeeperLibCd = 0;
    this.shorekeeperCombo = 0;
    this.shorekeeperActionPose = 'idle';
    this.shorekeeperActionTimer = 0;
    this.shorekeeperWeaponSwing = 0;
    this.zaniDamage = 0;
    this.shorekeeperDamage = 0;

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
    this.phoebeActionPose = 'idle';
    this.phoebeActionTimer = 0;
    this.phoebeWeaponSwing = 0;
    this.phoebeShieldTimer = 0;
    this.phoebeShieldCd = 0;
    this.phoebeMirrorCombo = 0;
    this.phrolovaActionPose = 'idle';
    this.phrolovaActionTimer = 0;
    this.phrolovaWeaponSwing = 0;
    this.phrolovaWaltzCd = 0;
    this.requiemUsedThisUlt = false;
    this.dualUltCharge = mode === 'training' ? 50 : 0;
    // Lazy-preload ONLY the active 3 squad members' equipped skins (zero default flashback!)
    for (const cid of this.squadRoster) {
      void this.actionSprites.preloadSkin(this.metaSave.equippedSkins[cid]);
    }

    this.phrolovaNotes = this.getEffectiveChain('phrolova') >= 1 ? ['string', 'vocal'] : [];
    this.phrolovaAftersound = 0;
    this.phrolovaReincarnation = false;
    this.phrolovaTuned = false;
    this.phrolovaCombo = 0;
    this.phrolovaSkillCd = 0;
    this.phrolovaLibCd = 0;
    this.hecatePhantom = null;

    // Starter Echoes + Data Bank Lv starter bonus tuners! (Training Arena grants complete 4-Sonata 5-pc test pack!)
    const db = computeDataBank(this.metaSave);
    this.echoInventory =
      mode === 'training'
        ? createTrainingSonataEchoes()
        : mode === 'hologram_rush' || mode === 'finale_rush' || mode === 'illusive'
          ? createHologramPresetEchoes()
          : createStarterEchoes(rich);
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillCd = 0;
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown;
    this.echoDrops = [];
    this.tuners = (rich || mode === 'training' ? 20 : 3) + db.starterBonusTuners + this.metaSave.bonusTuners;
    if (!rich && mode !== 'training' && this.metaSave.bonusTuners > 0) {
      this.metaSave = { ...this.metaSave, bonusTuners: 0 };
      saveMetaSave(this.metaSave);
    }
    const prevStats = this.metaSave.cumulativeStats;
    const nextVisitedMaps = new Set(prevStats.visitedMapIds ?? []);
    if (this.selectedMapId === 'rinascita_carnival' || this.selectedMapId === 'mt_firmament_snow' || this.selectedMapId === 'black_shores_tethys') {
      nextVisitedMaps.add(this.selectedMapId);
    }
    const nextTrainVisits = (prevStats.trainingVisits ?? 0) + (mode === 'training' ? 1 : 0);
    if (nextVisitedMaps.size !== (prevStats.visitedMapIds?.length ?? 0) || nextTrainVisits !== (prevStats.trainingVisits ?? 0)) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: {
          ...prevStats,
          visitedMapIds: Array.from(nextVisitedMaps),
          trainingVisits: nextTrainVisits,
        },
      };
      this.syncLiveAchievements();
    }
    this.lastTuneFeedback = null;
    this.intermissionActive = false;
    this.intermissionSec = 0;
    this.intermissionNextStage = 2;

    this.enemies = [];
    this.boss = null;
    this.groundZones = [];
    this.projectilePool.releaseAll();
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
    } else if (mode === 'custom_stage' && this.workshopConfig) {
      this.spawnCustomWorkshopWave(1);
    } else if (mode === 'pvpve_race') {
      // PvPvE spawns isolated symmetric lanes inside startCoopMatch()
    } else if (mode === 'finale_rush') {
      this.spawnFinaleRushWave(0);
    } else if (mode === 'illusive') {
      const resumed = debugFlags?.resumeIllusive ?? null;
      if (resumed) {
        this.illusiveState = { ...resumed, nodes: [...resumed.nodes], visitedNodeIds: [...resumed.visitedNodeIds], relics: resumed.relics.map((r) => ({ ...r })), usedEventIds: [...resumed.usedEventIds], defeatedBosses: [...resumed.defeatedBosses] };
        this.syncMaxHpFromEchoes();
        this.hp = Math.max(1, Math.min(this.maxHp, resumed.hp));
        this.timeSec = resumed.timeSec;
        this.kills = resumed.kills;
        this.parryCount = resumed.parryCount;
        this.perfectDodges = resumed.perfectDodges;
        this.staggerCount = resumed.staggerCount;
        this.defeatedBosses = [...resumed.defeatedBosses];
      } else {
        this.illusiveState = {
          seed: this.currentSeed,
          nodes: generateIllusiveMap(this.currentSeed),
          currentNodeId: null,
          visitedNodeIds: [],
          floorCleared: 0,
          coins: 80,
          relics: [],
          bonusAtkPct: 0,
          bonusCritRate: 0,
          usedEventIds: [],
          hp: this.maxHp,
          maxHp: this.maxHp,
          timeSec: 0,
          kills: 0,
          parryCount: 0,
          perfectDodges: 0,
          staggerCount: 0,
          defeatedBosses: [],
        };
      }
      this.illusiveOverlay = 'map';
      this.illusiveVoteTimer = keepCoop ? 12.0 : 0;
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
    this.audio.setIntensity(mode === 'hologram_rush' || mode === 'finale_rush' || initialStage >= 3 ? 'boss' : 'calm');
    if (this.beatAnalyzer.isLoaded()) {
      this.audio.setSettings({ ...this.settings, bgmVolume: 0 });
      this.audio.start();
      this.beatAnalyzer.startPlayback();
    } else {
      this.audio.start();
    }
    if (debugFlags?.startInRest) {
      this.enterIntermission(initialStage < 3 ? ((initialStage + 1) as BiomeStage) : 2);
    } else if (mode === 'finale_rush') {
      this.banter.triggerPair(1, 2, { phoebe: '6 Boss 终焉车轮战开启！', phrolova: '绝不回满血，靠烤串战术补给撑到底！' }, 4.0, 1.0);
    } else if (mode === 'illusive') {
      this.banter.triggerPair(1, 0, { phoebe: '深坠异想奇境 15 层远征开启！', phrolova: '先在分支地图规划路线吧，奇遇与黑市都能大幅变强。' }, 4.2, 1.0);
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
    // Co-op strict rule: pressing C during live 2P battle NEVER pauses simulation!
    if (this.coopActive) {
      window.dispatchEvent(new CustomEvent('ww-coop-toggle-loadout'));
      return;
    }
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

  private checkAndRecordSonata5Achievement(): void {
    const active5 = getActiveFivePieceSonata(this.equippedEchoes);
    if (!active5) return;
    const prev = this.metaSave.cumulativeStats.activatedSonata5Ids ?? [];
    if (!prev.includes(active5)) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: {
          ...this.metaSave.cumulativeStats,
          activatedSonata5Ids: [...prev, active5],
        },
      };
      this.syncLiveAchievements();
    }
  }

  autoEquipOptimal(): void {
    this.equippedEchoes = smartAutoEquip(this.echoInventory);
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.syncMaxHpFromEchoes();
    this.checkAndRecordSonata5Achievement();
    this.emitHud();
  }

  autoEquipSonata(sonataId: import('./types').SonataId): void {
    const picked = smartAutoEquipSonata(this.echoInventory, sonataId, MAX_ECHO_COST);
    if (picked.length === 0) return;
    this.equippedEchoes = picked;
    this.echoSkillMaxCd = ECHO_DEFS[this.equippedEchoes[0]?.id ?? 'diurnus_knight'].cooldown * Math.pow(0.78, this.getMetaphorLv('echo_overdrive'));
    this.syncMaxHpFromEchoes();
    this.checkAndRecordSonata5Achievement();
    const sDef = SONATA_CATALOG[sonataId];
    if (picked.length >= 5) {
      this.audio.playJackpot();
      this.pushJudgment(`${sDef.icon} 已激活【${sDef.name}】5件套 · ${sDef.auraLabel}!`, sDef.color);
    } else {
      this.audio.playEchoAbsorb(false);
      this.pushJudgment(`${sDef.icon} 已装配【${sDef.name}】${picked.length} 件`, sDef.color);
    }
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
    this.checkAndRecordSonata5Achievement();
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
    this.intermissionSec = this.coopActive ? 30 : 18;
    this.intermissionNextStage = nextStage;
    this.coopIntermissionP1Ready = false;
    this.coopIntermissionP2Ready = false;
    this.enemies = [];
    this.boss = null;
    for (let i = this.projectilePool.active.length - 1; i >= 0; i--) {
      if (this.projectilePool.active[i].owner === 'enemy') this.projectilePool.releaseAt(i);
    }
    compactInPlace(this.groundZones, (z) => z.owner === 'friendly');
    this.grappleState = null;
    this.phoebeGliding = false;
    if (this.coopActive && this.coopP1 && this.coopP2) {
      this.coopP1.entity.x = WORLD_W / 2 - 64;
      this.coopP1.entity.y = WORLD_H / 2 + 52;
      this.coopP2.entity.x = WORLD_W / 2 + 64;
      this.coopP2.entity.y = WORLD_H / 2 + 52;
      this.coopP1.downedTimer = 0;
      this.coopP2.downedTimer = 0;
      this.coopP1.hp = Math.max(this.coopP1.hp, Math.round(this.coopP1.maxHp * 0.5));
      this.coopP2.hp = Math.max(this.coopP2.hp, Math.round(this.coopP2.maxHp * 0.5));
    } else {
      this.phoebe.x = WORLD_W / 2 - 58;
      this.phoebe.y = WORLD_H / 2 + 52;
      this.phrolova.x = WORLD_W / 2 + 58;
      this.phrolova.y = WORLD_H / 2 + 52;
    }
    this.banter.triggerPair(0, 0, {
      phoebe: this.coopActive ? '2P 烤串休整站开张！快按 C 调谐，双方点「准备出发」提前开演！' : '烤串摊开张！快按 C 调谐赌双暴！',
      phrolova: this.coopActive ? '30 秒安全幕间，倒计时归零自动开下一幕。' : '休整 18 秒，按 Space 可直接拉开下一幕。',
    }, 4.5, 1.0);
    this.emitHud();
  }

  public toggleCoopRestReady(): void {
    if (!this.coopActive || !this.intermissionActive) return;
    if (this.coopRole === 'host') {
      this.coopIntermissionP1Ready = !this.coopIntermissionP1Ready;
      if (this.isAllCoopRestReady()) {
        this.skipIntermission();
      } else {
        this.emitHud();
      }
    } else {
      const slot = this.coopLocalSlot === 'p3' ? 'p3' : 'p2';
      const cur = slot === 'p3' ? Boolean(this.coopClientIntermissionReady.p3) : this.coopClientIntermissionReady.p2;
      const nextReady = !cur;
      this.coopClientIntermissionReady = { ...this.coopClientIntermissionReady, [slot]: nextReady };
      this.coopNet.send({ t: 'REST_READY', slot, ready: nextReady });
      this.emitHud();
    }
  }

  public voteCoopTowerDoor(door: 'tune' | 'metamorph' | 'skewer'): void {
    if (!this.coopActive || this.mode !== 'tower' || !this.modeCtrl.towerChoosingDoor) return;
    if (this.coopRole === 'host') {
      this.coopTowerVoteP1 = door;
      const p2Ok = !this.coopP2 || this.coopTowerVoteP2 === door;
      const p3Ok = !this.coopP3 || this.coopTowerVoteP3 === door;
      if (p2Ok && p3Ok) {
        this.resolveCoopTowerDoorVote();
      } else {
        this.emitHud();
      }
    } else {
      const slot = this.coopLocalSlot === 'p3' ? 'p3' : 'p2';
      this.coopClientTowerVote = {
        p1: this.coopClientTowerVote?.p1 ?? null,
        p2: slot === 'p2' ? door : (this.coopClientTowerVote?.p2 ?? null),
        p3: slot === 'p3' ? door : this.coopClientTowerVote?.p3,
        sec: this.coopClientTowerVote?.sec ?? 10,
      };
      this.coopNet.send({ t: 'TOWER_VOTE', slot, door });
      this.emitHud();
    }
  }

  private resolveCoopTowerDoorVote(): void {
    if (this.coopRole !== 'host' || !this.modeCtrl.towerChoosingDoor) return;
    const votes = [this.coopTowerVoteP1, this.coopTowerVoteP2, this.coopTowerVoteP3].filter(
      (v): v is 'tune' | 'metamorph' | 'skewer' => v !== null
    );
    const counts = new Map<'tune' | 'metamorph' | 'skewer', number>();
    for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
    let chosen: 'tune' | 'metamorph' | 'skewer' = this.coopTowerVoteP1 ?? this.coopTowerVoteP2 ?? this.coopTowerVoteP3 ?? 'tune';
    let bestCount = 0;
    for (const [k, c] of counts.entries()) {
      if (c > bestCount) { bestCount = c; chosen = k; }
      else if (c === bestCount && k === this.coopTowerVoteP1) { chosen = k; }
    }
    this.modeCtrl.towerChoosingDoor = false;
    this.coopTowerVoteP1 = null;
    this.coopTowerVoteP2 = null;
    this.coopTowerVoteP3 = null;
    this.coopTowerVoteSec = 0;

    if (chosen === 'tune') {
      this.tuners += 2;
      this.echoInventory.unshift(rollEchoInstance('diurnus_knight', this.rng, { forceGold: true }));
      this.pushJudgment('投票通过：🔧 调谐融合门 (+2调谐器 & 金声骸)!', '#fde047');
    } else if (chosen === 'skewer') {
      for (const a of this.getAllCoopActors()) {
        a.hp = Math.min(a.maxHp, Math.round(a.hp + a.maxHp * 0.55));
      }
      this.pushJudgment('投票通过：🍢 烤串补给门 (全队恢复 55% HP)!', '#4ade80');
    } else {
      this.forceGoldNextLevelUp = true;
      this.pushJudgment('投票通过：★ 金色蜕变门 (开启全队心象三选一)!', '#fde047');
      this.startCoopLevelUpSync();
    }
    this.startTowerFloor(this.modeCtrl.towerFloor + 1);
    if (this.coopActive) {
      for (const e of this.enemies) this.scaleCoopEnemyHp(e);
      if (this.boss) this.scaleCoopEnemyHp(this.boss);
    }
    this.emitHud();
  }

  private scaleCoopEnemyHp(e: EchoEnemyEntity): void {
    if (this.mode === 'training' && this.dummyId === e.id) return;
    if (this.mode === 'pvpve_race') return;
    const count = this.getAllCoopActors().length;
    const mult = count >= 3 ? 2.2 : 1.6;
    e.maxHp = Math.round(e.maxHp * mult);
    e.hp = e.maxHp;
  }

  private spawnCustomWorkshopWave(waveNum: number): void {
    const cfg = this.workshopConfig;
    if (!cfg) return;
    this.workshopWave = waveNum;
    this.workshopBossPhase = false;
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const baseCount = cfg.mobDensity === 'swarm' ? 10 : cfg.mobDensity === 'elite' ? 6 : 6;
    const count = baseCount + waveNum;
    const pool: EchoId[] = ['gulpuff', 'diurnus_knight', 'cuddle_wuddle', 'hoartoise', 'prism', 'chest_mimic'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + waveNum * 0.4;
      const dist = 340 + (i % 3) * 85;
      const eid = pool[(i + waveNum) % pool.length];
      const isRed = cfg.mobDensity === 'elite' && i === 0;
      const mob = this.director.createEchoEnemy(eid, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, waveNum * 65, this.difficulty, this.rng, {
        isElite: cfg.mobDensity === 'elite' && i < 2,
        isRed120: isRed,
      });
      if (this.coopActive) this.scaleCoopEnemyHp(mob);
      this.enemies.push(mob);
    }
    this.pushJudgment(`🛠 ${cfg.title} · 第 ${waveNum}/${cfg.waves} 波！`, '#fde047');
  }

  private spawnCustomWorkshopBosses(): void {
    const cfg = this.workshopConfig;
    if (!cfg) return;
    this.workshopBossPhase = true;
    const bossIds = cfg.bossIds.length > 0 ? cfg.bossIds.slice(0, 2) : (['nightmare_hecate'] as BossId[]);
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2 - 220;
    bossIds.forEach((bid, idx) => {
      const bossActId = mapBossEchoToActionId(bid);
      if (bossActId) void this.actionSprites.preloadBoss(bossActId);
      const bx = bossIds.length > 1 ? cx + (idx === 0 ? -190 : 190) : cx;
      const b = this.director.createEchoEnemy(bid, bx, cy, 240, this.difficulty, this.rng, { isBoss: true });
      if (this.modeCtrl.hasCrisis('boss_hp_up')) { b.maxHp = Math.round(b.maxHp * 1.6); b.hp = b.maxHp; }
      if (this.modeCtrl.hasCrisis('boss_aggro_up')) b.speed *= 1.35;
      if (this.modeCtrl.hasCrisis('boss_vib_up')) { b.maxVibration = Math.round(b.maxVibration * 1.5); b.vibration = b.maxVibration; }
      if (this.modeCtrl.hasCrisis('boss_phase2_start')) b.phase = 2;
      if (this.coopActive) this.scaleCoopEnemyHp(b);
      if (idx === 0) this.boss = b;
      else this.enemies.push(b); // Second simultaneous boss!
    });
    const first = bossIds[0];
    const meta = BOSS_ECHO_META[first];
    this.bossBanner = {
      bossId: first,
      name: bossIds.length > 1 ? `${meta.name} & ${BOSS_ECHO_META[bossIds[1]].name}` : meta.name,
      subtitle: bossIds.length > 1 ? '🛠 工坊双周本同场决战！' : `🛠 自定义工坊关底 · ${cfg.title}`,
      ttl: 4.2,
      maxTtl: 4.2,
    };
    this.audio.setIntensity('boss');
    this.pushJudgment(bossIds.length > 1 ? '🔥 双 Boss 同场降临！' : `🔥 关底 Boss ${meta.name} 降临！`, '#ef4444');
  }

  private initPvpveRaceSession(): void {
    this.pvpveP1Wave = 1;
    this.pvpveP2Wave = 1;
    this.pvpveP1Score = 0;
    this.pvpveP2Score = 0;
    this.pvpveP1Pts = 50; // Starter points so players can test disruptions immediately!
    this.pvpveP2Pts = 50;
    this.pvpveP1SmokeSec = 0;
    this.pvpveP2SmokeSec = 0;
    this.pvpveP1Chaos = 'none';
    this.pvpveP1ChaosSec = 0;
    this.pvpveP2Chaos = 'none';
    this.pvpveP2ChaosSec = 0;
    this.pvpveP1Alert = null;
    this.pvpveP1AlertSec = 0;
    this.pvpveP2Alert = null;
    this.pvpveP2AlertSec = 0;
    this.pvpveWinner = null;
    this.enemies = [];
    this.boss = null;
    this.spawnPvpveLaneWave(0, 1);
    this.spawnPvpveLaneWave(1, 1);
  }

  private spawnPvpveLaneWave(zone: 0 | 1, wave: number): void {
    const laneCenterX = zone === 0 ? 760 : 2040;
    const laneCenterY = WORLD_H / 2;
    const pool: EchoId[] = ['gulpuff', 'diurnus_knight', 'hoartoise', 'cuddle_wuddle', 'prism'];
    const count = 4 + wave;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + wave * 0.5;
      const dist = 230 + (i % 2) * 80;
      const eid = pool[(i + wave) % pool.length];
      const mob = this.director.createEchoEnemy(eid, laneCenterX + Math.cos(ang) * dist, laneCenterY + Math.sin(ang) * dist, wave * 50, this.difficulty, this.rng, {
        isElite: wave >= 3 && i === 0,
      });
      mob.arenaZone = zone;
      mob.maxHp = Math.round(mob.maxHp * 0.85);
      mob.hp = mob.maxHp;
      this.enemies.push(mob);
    }
    if (wave === this.pvpveTotalWaves) {
      const miniBoss = this.director.createEchoEnemy('sentry_construct', laneCenterX, laneCenterY - 220, 180, this.difficulty, this.rng, { isElite: true, isRed120: true });
      miniBoss.arenaZone = zone;
      miniBoss.maxHp = Math.round(miniBoss.maxHp * 0.72);
      miniBoss.hp = miniBoss.maxHp;
      this.enemies.push(miniBoss);
    }
  }

  public triggerPvpveDisruption(kind: 'red_mob' | 'smoke' | 'chaos'): void {
    if (this.mode !== 'pvpve_race' || !this.coopActive) return;
    if (this.coopRole === 'client') {
      this.input.triggerPvpveDisrupt(kind);
      return;
    }
    if (this.coopP1) this.executePvpveDisruption(this.coopP1, kind);
  }

  private executePvpveDisruption(sender: CoopCombatantState, kind: 'red_mob' | 'smoke' | 'chaos'): void {
    if (this.mode !== 'pvpve_race') return;
    const isP1 = sender.slot === 'p1';
    const cost = kind === 'red_mob' ? 50 : kind === 'chaos' ? 40 : 30;
    const pts = isP1 ? this.pvpveP1Pts : this.pvpveP2Pts;
    if (pts < cost) {
      this.emitCoopVfx({ actor: sender.slot, kind: 'judgment', x: sender.entity.x, y: sender.entity.y, text: `捣乱点数不足 (${pts}/${cost})`, color: '#fda4af' });
      return;
    }
    if (isP1) this.pvpveP1Pts -= cost;
    else this.pvpveP2Pts -= cost;
    sender.disruptionsSent++;

    const targetZone: 0 | 1 = isP1 ? 1 : 0;
    const targetActor = isP1 ? this.coopP2 : this.coopP1;
    const tx = targetActor?.entity.x ?? (targetZone === 0 ? 760 : 2040);
    const ty = targetActor?.entity.y ?? WORLD_H / 2;

    if (kind === 'red_mob') {
      const red = this.director.createEchoEnemy(this.rng.chance(0.5) ? 'diurnus_knight' : 'cuddle_wuddle', tx + 160, ty - 90, 220, 'inferno', this.rng, { isRed120: true, isElite: true });
      red.arenaZone = targetZone;
      red.maxHp = Math.round(red.maxHp * 0.68);
      red.hp = red.maxHp;
      this.enemies.push(red);
      this.emitCoopVfx({ actor: targetZone === 0 ? 'p1' : 'p2', kind: 'shockwave', x: red.x, y: red.y, radius: 190, color: '#ef4444', width: 10 });
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: sender.slot, char: sender.char, emote: 4 });
      this.displayCoopEmote(sender.slot, sender.char, 4);
      const alert = `☠ 对手向你空投了 120 级红名怪!!`;
      if (isP1) { this.pvpveP2Alert = alert; this.pvpveP2AlertSec = 4.2; }
      else { this.pvpveP1Alert = alert; this.pvpveP1AlertSec = 4.2; }
      this.emitCoopVfx({ actor: sender.slot, kind: 'judgment', x: sender.entity.x, y: sender.entity.y, text: '☠ 已向对手空投 120 级红名怪！', color: '#ef4444' });
    } else if (kind === 'smoke') {
      if (isP1) { this.pvpveP2SmokeSec = 4.0; this.pvpveP2Alert = '🍢 对手投掷了烤串烟雾弹 (4s)!'; this.pvpveP2AlertSec = 4.0; }
      else { this.pvpveP1SmokeSec = 4.0; this.pvpveP1Alert = '🍢 对手投掷了烤串烟雾弹 (4s)!'; this.pvpveP1AlertSec = 4.0; }
      this.emitCoopVfx({ actor: sender.slot, kind: 'judgment', x: sender.entity.x, y: sender.entity.y, text: '🍢 已向对手喷射烤串烟雾弹！', color: '#fb923c' });
    } else {
      const kinds: Array<'haste' | 'gravity' | 'flame'> = ['haste', 'gravity', 'flame'];
      const picked = kinds[Math.floor(this.rng.next() * kinds.length)];
      const label = picked === 'haste' ? '怪群狂暴加速' : picked === 'gravity' ? '异常重力牵引' : '焦炭火圈爆发';
      if (isP1) { this.pvpveP2Chaos = picked; this.pvpveP2ChaosSec = 8.0; this.pvpveP2Alert = `🌀 场地反转：${label} (8s)!`; this.pvpveP2AlertSec = 4.2; }
      else { this.pvpveP1Chaos = picked; this.pvpveP1ChaosSec = 8.0; this.pvpveP1Alert = `🌀 场地反转：${label} (8s)!`; this.pvpveP1AlertSec = 4.2; }
      if (picked === 'flame') {
        this.groundZones.push({ id: this.nextEntityId++, kind: 'enemy_fire', x: tx + 90, y: ty, radius: 95, life: 6, maxLife: 6, damage: 14, tickCd: 0.5, owner: 'enemy' });
        this.groundZones.push({ id: this.nextEntityId++, kind: 'enemy_fire', x: tx - 90, y: ty + 60, radius: 95, life: 6, maxLife: 6, damage: 14, tickCd: 0.5, owner: 'enemy' });
      }
      this.emitCoopVfx({ actor: sender.slot, kind: 'judgment', x: sender.entity.x, y: sender.entity.y, text: `🌀 已对对手施加【${label}】！`, color: '#c084fc' });
    }
    this.audio.playEmote('phrolova', 4);
    this.emitHud();
  }

  private checkBeatPerfectBonus(x: number, y: number): number {
    if (!this.beatAnalyzer.isActive() || !this.beatAnalyzer.isWithinBeatWindow(120)) return 1.0;
    this.beatPerfectCount++;
    this.addConcerto(12);
    this.phoebePrayer = clamp(this.phoebePrayer + 10, 0, 100);
    this.zaniBlaze = clamp(this.zaniBlaze + 12, 0, 100);
    this.dualUltCharge = clamp(this.dualUltCharge + 8, 0, 100);
    this.particles.spawnDamage(x, y - 82, '🎵 BEAT PERFECT! +25%', { crit: true, color: '#fde047' });
    this.particles.burst(x, y - 24, 12, { colors: ['#fde047', '#38bdf8', '#f472b6'], shape: 'star', speedMax: 230 });
    return 1.25;
  }

  private isAllCoopRestReady(): boolean {
    if (!this.coopIntermissionP1Ready) return false;
    if (this.coopP2 && !this.coopIntermissionP2Ready) return false;
    if (this.coopP3 && !this.coopIntermissionP3Ready) return false;
    return true;
  }

  private isAllCoopLevelUpDone(): boolean {
    if (!this.coopLevelUpP1Done) return false;
    if (this.coopP2 && !this.coopLevelUpP2Done) return false;
    if (this.coopP3 && !this.coopLevelUpP3Done) return false;
    return true;
  }

  skipIntermission(): void {
    if (!this.intermissionActive) return;
    this.intermissionActive = false;
    this.intermissionSec = 0;
    this.coopIntermissionP1Ready = false;
    this.coopIntermissionP2Ready = false;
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
    if (this.coopActive && this.coopP1 && this.coopP2) {
      const me = this.coopRole === 'client' ? this.coopP2 : this.coopP1;
      me.hp = Math.min(me.maxHp, Math.round(me.hp + me.maxHp * 0.55));
    } else {
      this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.55));
    }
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
    const illuMult = this.mode === 'illusive' ? this.getIllusiveBonuses().maxHpMult : 1;
    const prevMax = this.maxHp;
    const nextMax = Math.max(50, Math.round((this.baseMaxHp + s.bonusHp) * illuMult));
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

  // === v3.1 Milestone 4 + v3.3 Milestone 4 Mode Helpers ===

  private spawnBossRushWave(idx: number): void {
    this.modeCtrl.bossRushStage = idx;
    this.modeCtrl.bossRushInterlude = 0;
    const ids = this.modeCtrl.bossRushQueue;
    const bid = ids[idx] ?? 'nightmare_hecate';
    const bossActId = mapBossEchoToActionId(bid);
    if (bossActId) void this.actionSprites.preloadBoss(bossActId);
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2 - 220;
    const boss = this.director.createEchoEnemy(bid, cx, cy, idx * 140, 'hologram', this.rng, { isBoss: true });
    if (this.modeCtrl.hasCrisis('boss_hp_up')) { boss.maxHp = Math.round(boss.maxHp * 1.6); boss.hp = boss.maxHp; }
    if (this.modeCtrl.hasCrisis('boss_aggro_up')) boss.speed *= 1.35;
    if (this.modeCtrl.hasCrisis('boss_vib_up')) { boss.maxVibration = Math.round(boss.maxVibration * 1.5); boss.vibration = boss.maxVibration; }
    if (this.modeCtrl.hasCrisis('boss_phase2_start')) {
      boss.phase = 2;
      if (bid === 'nightmare_hecate') boss.comboStep = 4;
      if (bid === 'crownless') boss.comboStep = 5;
      if (bid === 'lorelei') boss.loreleiNightMode = true;
      boss.attackCd = 0.65;
    }
    this.boss = boss;
    const meta = BOSS_ECHO_META[bid];
    this.bossBanner = {
      bossId: bid,
      name: `全息6 · ${meta.name}`,
      subtitle: `${ids.length > 1 ? `连战 ${idx + 1}/${ids.length}` : '单人极限讨伐'} · ${calcCrisisStars(Array.from(this.modeCtrl.activeCrisis))}★`,
      ttl: 3.4,
      maxTtl: 3.4,
    };
    if (this.modeCtrl.hasCrisis('red_cuddle_ally')) {
      this.enemies.push(this.director.createEchoEnemy('cuddle_wuddle', cx + 260, cy + 80, idx * 90, 'hologram', this.rng, { isRed120: true }));
    }
    this.arenaRingActive = bid === 'nightmare_hecate';
    if (bid === 'nightmare_hecate') {
      this.arenaRingRadius = 1120;
    }
  }

  private spawnFinaleRushWave(idx: number): void {
    const entry = FINALE_RUSH_ORDER[idx];
    if (!entry) return;
    this.modeCtrl.finaleStage = idx;
    this.modeCtrl.finaleSupplyActive = false;
    this.modeCtrl.finaleSupplyTimer = 0;
    this.modeCtrl.finaleP1Picked = false;
    this.modeCtrl.finaleP2Picked = false;

    // Rotate epic interactive battlefield per Boss!
    if (this.selectedMapId !== entry.mapId) {
      this.selectedMapId = entry.mapId;
      this.rebuildArena();
    }
    this.enemies = [];
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.lasers = [];

    const bid = entry.bossId;
    const bossActId = mapBossEchoToActionId(bid);
    if (bossActId) void this.actionSprites.preloadBoss(bossActId);

    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2 - 230;
    const boss = this.director.createEchoEnemy(bid, cx, cy, idx * 95, 'hologram', this.rng, { isBoss: true });
    if (this.coopActive) this.scaleCoopEnemyHp(boss);
    this.boss = boss;
    this.arenaRingActive = bid === 'nightmare_hecate';
    if (bid === 'nightmare_hecate') this.arenaRingRadius = 1140;

    const meta = BOSS_ECHO_META[bid];
    this.bossBanner = {
      bossId: bid,
      name: `终焉车轮战 (${idx + 1}/6) · ${meta.name}`,
      subtitle: `${entry.stageLabel} · ${meta.subtitle}`,
      ttl: 3.8,
      maxTtl: 3.8,
    };
    this.camera.addShake(10);
    this.pushJudgment(`⚔ 第 ${idx + 1}/6 战：${meta.name} 降临！`, getBossDef(bid)?.themeColor ?? '#fde047');
    this.emitHud();
  }

  private enterFinaleSupplyStation(): void {
    this.modeCtrl.finaleSupplyActive = true;
    this.modeCtrl.finaleSupplyTimer = 15.0;
    this.modeCtrl.finaleP1Picked = false;
    this.modeCtrl.finaleP2Picked = false;
    this.enemies = [];
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.lasers = [];
    this.arenaRingActive = false;
    this.audio.playLevelUp();
    const nextEntry = FINALE_RUSH_ORDER[this.modeCtrl.finaleStage + 1];
    this.pushJudgment(`🍢 烤串战术补给站 (15s)！下一战：${nextEntry ? BOSS_ECHO_META[nextEntry.bossId].name : '终局'}`, '#fde047');
    this.emitHud();
  }

  private applyFinaleSupplyEffect(choice: FinaleSupplyChoice, coopActor?: CoopCombatantState): void {
    if (coopActor) {
      if (choice === 'heal50') {
        coopActor.hp = Math.min(coopActor.maxHp, Math.round(coopActor.hp + coopActor.maxHp * 0.5));
        coopActor.downedTimer = 0;
      } else if (choice === 'atk20') {
        this.modeCtrl.finaleAtkBonusPct += 10;
      } else {
        coopActor.skillCd = 0;
        coopActor.libCd = 0;
        coopActor.echoCd = 0;
        coopActor.shieldCd = 0;
        coopActor.waltzCd = 0;
        coopActor.guardCd = 0;
        coopActor.skShieldCd = 0;
        coopActor.prayer = 100;
        coopActor.fervor = 120;
        coopActor.blaze = 100;
        coopActor.tuned = true;
        coopActor.dualCharge = 100;
        while (coopActor.notes.length < 6) coopActor.notes.push(coopActor.notes.length % 2 === 0 ? 'string' : 'vocal');
        this.dualUltCharge = 100;
      }
      return;
    }
    if (choice === 'heal50') {
      this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.5));
      this.pushJudgment('🍢 全队恢复 50% 生命！', '#4ade80');
    } else if (choice === 'atk20') {
      this.modeCtrl.finaleAtkBonusPct += 20;
      this.pushJudgment(`🔥 攻击力永久 +20%（当前累计 +${this.modeCtrl.finaleAtkBonusPct}%）！`, '#fb923c');
    } else {
      this.phoebeSkillCd = 0; this.phoebeLibCd = 0; this.phoebeShieldCd = 0;
      this.phrolovaSkillCd = 0; this.phrolovaLibCd = 0; this.phrolovaWaltzCd = 0;
      this.zaniSkillCd = 0; this.zaniGuardCd = 0; this.zaniLibCd = 0;
      this.shorekeeperSkillCd = 0; this.shorekeeperShieldCd = 0; this.shorekeeperLibCd = 0;
      this.echoSkillCd = 0;
      this.phoebePrayer = 100; this.phoebeFervor = 120; this.zaniBlaze = 100;
      this.phrolovaTuned = true;
      while (this.phrolovaNotes.length < 6) this.phrolovaNotes.push(this.phrolovaNotes.length % 2 === 0 ? 'string' : 'vocal');
      this.concerto = 100;
      this.dualUltCharge = 100;
      this.pushJudgment('⚡ 全队冷却清零 + 满大招 & 满合体槽！', '#38bdf8');
    }
  }

  public chooseFinaleSupply(choice: FinaleSupplyChoice): void {
    if (this.mode !== 'finale_rush' || !this.modeCtrl.finaleSupplyActive) return;
    if (this.coopActive) {
      if (this.coopRole === 'client') {
        const slot = this.coopLocalSlot === 'p3' ? 'p3' : 'p2';
        if (slot === 'p2' && this.modeCtrl.finaleP2Picked) return;
        if (slot === 'p3' && this.modeCtrl.finaleP3Picked) return;
        if (slot === 'p2') this.modeCtrl.finaleP2Picked = true;
        else this.modeCtrl.finaleP3Picked = true;
        this.coopNet.send({ t: 'FINALE_SUPPLY_PICK', slot, choice });
        this.audio.playEchoAbsorb(false);
        this.emitHud();
        return;
      }
      if (this.modeCtrl.finaleP1Picked) return;
      this.modeCtrl.finaleP1Picked = true;
      if (this.coopP1) this.applyFinaleSupplyEffect(choice, this.coopP1);
      this.audio.playEchoAbsorb(true);
      const p2Done = !this.coopP2 || this.modeCtrl.finaleP2Picked;
      const p3Done = !this.coopP3 || this.modeCtrl.finaleP3Picked;
      if (this.modeCtrl.finaleP1Picked && p2Done && p3Done) {
        this.spawnFinaleRushWave(this.modeCtrl.finaleStage + 1);
      } else {
        this.emitHud();
      }
      return;
    }
    this.applyFinaleSupplyEffect(choice);
    this.audio.playEchoAbsorb(true);
    this.spawnFinaleRushWave(this.modeCtrl.finaleStage + 1);
  }

  private startTowerFloor(floor: number): void {
    this.modeCtrl.towerFloor = floor;
    this.modeCtrl.towerFloorTimeSec = 0;
    this.modeCtrl.towerChoosingDoor = false;
    this.modeCtrl.towerAffix = TOWER_AFFIXES[(floor + Math.floor(this.rng.next() * TOWER_AFFIXES.length)) % TOWER_AFFIXES.length];
    this.enemies = [];
    this.boss = null;
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.biomeStage = ((floor - 1) % 3 + 1) as BiomeStage;
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const hpBoost = this.modeCtrl.towerAffix.id === 'havoc_tank' ? 1.25 : 1.0;
    const spdBoost = this.modeCtrl.towerAffix.id === 'spectro_haste' ? 1.3 : 1.0;

    if (floor % 3 === 0) {
      // All 6 Bosses join the Reverse Tower boss floor rotation!
      const bid = ALL_BOSS_IDS[(floor / 3 - 1) % ALL_BOSS_IDS.length];
      const bossActId = mapBossEchoToActionId(bid);
      if (bossActId) void this.actionSprites.preloadBoss(bossActId);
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
  public toggleTrainingFlag(key: 'infiniteHp' | 'infiniteEnergy' | 'fullConcerto' | 'zeroEchoCd' | 'maxResonanceS6'): void {
    if (this.mode !== 'training') return;
    this.modeCtrl.trainingFlags[key] = !this.modeCtrl.trainingFlags[key];
    if (key === 'maxResonanceS6') {
      const on = this.modeCtrl.trainingFlags.maxResonanceS6;
      if (on) {
        this.audio.playJackpot();
        while (this.phrolovaNotes.length < 2) this.phrolovaNotes.push(this.phrolovaNotes.length % 2 === 0 ? 'string' : 'vocal');
        this.pushJudgment('🌟 全员 S6 满链已开启！双镜之环 / 双赫卡忒 / 烈焰剑气 / 二阶星域起手生效！', '#fde047');
      } else {
        this.pushJudgment('已切回账号真实共鸣链等级', '#cbd5e1');
      }
    }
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
    const bossActId = mapBossEchoToActionId(id);
    if (bossActId) void this.actionSprites.preloadBoss(bossActId);
    const active = this.getActiveLeader();
    const isBoss = isBossEchoId(id);
    const e = this.director.createEchoEnemy(id, active.x + 260, active.y - 20, 60, 'inferno', this.rng, { isBoss });
    if (isBoss) { this.boss = e; this.modeCtrl.hecateDrillActive = false; this.modeCtrl.activeDrillKind = 'none'; }
    else this.enemies.push(e);
    this.pushJudgment(`已召唤 ${ECHO_DEFS[id].name}`, ECHO_DEFS[id].accent);
    this.emitHud();
  }

  public startHecateDrill(): void {
    if (this.mode !== 'training') return;
    compactInPlace(this.enemies, (e) => e.id === this.dummyId);
    this.projectilePool.releaseAll();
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
    this.modeCtrl.activeDrillKind = 'hecate';
    this.modeCtrl.drillParryStreak = 0;
    void this.actionSprites.preloadBoss('boss_hecate');
    this.pushJudgment('赫卡忒四连鞭弹反特训开始！按 Space！', '#ff2a55');
    this.emitHud();
  }

  public startLoreleiDrill(): void {
    if (this.mode !== 'training') return;
    compactInPlace(this.enemies, (e) => e.id === this.dummyId);
    this.projectilePool.releaseAll();
    this.groundZones = [];
    const active = this.getActiveLeader();
    const b = this.director.createEchoEnemy('lorelei', active.x + 240, active.y, 120, 'inferno', this.rng, { isBoss: true });
    b.maxHp = 9999999;
    b.hp = 9999999;
    b.loreleiNightMode = true;
    b.loreleiCycleTimer = 999;
    b.attackCd = 0.6;
    b.damage = 6;
    this.boss = b;
    this.modeCtrl.hecateDrillActive = false;
    this.modeCtrl.activeDrillKind = 'lorelei';
    this.modeCtrl.drillParryStreak = 0;
    void this.actionSprites.preloadBoss('boss_lorelei');
    this.pushJudgment('🫧 洛蕾莱弹幕反弹特训！用菲比右键光盾 / 赞妮盾反 / 空格弹反！', '#38bdf8');
    this.emitHud();
  }

  public startCrownlessDrill(): void {
    if (this.mode !== 'training') return;
    compactInPlace(this.enemies, (e) => e.id === this.dummyId);
    this.projectilePool.releaseAll();
    this.groundZones = [];
    const active = this.getActiveLeader();
    const b = this.director.createEchoEnemy('crownless', active.x + 175, active.y, 120, 'inferno', this.rng, { isBoss: true });
    b.maxHp = 9999999;
    b.hp = 9999999;
    b.phase = 2;
    b.comboStep = 5;
    b.attackCd = 0.55;
    b.damage = 6;
    this.boss = b;
    this.modeCtrl.hecateDrillActive = true;
    this.modeCtrl.activeDrillKind = 'crownless';
    this.modeCtrl.drillParryStreak = 0;
    void this.actionSprites.preloadBoss('boss_crownless');
    this.pushJudgment('⚔ 无冠者五连拼刀特训开始！连续 5 拍按 Space 拼刀！', '#a855f7');
    this.emitHud();
  }

  public startJueDrill(): void {
    if (this.mode !== 'training') return;
    compactInPlace(this.enemies, (e) => e.id === this.dummyId);
    this.projectilePool.releaseAll();
    this.groundZones = [];
    const active = this.getActiveLeader();
    const b = this.director.createEchoEnemy('jue', active.x + 260, active.y - 40, 120, 'inferno', this.rng, { isBoss: true });
    b.maxHp = 9999999;
    b.hp = 9999999;
    b.phase = 2;
    b.attackCd = 0.7;
    b.damage = 8;
    this.boss = b;
    this.modeCtrl.hecateDrillActive = false;
    this.modeCtrl.activeDrillKind = 'jue';
    this.modeCtrl.drillParryStreak = 0;
    void this.actionSprites.preloadBoss('boss_jue');
    this.pushJudgment('⚡ 岁主·角雷息躲避特训！避开金色时钟时停与天雷龙息！', '#fde047');
    this.emitHud();
  }

  public clearTrainingArena(): void {
    if (this.mode !== 'training') return;
    this.enemies = [];
    this.boss = null;
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.dummyId = null;
    this.modeCtrl.hecateDrillActive = false;
    this.modeCtrl.activeDrillKind = 'none';
    this.modeCtrl.drillParryStreak = 0;
    this.dummyDmgLog = [];
    this.dummyPeakDps = 0;
    this.dummyTotalDmg = 0;
    this.pushJudgment('场地已清空', '#cbd5e1');
    this.emitHud();
  }

  returnToMenu(): void {
    this.teardownCoopSession(true);
    this.resetIllusiveFields();
    this.ghostRecorder.stop();
    this.activeGhost = null;
    this.workshopConfig = null;
    this.phase = 'menu';
    this.audio.stop();
    this.beatAnalyzer.pauseOrStopPlayback();
    this.modeCtrl.reset();
    this.enemies = [];
    this.boss = null;
    this.echoDrops = [];
    this.mirrorRings = [];
    this.hecatePhantom = null;
    this.grappleState = null;
    this.phoebeShieldTimer = 0;
    this.phoebeShieldCd = 0;
    this.phoebeActionPose = 'idle';
    this.phoebeActionTimer = 0;
    this.phrolovaActionPose = 'idle';
    this.phrolovaActionTimer = 0;
    this.zaniActionPose = 'idle';
    this.zaniActionTimer = 0;
    this.zaniBerserkSec = 0;
    this.zaniGuardTimer = 0;
    this.shorekeeperActionPose = 'idle';
    this.shorekeeperActionTimer = 0;
    this.shorekeeperGliding = false;
    this.shorekeeperShieldTimer = 0;
    this.shorekeeperReviveCharges = 0;
    this.stellarDomain = null;
    this.sonataCelestialTimer = 0;
    this.sonataEclipseStacks = 0;
    this.sonataEclipseTimer = 0;
    this.sonataMoonlitCdTimer = 0;
    this.phrolovaWaltzCd = 0;
    this.requiemUsedThisUlt = false;
    this.dualUltCharge = 0;
    this.lilyNodes = [];
    this.projectilePool.releaseAll();
    this.groundZones = [];
    this.particles.clear();
    this.vfx.clear();
    this.quickSwapPool.releaseAll();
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

  public getEffectiveChain(char: CharacterId): number {
    if (this.mode === 'training' && this.modeCtrl.trainingFlags.maxResonanceS6) return 6;
    return this.metaSave.resonanceChains?.[char] ?? 0;
  }

  private getWeaponRefine(char: CharacterId, wid: string): number {
    if (this.metaSave.equippedWeapons[char] !== wid) return 0;
    return this.metaSave.weapons[wid as keyof typeof this.metaSave.weapons] ?? 0;
  }

  private syncLiveAchievements(): void {
    const newly = evaluateNewAchievements(this.metaSave);
    if (newly.length > 0) {
      const next: MetaSave = {
        ...this.metaSave,
        unlockedAchievements: Array.from(new Set([...this.metaSave.unlockedAchievements, ...newly])),
      };
      next.unlockedTitles = getUnlockedTitleIds(next);
      this.metaSave = next;
      saveMetaSave(this.metaSave);
      if (this.phase === 'playing' || this.phase === 'loadout') {
        this.audio.playTutorialChime();
      }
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
    const cel = sonatas.find((x) => x.id === 'celestial_light');
    const sun = sonatas.find((x) => x.id === 'sun_sinking_eclipse');
    const moon = sonatas.find((x) => x.id === 'moonlit_clouds');
    const frost = sonatas.find((x) => x.id === 'freezing_frost');
    if (cel?.twoPc) s.atkPct += 0.15; // 浮星祛暗 2pc: 攻击 +15%
    if (sun?.twoPc) s.critRate += 0.10; // 沉日劫明 2pc: 暴击率 +10%
    if (moon?.twoPc) s.energyRegen += 0.20; // 轻云出月 2pc: 共鸣效率 +20%
    if (frost?.twoPc) s.bonusHp += Math.round(this.baseMaxHp * 0.20); // 凝夜白霜 2pc: 生命上限 +20%
    // Resonance Chain S1~S6 Passive Stats for Active Leader
    const rPass = computeResonancePassiveStats(this.leader, this.getEffectiveChain(this.leader));
    s.atkPct += rPass.atkPct;
    s.critRate += rPass.critRate;
    s.critDmg += rPass.critDmg;
    s.spectroDmg += rPass.spectroDmg;
    s.havocDmg += rPass.havocDmg;
    s.energyRegen += rPass.energyRegen;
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
    const zaniR = this.getWeaponRefine('zani', 'blazing_justice');
    if (zaniR > 0) { s.critDmg += 0.17 + zaniR * 0.09; s.spectroDmg += 0.15; }
    const skR = this.getWeaponRefine('shorekeeper', 'stellar_symphony');
    if (skR > 0) s.energyRegen += 0.16 + skR * 0.08;
    // Shorekeeper 3-Stage Evolving Stellar Domain party-wide Crit & ATK buffs (+ S4 ATK & S6 Stage-3 +50% Crit DMG!)
    if (this.stellarDomain) {
      const st = this.stellarDomain.stage;
      const wepBoost = skR > 0 ? 1 : 0;
      const skChain = this.getEffectiveChain('shorekeeper');
      if (skChain >= 4) s.atkPct += 0.18;
      if (st === 1) { s.critRate += 0.15 + wepBoost * 0.05; s.critDmg += 0.30 + wepBoost * 0.12; }
      else if (st === 2) { s.critRate += 0.22 + wepBoost * 0.06; s.critDmg += 0.50 + wepBoost * 0.14; s.atkPct += 0.20; }
      else { s.critRate += 0.32 + wepBoost * 0.08; s.critDmg += 0.80 + wepBoost * 0.18 + (skChain >= 6 ? 0.50 : 0); s.atkPct += 0.35; }
    }
    if (this.mode === 'illusive' && this.illusiveState) {
      const ib = this.getIllusiveBonuses();
      s.atkPct += ib.atkPct + this.illusiveState.bonusAtkPct;
      s.critRate += ib.critRate + this.illusiveState.bonusCritRate;
      s.critDmg += ib.critDmg;
      if (ib.berserkLowHpLv > 0 && this.hp < this.maxHp * 0.65) {
        s.atkPct += 0.45 * ib.berserkLowHpLv;
      }
      if (this.illusivePrismBuffTimer > 0 && ib.prismCounterLv > 0) {
        s.atkPct += 0.35 * ib.prismCounterLv;
      }
      if (this.illusiveSkewerFeastTimer > 0 && ib.skewerFeastLv > 0) {
        s.atkPct += 0.25 * ib.skewerFeastLv;
      }
    }
    s.critRate = Math.min(0.98, s.critRate + this.style.getTier().critBonus);
    return s;
  }

  private fixedUpdate(dt: number): void {
    this.enemyHash.beginFrameTelemetry();
    if (this.phase === 'menu') {
      this.timeSec += dt;
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.lastPhoebeAnim = this.phoebeAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.lastPhrolovaAnim = this.phrolovaAnim.update(dt, 0, 0, this.audio.getBeatPhase());
      this.camX = WORLD_W / 2 - this.viewW / 2 + Math.sin(this.timeSec * 0.25) * 32;
      this.camY = WORLD_H / 2 - this.viewH / 2 + Math.cos(this.timeSec * 0.2) * 18;
      if (this.settings.showPerfMonitor) {
        this.menuPerfEmitTimer += dt;
        if (this.menuPerfEmitTimer >= 0.25) {
          this.menuPerfEmitTimer = 0;
          this.emitHud();
        }
      }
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
    if (input.loadoutTogglePressed && this.mode !== 'pvpve_race' && (this.phase === 'playing' || this.phase === 'loadout')) {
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

    // Capture previous-tick positions for fixed-timestep render interpolation (alpha)
    this.capturePrevPositions();

    if (this.coopActive) {
      if (this.coopRole === 'client') {
        this.stepCoopClient(dt, input);
      } else {
        this.stepCoopHost(dt, input);
      }
      return;
    }

    // Safe Illusive Realm Map / Event / Black Market / Camp / Reward Overlay (pauses combat cleanly!)
    if (this.mode === 'illusive' && this.illusiveOverlay !== 'none') {
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.12) { this.hudEmitTimer = 0; this.emitHud(); }
      return;
    }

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

    // CameraDirector handles Layered Hitstop (freezes ONLY attacker+enemies 3-5 frames while particles/VFX flow 60fps!)
    this.vfx.update(dt, this.hecatePhantom !== null);
    if (this.camera.update(dt, this.settings.screenShake)) {
      return;
    }
    if (this.camera.isEntityFrozen()) {
      // VFX 4.0 Layered Hitstop: surrounding particles, sparks, ripples & petals stay smoothly alive!
      this.updateEffects(dt);
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) { this.hudEmitTimer = 0; this.emitHud(); }
      return;
    }

    // Perfect Dodge Time Freeze (15% enemy speed) & Liberation Slow (12% enemy-only slow, hero/VFX stay 60fps!)
    const enemyDt = this.timeFreezeTimer > 0 ? dt * 0.15 : this.liberationSlowTimer > 0 ? dt * 0.12 : dt;
    if (this.timeFreezeTimer > 0) this.timeFreezeTimer = Math.max(0, this.timeFreezeTimer - dt);
    if (this.liberationSlowTimer > 0) this.liberationSlowTimer = Math.max(0, this.liberationSlowTimer - dt);
    if (this.dodgeCounterTimer > 0) this.dodgeCounterTimer = Math.max(0, this.dodgeCounterTimer - dt);
    if (this.comboHeavyChainTimer > 0) this.comboHeavyChainTimer = Math.max(0, this.comboHeavyChainTimer - dt);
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
    this.phoebeShieldCd = Math.max(0, this.phoebeShieldCd - dt);
    this.phrolovaWaltzCd = Math.max(0, this.phrolovaWaltzCd - dt);
    this.zaniSkillCd = Math.max(0, this.zaniSkillCd - dt);
    this.zaniGuardCd = Math.max(0, this.zaniGuardCd - dt);
    this.zaniLibCd = Math.max(0, this.zaniLibCd - dt);
    if (this.zaniBerserkSec > 0) {
      this.zaniBerserkSec = Math.max(0, this.zaniBerserkSec - dt);
      this.zaniBlaze = clamp(this.zaniBlaze - dt * 5.5, 0, 100);
    } else {
      this.zaniBlaze = clamp(this.zaniBlaze + dt * 3.5 * stats.energyRegen, 0, 100);
    }
    if (this.zaniGuardTimer > 0) {
      if (this.leader === 'zani' && input.tacticalHeld) {
        this.zaniGuardTimer = Math.max(0, this.zaniGuardTimer - dt * 0.45);
      } else {
        this.zaniGuardTimer = Math.max(0, this.zaniGuardTimer - dt);
      }
    }
    this.shorekeeperSkillCd = Math.max(0, this.shorekeeperSkillCd - dt);
    this.shorekeeperShieldCd = Math.max(0, this.shorekeeperShieldCd - dt);
    this.shorekeeperLibCd = Math.max(0, this.shorekeeperLibCd - dt);
    if (this.shorekeeperShieldTimer > 0) this.shorekeeperShieldTimer = Math.max(0, this.shorekeeperShieldTimer - dt);
    if (this.stellarDomain) {
      this.stellarDomain.life -= dt;
      this.stellarDomain.tickCd -= dt;
      if (this.stellarDomain.tickCd <= 0) {
        this.stellarDomain.tickCd = 1.4;
        const healAmt = Math.round(this.maxHp * (0.04 + this.stellarDomain.stage * 0.02));
        if (!this.modeCtrl.hasCrisis('no_skewer')) this.hp = Math.min(this.maxHp, this.hp + healAmt);
      }
      if (this.stellarDomain.life <= 0) this.stellarDomain = null;
    }
    if (this.phoebeShieldTimer > 0) {
      this.phoebeShieldTimer -= dt;
      if (this.phoebeShieldTimer <= 0) this.detonatePhoebeShield();
    }
    if (this.phoebeWeaponSwing > 0) this.phoebeWeaponSwing = Math.max(0, this.phoebeWeaponSwing - dt * 3.8);
    if (this.phrolovaWeaponSwing > 0) this.phrolovaWeaponSwing = Math.max(0, this.phrolovaWeaponSwing - dt * 3.8);
    if (this.zaniWeaponSwing > 0) this.zaniWeaponSwing = Math.max(0, this.zaniWeaponSwing - dt * 3.8);
    if (this.shorekeeperWeaponSwing > 0) this.shorekeeperWeaponSwing = Math.max(0, this.shorekeeperWeaponSwing - dt * 3.8);
    if (this.phoebeActionTimer > 0) {
      this.phoebeActionTimer -= dt;
      if (this.phoebeActionTimer <= 0) this.phoebeActionPose = 'idle';
    }
    if (this.phrolovaActionTimer > 0) {
      this.phrolovaActionTimer -= dt;
      if (this.phrolovaActionTimer <= 0) this.phrolovaActionPose = 'idle';
    }
    if (this.zaniActionTimer > 0) {
      this.zaniActionTimer -= dt;
      if (this.zaniActionTimer <= 0) this.zaniActionPose = 'idle';
    }
    if (this.shorekeeperActionTimer > 0) {
      this.shorekeeperActionTimer -= dt;
      if (this.shorekeeperActionTimer <= 0) this.shorekeeperActionPose = 'idle';
    }
    if (this.aegisCooldown > 0) this.aegisCooldown = Math.max(0, this.aegisCooldown - dt);
    this.style.update(dt);

    // Update music intensity
    this.audio.setIntensity(this.hecatePhantom ? 'overdrive' : this.boss || this.biomeStage === 3 ? 'boss' : 'calm');

    // Switch Leader (1 / 2 / 3 / Tab) -> 4-Pick-3 True Quick-Swap & Concerto Outro/Intro!
    if (input.switchLeaderTo) {
      let target: CharacterId | null = null;
      if (input.switchLeaderTo === 'toggle') {
        target = this.getPartnerChar();
      } else if (input.switchLeaderTo === 'slot0') {
        target = this.squadRoster[0] ?? null;
      } else if (input.switchLeaderTo === 'slot1') {
        target = this.squadRoster[1] ?? null;
      } else if (input.switchLeaderTo === 'slot2') {
        target = this.squadRoster[2] ?? null;
      } else if (this.squadRoster.includes(input.switchLeaderTo)) {
        target = input.switchLeaderTo;
      }
      if (target && target !== this.leader) this.switchLeader(target);
    }

    this.lastGamepadName = input.gamepadName;
    if (this.beatAnalyzer.isActive()) {
      this.beatAnalyzer.update(dt);
    }
    const active = this.getActiveLeader();
    const partner = this.getPartner();
    if (Math.hypot(input.moveX, input.moveY) > 0.15) {
      const ml = Math.hypot(input.moveX, input.moveY);
      this.lastMoveDirX = input.moveX / ml;
      this.lastMoveDirY = input.moveY / ml;
    }
    this.lockedTarget = this.resolveSmartSoftLock(active);
    let mouseWorldX = input.mouseScreenX + this.camX;
    let mouseWorldY = input.mouseScreenY + this.camY;
    if (input.gamepadAimActive) {
      mouseWorldX = active.x + Math.cos(input.gamepadAimAngle) * 280;
      mouseWorldY = active.y + Math.sin(input.gamepadAimAngle) * 280;
    } else if (this.touchMode) {
      if (this.lockedTarget) {
        mouseWorldX = this.lockedTarget.x;
        mouseWorldY = this.lockedTarget.y;
      } else {
        mouseWorldX = active.x + this.lastMoveDirX * 260;
        mouseWorldY = active.y + this.lastMoveDirY * 260;
      }
    }
    this.input.setVirtualAimAngle(Math.atan2(mouseWorldY - active.y, mouseWorldX - active.x));
    if (this.mode === 'hologram_rush' && !this.coopActive) {
      const lPose =
        this.leader === 'phoebe' ? this.phoebeActionPose
        : this.leader === 'phrolova' ? this.phrolovaActionPose
        : this.leader === 'zani' ? this.zaniActionPose
        : this.shorekeeperActionPose;
      const lFace =
        this.leader === 'phoebe' ? this.phoebeFacingLeft
        : this.leader === 'phrolova' ? this.phrolovaFacingLeft
        : this.leader === 'zani' ? this.zaniFacingLeft
        : this.shorekeeperFacingLeft;
      this.ghostRecorder.recordStep(dt, this.timeSec, active.x, active.y, this.leader, lPose, lFace);
    }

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
        this.phoebeShieldCd = 0; this.phrolovaWaltzCd = 0; this.dualUltCharge = 100;
        this.zaniBlaze = 100; this.zaniSkillCd = 0; this.zaniGuardCd = 0; this.zaniLibCd = 0;
        this.shorekeeperSkillCd = 0; this.shorekeeperShieldCd = 0; this.shorekeeperLibCd = 0;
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

    // Decay 5-pc Sonata buffs + emit lightweight ObjectPool 5-pc Sonata aura particles!
    if (this.sonataCelestialTimer > 0) this.sonataCelestialTimer = Math.max(0, this.sonataCelestialTimer - dt);
    if (this.sonataEclipseTimer > 0) {
      this.sonataEclipseTimer = Math.max(0, this.sonataEclipseTimer - dt);
      if (this.sonataEclipseTimer <= 0) this.sonataEclipseStacks = 0;
    }
    if (this.sonataMoonlitCdTimer > 0) this.sonataMoonlitCdTimer = Math.max(0, this.sonataMoonlitCdTimer - dt);
    const active5Sonata = getActiveFivePieceSonata(this.equippedEchoes);
    if (active5Sonata) {
      this.sonataAuraParticleTimer -= dt;
      if (this.sonataAuraParticleTimer <= 0) {
        this.sonataAuraParticleTimer = 0.14;
        const sDef = SONATA_CATALOG[active5Sonata];
        const ang = this.timeSec * 3.4 + Math.random() * Math.PI * 2;
        const rad = 28 + Math.random() * 14;
        this.particles.emit({
          x: active.x + Math.cos(ang) * rad,
          y: active.y - 12 + Math.sin(ang) * rad * 0.55,
          vx: -Math.sin(ang) * 28,
          vy: -24 - Math.random() * 20,
          size: active5Sonata === 'sun_sinking_eclipse' ? 6.5 : 5.5,
          endSize: 0.6,
          color: sDef.particleColors[Math.floor(Math.random() * 3)],
          alpha: 0.88,
          maxLife: 0.55,
          rotation: ang,
          rotSpeed: 4,
          gravity: -10,
          drag: 0.94,
          shape: active5Sonata === 'sun_sinking_eclipse' ? 'flame' : active5Sonata === 'moonlit_clouds' ? 'petal' : 'star',
        });
      }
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
    this.lastZaniAnim = this.zaniAnim.update(dt, this.zani.vx, this.zani.vy, bp, this.zani.dodgeTimer > 0);
    this.lastShorekeeperAnim = this.shorekeeperAnim.update(dt, this.shorekeeper.vx, this.shorekeeper.vy, bp, this.shorekeeper.dodgeTimer > 0);

    // Spotlight check
    this.inSpotlight = this.biomeStage === 3 && this.spotlights.some((s) => Math.hypot(active.x - s.x, active.y - s.y) <= s.radius * 0.9);

    // Rebuild enemy spatial hash
    this.enemyHash.clear();
    for (const e of this.enemies) this.enemyHash.insert(e);
    if (this.boss) this.enemyHash.insert(this.boss);

    // Combat Actions
    if (input.absorbPressed) this.tryAbsorbNearbyEcho();
    if (input.parryPressed) this.tryReverseCounter(active);
    if (input.dualUltPressed) this.triggerDualUltimate(false);
    if (input.tacticalPressed) this.handleTacticalSkill(active, mouseWorldX, mouseWorldY);
    if (input.tacticalReleased && active.id === 'zani' && this.zaniGuardTimer > 0) {
      this.tryZaniGuardParry(active, mouseWorldX, mouseWorldY, true);
    }
    if (input.echoPressed) this.castMainEchoSkill(active, mouseWorldX, mouseWorldY);
    if (input.liberationPressed) this.castLiberation(active, mouseWorldX, mouseWorldY);
    if (input.skillHoldTriggered) this.handleSkillHold(mouseWorldX, mouseWorldY);
    if (input.skillPressed) this.handleSkillTap(mouseWorldX, mouseWorldY);
    if (input.leftReleasedHeavy) this.handleHeavyRelease(mouseWorldX, mouseWorldY);
    if ((input.leftClicked || (input.mouseDownLeft && input.leftHoldSec < 0.34)) && this.attackCd <= 0) {
      this.handleNormalAttack(active, mouseWorldX, mouseWorldY);
    }

    // Update horizontal facing & sustained poses for ALL 4 characters (zero flashback!)
    if (Math.abs(this.phoebe.vx) > 20) this.phoebeFacingLeft = this.phoebe.vx < 0;
    else this.phoebeFacingLeft = mouseWorldX < this.phoebe.x;
    if (Math.abs(this.phrolova.vx) > 20) this.phrolovaFacingLeft = this.phrolova.vx < 0;
    else this.phrolovaFacingLeft = mouseWorldX < this.phrolova.x;
    if (Math.abs(this.zani.vx) > 20) this.zaniFacingLeft = this.zani.vx < 0;
    else this.zaniFacingLeft = mouseWorldX < this.zani.x;
    if (Math.abs(this.shorekeeper.vx) > 20) this.shorekeeperFacingLeft = this.shorekeeper.vx < 0;
    else this.shorekeeperFacingLeft = mouseWorldX < this.shorekeeper.x;

    if (this.phoebeActionTimer <= 0) {
      if (this.phoebeShieldTimer > 0) this.phoebeActionPose = 'shield';
      else if (this.phoebeGliding) this.phoebeActionPose = 'glide';
      else if (this.grappleState && this.leader === 'phoebe') this.phoebeActionPose = 'dash';
      else this.phoebeActionPose = 'idle';
    }
    if (this.phrolovaActionTimer <= 0) {
      if (this.hecatePhantom !== null) this.phrolovaActionPose = 'ultimate';
      else if (this.grappleState && this.leader === 'phrolova') this.phrolovaActionPose = 'dodge';
      else this.phrolovaActionPose = 'idle';
    }
    if (this.zaniActionTimer <= 0) {
      if (this.zaniGuardTimer > 0) this.zaniActionPose = 'guard_parry';
      else this.zaniActionPose = 'idle';
    }
    if (this.shorekeeperActionTimer <= 0) {
      if (this.shorekeeperGliding) this.shorekeeperActionPose = 'butterfly_glide';
      else if (this.grappleState && this.leader === 'shorekeeper') this.shorekeeperActionPose = 'intro_plunge';
      else this.shorekeeperActionPose = 'idle';
    }

    // Partner gentle AI support fire (supports all 4 characters!)
    this.partnerAutoCd -= dt;
    if (this.partnerAutoCd <= 0) {
      this.partnerAutoCd = 1.15;
      const target = this.boss ?? this.findNearestEnemy(partner.x, partner.y, 440);
      if (target) {
        const ang = Math.atan2(target.y - partner.y, target.x - partner.x);
        const pKind = partner.id === 'phoebe' ? 'spectro_bolt' : partner.id === 'zani' ? 'zani_blaze_wave' : partner.id === 'shorekeeper' ? 'star_butterfly' : 'havoc_slash';
        const pEl: ElementType = partner.id === 'phrolova' ? 'havoc' : 'spectro';
        const pCol = partner.id === 'phoebe' ? '#fde047' : partner.id === 'zani' ? '#fb923c' : partner.id === 'shorekeeper' ? '#38bdf8' : '#e11d48';
        this.spawnProjectile({
          owner: partner.id,
          kind: pKind,
          element: pEl,
          x: partner.x,
          y: partner.y - 16,
          vx: Math.cos(ang) * 480,
          vy: Math.sin(ang) * 480,
          radius: 10,
          damage: 24 + this.level * 3,
          vibDamage: 12,
          critChance: stats.critRate,
          pierce: 0,
          bouncesLeft: 0,
          life: 1.15,
          maxLife: 1.15,
          rot: ang,
          rotSpeed: 0,
          color: pCol,
          homing: partner.id === 'shorekeeper',
        });
      }
    }

    // Active Phoebe Mirror Rings, Phrolova Hecate Phantom, Lily Chain, Quick-Swap Ghosts & Battlefield Interactables!
    this.updateMirrorRing(dt);
    this.updateHecatePhantom(dt);
    this.updateLilyNodes(dt);
    this.updateQuickSwapGhosts(dt);
    this.updateAirbornePhysics(active, dt);
    this.updateAirbornePhysics(partner, dt);
    this.updateBattlefieldInteractables(dt, active);

    if (this.mode === 'illusive' && this.illusiveState) {
      if (this.illusiveVampIcd > 0) this.illusiveVampIcd = Math.max(0, this.illusiveVampIcd - dt);
      if (this.illusivePrismBuffTimer > 0) this.illusivePrismBuffTimer = Math.max(0, this.illusivePrismBuffTimer - dt);
      if (this.illusiveSkewerFeastTimer > 0) this.illusiveSkewerFeastTimer = Math.max(0, this.illusiveSkewerFeastTimer - dt);
      const ib = this.getIllusiveBonuses();
      // 【烤串神签盲盒】Every 8s random hilarious combat proc (all pooled!)
      if (ib.bbqGamblerLv > 0 && this.illusiveOverlay === 'none') {
        this.illusiveBbqTimer -= dt;
        if (this.illusiveBbqTimer <= 0) {
          this.illusiveBbqTimer = 8.0;
          const act = this.getActiveLeader();
          const roll = Math.floor(this.rng.next() * 4);
          if (roll === 0) {
            const tgt = this.boss ?? this.findNearestEnemy(act.x, act.y, 600);
            if (tgt) {
              this.spawnProjectile({ owner: this.leader, kind: 'skewer_meteor', element: 'spectro', x: tgt.x, y: tgt.y - 240, vx: 0, vy: 560, radius: 34, damage: 240 * ib.bbqGamblerLv, vibDamage: 70, critChance: 0.7, pierce: 9, bouncesLeft: 0, life: 0.55, maxLife: 0.55, rot: Math.PI / 2, rotSpeed: 0, color: '#fb923c' });
            }
            this.pushJudgment('🍢 烤串神签 · 天降神圣烤串陨石！', '#fb923c');
          } else if (roll === 1) {
            this.illusivePrismBuffTimer = Math.max(this.illusivePrismBuffTimer, 5.0);
            this.pushJudgment('🍢 烤串神签 · 孜然狂热暴走 5s！', '#fde047');
          } else if (roll === 2) {
            this.illusiveState.coins += 25 * ib.bbqGamblerLv;
            this.pushJudgment(`🍢 烤串神签 · 天降 +${25 * ib.bbqGamblerLv} 奇境币！`, '#facc15');
          } else {
            this.hp = Math.min(this.maxHp, this.hp + 15 * ib.bbqGamblerLv);
            this.pushJudgment('🍢 烤串神签 · 偷吃一串回复生命！', '#4ade80');
          }
        }
      }
      if (ib.shorekeeperGlideSwarmLv > 0 && this.shorekeeperGliding) {
        this.illusiveButterflySwarmTimer -= dt;
        if (this.illusiveButterflySwarmTimer <= 0) {
          this.illusiveButterflySwarmTimer = 0.45;
          const act = this.getActiveLeader();
          const a = this.rng.range(0, Math.PI * 2);
          this.spawnProjectile({ owner: 'shorekeeper', kind: 'star_butterfly', element: 'spectro', x: act.x, y: act.y - 16, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, radius: 13, damage: 115 * ib.shorekeeperGlideSwarmLv, vibDamage: 24, critChance: this.getEchoStats().critRate, pierce: 1, bouncesLeft: 0, life: 2.0, maxLife: 2.0, rot: a, rotSpeed: 5, color: '#38bdf8', homing: true });
          this.addConcerto(6);
        }
      }
      if (this.illusiveOverlay === 'none' && this.enemies.length === 0 && !this.boss) {
        this.onIllusiveCombatRoomCleared();
        return;
      }
    }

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
    } else if (this.mode === 'custom_stage' && this.workshopConfig) {
      if (this.enemies.length === 0 && !this.boss) {
        if (!this.workshopBossPhase) {
          if (this.workshopWave < this.workshopConfig.waves) {
            this.spawnCustomWorkshopWave(this.workshopWave + 1);
          } else {
            this.spawnCustomWorkshopBosses();
          }
        } else {
          this.finishRun(true);
          return;
        }
      }
    } else if (this.mode === 'finale_rush') {
      if (this.modeCtrl.finaleSupplyActive) {
        this.modeCtrl.finaleSupplyTimer -= dt;
        if (this.modeCtrl.finaleSupplyTimer <= 0) {
          this.spawnFinaleRushWave(this.modeCtrl.finaleStage + 1);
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
    } else if (this.mode !== 'training' && this.mode !== 'tutorial' && this.mode !== 'illusive') {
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
        const bossActId = mapBossEchoToActionId(ev.boss.echoId);
        if (bossActId) void this.actionSprites.preloadBoss(bossActId);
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
    this.dualUltCharge = clamp(this.dualUltCharge + amt * 0.42, 0, 100);
  }

  private setPhoebePose(pose: PhoebeActionPose, duration: number): void {
    this.phoebeActionPose = pose;
    this.phoebeActionTimer = Math.max(this.phoebeActionTimer, duration);
  }

  private setPhrolovaPose(pose: PhrolovaActionPose, duration: number): void {
    this.phrolovaActionPose = pose;
    this.phrolovaActionTimer = Math.max(this.phrolovaActionTimer, duration);
  }

  private setZaniPose(pose: ZaniActionPose, duration: number): void {
    this.zaniActionPose = pose;
    this.zaniActionTimer = Math.max(this.zaniActionTimer, duration);
  }

  private setShorekeeperPose(pose: ShorekeeperActionPose, duration: number): void {
    this.shorekeeperActionPose = pose;
    this.shorekeeperActionTimer = Math.max(this.shorekeeperActionTimer, duration);
  }

  private tryZaniGuardParry(hero: CharacterEntity, _mx: number, _my: number, fromRelease: boolean): boolean {
    const threatEnemy = this.allLivingTargets().find(
      (e) => (e.parryWindowTimer > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) <= 235 + e.radius) || Math.hypot(e.x - hero.x, e.y - hero.y) <= e.radius + 78
    );
    const threatProj = this.projectiles.find(
      (p) => p.owner === 'enemy' && Math.hypot(p.x - hero.x, p.y - hero.y) <= 165
    );
    if (!threatEnemy && !threatProj) {
      if (fromRelease) this.zaniGuardTimer = 0;
      return false;
    }
    this.zaniGuardTimer = 0;
    const zaniChain = this.getEffectiveChain('zani');
    this.zaniGuardCd = zaniChain >= 1 ? 0.8 : 1.5; // S1 resets guard CD even faster + fills 100% Blaze!
    this.zaniBlaze = clamp(
      this.zaniBlaze + (zaniChain >= 1 || this.getWeaponRefine('zani', 'blazing_justice') > 0 ? 100 : 55),
      0,
      100
    );
    this.parryCount++;
    this.combo++;
    this.dualUltCharge = clamp(this.dualUltCharge + 18, 0, 100);
    this.setZaniPose('guard_parry', 0.55);
    this.zaniWeaponSwing = 1.0;
    hero.invulnTimer = Math.max(hero.invulnTimer, 0.55);
    this.audio.playReverseCounter();
    this.camera.layeredFreeze(4);
    this.camera.triggerImpactFrame('gold_crimson', 2);
    this.camera.triggerChromatic(11, 0.3);
    this.camera.triggerSpeedLines(0.95, '#f97316');
    this.camera.punchZoom(0.08, 0.4);
    this.camera.addShake(16);
    const col = SKIN_DEFS[this.metaSave.equippedSkins.zani]?.haloColor ?? '#f97316';
    this.shockwaves.push({ x: hero.x, y: hero.y - 18, radius: 20, maxRadius: 255, life: 0.4, maxLife: 0.4, color: col, lineWidth: 12 });
    this.vfx.addGroundDecal('boss_crater', hero.x, hero.y, 125, col, 4.0);
    this.particles.burst(hero.x, hero.y - 20, 22, { colors: [col, '#fde047', '#ffffff'], shape: 'spark', speedMax: 360 });
    for (const pr of this.projectiles) {
      if (pr.owner === 'enemy' && Math.hypot(pr.x - hero.x, pr.y - hero.y) <= 185) {
        pr.owner = 'zani';
        pr.parryable = false;
        pr.homing = true;
        pr.vx = -pr.vx * 2.0;
        pr.vy = -pr.vy * 2.0;
        pr.damage *= 3.0;
        pr.color = '#fb923c';
        pr.hitIds.clear();
      }
    }
    for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 255, this.queryBuf)) {
      e.parryWindowTimer = 0;
      if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
      this.dealDamage(e, 290, 'spectro', 'zani', 175);
    }
    const ibZani = this.getIllusiveBonuses();
    if (ibZani.zaniParryWaveLv > 0) {
      this.shockwaves.push({ x: hero.x, y: hero.y - 16, radius: 28, maxRadius: 420, life: 0.5, maxLife: 0.5, color: '#f97316', lineWidth: 14 });
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 420, this.queryBuf)) {
        this.dealDamage(e, 320 * ibZani.zaniParryWaveLv, 'spectro', 'zani', 120);
      }
      this.pushJudgment('🔥 不灭加班魂 · 全屏炽焰冲击波!!', '#fb923c');
    }
    if (ibZani.prismCounterLv > 0) this.illusivePrismBuffTimer = 5.0;
    this.style.addAction('parry', 76);
    this.addConcerto(24);
    this.pushJudgment('🛡️ 完美盾反!! 烈焰回满 + 强破韧!!', '#fde047');
    return true;
  }

  // === v3.2 Milestone 1 & v3.3 Milestone 3: Tactical RMB Skills ===

  private triggerFreezingFrostSonataPulse(hero: CharacterEntity): void {
    if (getActiveFivePieceSonata(this.equippedEchoes) !== 'freezing_frost') return;
    this.shockwaves.push({ x: hero.x, y: hero.y - 16, radius: 18, maxRadius: 260, life: 0.44, maxLife: 0.44, color: '#67e8f9', lineWidth: 10 });
    this.particles.burst(hero.x, hero.y - 16, 18, { colors: ['#67e8f9', '#bae6fd', '#ffffff'], shape: 'star', speedMax: 290 });
    for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 260, this.queryBuf)) {
      e.slowTimer = Math.max(e.slowTimer, 4.0);
      this.dealDamage(e, 115, 'spectro', 'echo', 28);
    }
    this.pushJudgment('❄️ 凝夜白霜 5件 · 寒霜脉冲减速!', '#67e8f9');
  }

  private handleTacticalSkill(hero: CharacterEntity, mx: number, my: number): void {
    const cdMult = this.sonataMoonlitCdTimer > 0 ? 0.8 : 1.0;
    if (hero.id === 'zani') {
      if (this.zaniGuardCd > 0) return;
      this.zaniGuardTimer = 2.6;
      this.zaniGuardCd = 4.2 * cdMult;
      this.zaniAimAngle = Math.atan2(my - hero.y, mx - hero.x);
      this.setZaniPose('guard_parry', 0.65);
      this.zaniWeaponSwing = 0.85;
      this.audio.playMirrorRing();
      const col = SKIN_DEFS[this.metaSave.equippedSkins.zani]?.haloColor ?? '#f97316';
      this.shockwaves.push({ x: hero.x, y: hero.y - 22, radius: 16, maxRadius: 118, life: 0.3, maxLife: 0.3, color: col, lineWidth: 8 });
      this.triggerFreezingFrostSonataPulse(hero);
      // Instant reactive guard parry if enemy strike/projectile is right on Zani!
      if (!this.tryZaniGuardParry(hero, mx, my, false)) {
        this.pushJudgment('🛡️ 坚壁 · 盾反架势! 受击/松手触发完美盾反!', col);
      }
      return;
    }
    if (hero.id === 'shorekeeper') {
      if (this.shorekeeperShieldCd > 0) return;
      this.shorekeeperShieldTimer = 4.5;
      this.shorekeeperShieldCd = 9.0 * cdMult;
      this.shorekeeperAimAngle = Math.atan2(my - hero.y, mx - hero.x);
      this.setShorekeeperPose('dodge_counter', 0.55);
      this.shorekeeperWeaponSwing = 1.0;
      this.audio.playMirrorRing();
      const col = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
      this.shockwaves.push({ x: hero.x, y: hero.y - 18, radius: 18, maxRadius: 215, life: 0.42, maxLife: 0.42, color: col, lineWidth: 10 });
      this.particles.burst(hero.x, hero.y - 20, 18, { colors: [col, '#ffffff', '#818cf8'], shape: 'star', speedMax: 280 });
      this.triggerFreezingFrostSonataPulse(hero);
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 215, this.queryBuf)) {
        const dx = e.x - hero.x;
        const dy = e.y - hero.y;
        const dl = Math.hypot(dx, dy) || 1;
        e.x += (dx / dl) * 58;
        e.y += (dy / dl) * 58;
        this.dealDamage(e, 145, 'spectro', 'shorekeeper', 58);
      }
      this.style.addAction('echo', 42);
      this.addConcerto(16);
      this.pushJudgment('✦ 星穹折射盾! 吸收伤害并反震击退!', col);
      return;
    }
    if (hero.id === 'phoebe') {
      // Skill 1: 【圣祷 · 穹顶棱镜壁垒】 (CD 10s, press again while active to detonate 6 homing feathers!)
      if (this.phoebeShieldTimer > 0) {
        this.detonatePhoebeShield();
        return;
      }
      if (this.phoebeShieldCd > 0) return;
      this.phoebeShieldTimer = 4.0;
      this.phoebeShieldCd = 10.0 * cdMult;
      this.setPhoebePose('shield', 0.65);
      this.phoebeAnim.triggerSquash(1.12, 0.9, 0.22);
      this.phoebeWeaponSwing = 1.0;
      this.phoebeAimAngle = Math.atan2(my - hero.y, mx - hero.x);
      this.audio.playMirrorRing();
      this.shockwaves.push({ x: hero.x, y: hero.y - 24, radius: 18, maxRadius: 115, life: 0.35, maxLife: 0.35, color: '#fde047', lineWidth: 8 });
      this.vfx.spawnFeathers(hero.x, hero.y - 20, '#fde047', 12);
      this.triggerFreezingFrostSonataPulse(hero);
      this.pushJudgment('圣祷 · 穹顶棱镜壁垒! (再按右键引爆)', '#fde047');
    } else {
      // Skill 3: 【残响 · 绯红华尔兹】 (CD 7s, pierce dash + 3 delayed music buds + steal 1 note per foe!)
      if (this.phrolovaWaltzCd > 0) return;
      this.phrolovaWaltzCd = 7.0 * cdMult;
      this.triggerFreezingFrostSonataPulse(hero);
      const ang = Math.atan2(my - hero.y, mx - hero.x);
      this.phrolovaAimAngle = ang;
      this.phrolovaWeaponSwing = 1.0;
      this.phrolovaFacingLeft = Math.cos(ang) < 0;
      this.setPhrolovaPose('pierce_dash', 0.5);
      this.phrolovaAnim.triggerSquash(1.22, 0.84, 0.24);
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.42);
      const sx = hero.x;
      const sy = hero.y;
      const dashDist = 310;
      const tx = clamp(sx + Math.cos(ang) * dashDist, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      const ty = clamp(sy + Math.sin(ang) * dashDist, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      for (let step = 0; step < 3; step++) {
        const f = (step + 1) / 3;
        const bx = sx + (tx - sx) * f;
        const by = sy + (ty - sy) * f;
        hero.afterimages.push({ x: bx, y: by, life: 0.72, flipX: this.phrolovaFacingLeft, view: 'side' });
        this.groundZones.push({ id: this.nextEntityId++, kind: 'music_bud', x: bx, y: by, radius: 108, life: 1.2, maxLife: 1.2, damage: 155, tickCd: 9, owner: 'friendly' });
      }
      this.vfx.addSlashRibbon(sx + (tx - sx) * 0.5, sy + (ty - sy) * 0.5 - 16, ang, 1.1, 145, '#19000d', '#ff2a55', 28, 0.36);
      this.vfx.addGroundDecal('lily_petals', tx, ty, 78, '#ff2a55', 4.0);
      let stolen = 0;
      for (const e of this.enemyHash.querySegment(sx, sy, tx, ty, 46, this.queryBuf)) {
        this.dealDamage(e, 140 + this.phrolovaAftersound * 12, 'havoc', 'phrolova', 38);
        this.particles.burstDirectional(e.x, e.y - 18, ang, 10, ['#ff2a55', '#fde047', '#ffffff']);
        if (this.phrolovaNotes.length < 6) {
          this.addPhrolovaNote(stolen % 2 === 0 ? 'string' : 'vocal');
          stolen++;
        }
      }
      hero.x = tx;
      hero.y = ty;
      this.audio.playHecateSlash();
      this.camera.addShake(8, Math.cos(ang), Math.sin(ang));
      this.style.addAction('heavy', 48);
      this.addConcerto(16);
      this.pushJudgment(stolen > 0 ? `绯红华尔兹! 窃取 +${stolen} 乐声!` : '残响 · 绯红华尔兹!', '#ff2a55');
    }
  }

  private detonatePhoebeShield(): void {
    this.phoebeShieldTimer = 0;
    this.setPhoebePose('heavy_cast', 0.4);
    this.audio.playMirrorRing();
    this.vfx.addGroundDecal('glass_crack', this.phoebe.x, this.phoebe.y, 92, '#fde047', 3.6);
    this.shockwaves.push({ x: this.phoebe.x, y: this.phoebe.y - 20, radius: 18, maxRadius: 185, life: 0.36, maxLife: 0.36, color: '#fde047', lineWidth: 9 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnProjectile({
        owner: 'phoebe',
        kind: 'starflare_heavy',
        element: 'spectro',
        x: this.phoebe.x,
        y: this.phoebe.y - 20,
        vx: Math.cos(a) * 460,
        vy: Math.sin(a) * 460,
        radius: 14,
        damage: 130,
        vibDamage: 32,
        critChance: this.getEchoStats().critRate,
        pierce: 1,
        bouncesLeft: 0,
        life: 1.8,
        maxLife: 1.8,
        rot: a,
        rotSpeed: 6,
        color: '#fde047',
        homing: true,
        frazzleAdd: 2,
      });
    }
    this.pushJudgment('棱镜壁垒引爆! 6道追踪光羽!', '#fde047');
  }

  private triggerStarlightSwordRain(cx: number, cy: number): void {
    // Skill 2: 【星辉审判 · 哥特圣剑雨】 (+2 extra holy swords from Phoebe S3 & 【双棱镜折射】!)
    this.setPhoebePose('heavy_cast', 0.62);
    this.phoebeWeaponSwing = 1.0;
    this.phoebeAnim.triggerSquash(0.92, 1.16, 0.25);
    this.vfx.spawnSwordRain(cx, cy);
    const phoebeS3 = this.getEffectiveChain('phoebe') >= 3;
    const extraSwords = this.getIllusiveBonuses().phoebeExtraSwords + (phoebeS3 ? 2 : 0);
    if (extraSwords > 0) {
      for (let es = 0; es < extraSwords; es++) {
        const a = (es / extraSwords) * Math.PI * 2;
        this.vfx.pillars.push({ x: cx + Math.cos(a) * 115, y: cy + Math.sin(a) * 90, width: 28, height: 340, colorKey: 'gold', color: '#fde047', life: 0.48, maxLife: 0.48, delay: es * 0.05 });
      }
    }
    this.camera.addShake(14);
    this.camera.triggerChromatic(9, 0.26);
    this.camera.punchZoom(0.06, 0.32);
    this.audio.playStaggerBreak();
    this.shockwaves.push({ x: cx, y: cy, radius: 22, maxRadius: 245, life: 0.45, maxLife: 0.45, color: '#fde047', lineWidth: 11 });
    let detTotal = 0;
    for (const e of this.enemyHash.queryCircle(cx, cy, 245, this.queryBuf)) {
      e.x += (cx - e.x) * 0.48;
      e.y += (cy - e.y) * 0.48;
      const bonus = e.frazzleStacks > 0 ? e.frazzleStacks * (phoebeS3 ? 88 : 65) : 0;
      if (e.frazzleStacks > 0) { detTotal += e.frazzleStacks; e.frazzleStacks = 0; }
      this.dealDamage(e, 245 + bonus, 'spectro', 'phoebe', 82);
      this.particles.burstDirectional(e.x, e.y - 20, Math.PI * 0.5, 10, ['#fde047', '#ffffff', '#7dd3fc']);
    }
    if (detTotal > 0 && getActiveFivePieceSonata(this.equippedEchoes) === 'celestial_light') {
      this.sonataCelestialTimer = 10.0;
    }
    this.style.addAction('heavy', 64);
    this.addConcerto(18);
    this.pushJudgment(detTotal > 0 ? `星辉圣剑雨${phoebeS3 ? '·S3' : ''}! 引爆×${detTotal}光噪!` : '星辉审判 · 哥特圣剑雨!', '#fde047');
  }

  private triggerRequiemCrossSlash(): void {
    // Skill 4: 【终章 · 安魂交叉斩】 (E during R Maestro, 1 per ult; S6 Dual Hecate +65% dmg!)
    if (!this.hecatePhantom || this.requiemUsedThisUlt) return;
    this.requiemUsedThisUlt = true;
    const phrolovaS6 = this.getEffectiveChain('phrolova') >= 6;
    const h = this.hecatePhantom;
    const cx = h.x;
    const cy = h.y;
    this.setPhrolovaPose('music_slash', 0.65);
    this.phrolovaWeaponSwing = 1.0;
    this.vfx.spawnRequiemCross(cx, cy);
    if (phrolovaS6) {
      this.vfx.spawnRequiemCross(cx - 72, cy - 18);
      this.vfx.spawnRequiemCross(cx + 72, cy + 18);
    }
    this.vfx.spawnSpiderLily(cx, cy, phrolovaS6 ? 410 : 340, 1.15, '#19000d', '#ff2a55');
    this.camera.freeze(0.055);
    this.camera.triggerImpactFrame('gold_crimson', 2);
    this.camera.triggerChromatic(13, 0.38);
    this.camera.triggerSpeedLines(0.95, '#ff2a55');
    this.camera.punchZoom(0.1, 0.44);
    this.camera.addShake(18);
    this.audio.playLiberation();
    // Collapse all lily nodes & nearby foes to center!
    for (const ln of this.lilyNodes) {
      ln.x = cx + (Math.random() - 0.5) * 40;
      ln.y = cy + (Math.random() - 0.5) * 40;
    }
    const mult = phrolovaS6 ? 1.65 : 1.0;
    for (const e of this.allLivingTargets()) {
      const dist = Math.hypot(e.x - cx, e.y - cy);
      if (dist <= 620) {
        e.x += (cx - e.x) * 0.52;
        e.y += (cy - e.y) * 0.52;
        this.dealDamage(e, (480 + this.phrolovaAftersound * 26) * mult, 'havoc', 'hecate', phrolovaS6 ? 320 : 260);
      }
    }
    this.style.addAction('hecate', 88);
    this.pushJudgment(phrolovaS6 ? '🌺 S6·双生赫卡忒安魂交叉斩 (×1.65)!!' : '终章 · 安魂交叉斩!!', '#ff2a55');
  }

  /**
   * Skill 5: Dual Shared `G` 【圣光与终末 · 交响核爆】
   * Pre-wired with `isCoopOverload` for Milestone 3/4 2P co-op (2x overload if both press G within 2s!).
   */
  public triggerDualUltimate(isCoopOverload = false): void {
    if (this.coopActive) {
      this.input.triggerDualUlt();
      return;
    }
    if (this.dualUltCharge < 100 && !isCoopOverload) {
      this.pushJudgment(`合体槽 ${Math.round(this.dualUltCharge)}% (变奏/弹反/解放充能)`, '#fda4af');
      return;
    }
    this.dualUltCharge = 0;
    const mult = isCoopOverload ? 2.0 : 1.0;
    const active = this.getActiveLeader();
    const firstChar = this.leader;
    const secondChar = this.getPartnerChar();
    const firstSkin = this.metaSave.equippedSkins[firstChar];
    const secondSkin = this.metaSave.equippedSkins[secondChar];
    this.setPhoebePose('ultimate', 1.45);
    this.setPhrolovaPose('ultimate', 1.45);
    this.setZaniPose('ultimate', 1.45);
    this.setShorekeeperPose('ultimate', 1.45);
    this.phoebeAnim.triggerSquash(1.16, 0.88, 0.3);
    this.phrolovaAnim.triggerSquash(1.16, 0.88, 0.3);
    this.vfx.triggerDomainDim('26, 6, 36', 1.6, 0.58);
    this.vfx.triggerDualCutIn(firstSkin, secondSkin, isCoopOverload, 0.82);
    this.vfx.spawnStainedGlassBarrage(active.x, active.y, 16);
    this.vfx.spawnSpiderLily(active.x, active.y, 440, 1.4, '#1a000d', '#ff2a55');
    this.vfx.addGroundDecal('glass_crack', active.x, active.y, 210, '#fde047', 5.0);
    this.vfx.addGroundDecal('lily_petals', active.x, active.y, 230, '#ff2a55', 5.0);
    this.vfx.curtainOpen = 1;
    this.camera.triggerImpactFrame('gold_crimson', 2);
    this.camera.triggerChromatic(15, 0.48);
    this.camera.triggerSpeedLines(1.0, '#fde047');
    this.camera.punchZoom(0.12, 0.52);
    this.camera.addShake(20);
    this.liberationSlowTimer = 0.35;
    this.audio.playLiberation();
    this.input.rumble('overload', this.settings.gamepadVibration !== false);
    this.pendingDpsMarker = 'lib';
    this.shockwaves.push({ x: active.x, y: active.y, radius: 28, maxRadius: 760 * mult, life: 0.72, maxLife: 0.72, color: '#fde047', lineWidth: 16 });
    this.shockwaves.push({ x: active.x, y: active.y, radius: 28, maxRadius: 640 * mult, life: 0.62, maxLife: 0.62, color: '#ff2a55', lineWidth: 14 });
    for (const e of this.allLivingTargets()) {
      this.applyFrazzle(e, 6);
      this.dealDamage(e, 680 * mult, 'spectro', 'phoebe', 140 * mult);
      this.dealDamage(e, 680 * mult, 'havoc', 'phrolova', 140 * mult);
    }
    this.style.addAction('liberation', 100);
    this.pushJudgment(isCoopOverload ? '超载!! 圣光与终末双倍核爆!!' : '圣光与终末 · 交响核爆!!', '#fde047');
  }

  public triggerEmoteHotkey(idx: EmoteIndex, charOverride?: CharacterId): void {
    const targetChar = charOverride ?? this.leader;
    if (this.coopActive) {
      const mySlot = this.coopLocalSlot;
      const me = this.getLocalCoopActor();
      const myChar = charOverride ?? me?.char ?? this.leader;
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: mySlot, char: myChar, emote: idx });
      this.displayCoopEmote(mySlot, myChar, idx);
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, coopEmotesSent: (this.metaSave.cumulativeStats.coopEmotesSent ?? 0) + 1 },
      };
      this.syncLiveAchievements();
      return;
    }
    const safeIdx: EmoteIndex = (targetChar === 'zani' || targetChar === 'shorekeeper') ? ((idx % 4) as EmoteIndex) : idx;
    const partnerChar = this.getPartnerChar();
    const partnerIdx: EmoteIndex = (partnerChar === 'zani' || partnerChar === 'shorekeeper') ? ((idx % 4) as EmoteIndex) : idx;
    this.overheadBubbles = [
      { character: targetChar, emote: safeIdx, life: 2.3, maxLife: 2.3 },
      { character: partnerChar, emote: partnerIdx, life: 2.3, maxLife: 2.3 },
    ];
    const emMeta = EMOTE_CATALOG.find((e) => e.char === targetChar && e.index === safeIdx);
    this.banter.setEmote(targetChar, safeIdx, emMeta?.quote ?? '', 2.6, 0.8);
    this.audio.playEmote(targetChar === 'phrolova' ? 'phrolova' : 'phoebe', safeIdx);
    this.emitHud();
  }

  private spawnQuickSwapGhost(departingChar: CharacterId): void {
    const hero = this.getHeroEntity(departingChar);
    this.runQuickSwapCount++;
    if (this.runQuickSwapCount > (this.metaSave.cumulativeStats.maxRunQuickSwaps ?? 0)) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, maxRunQuickSwaps: this.runQuickSwapCount },
      };
      if (this.runQuickSwapCount === 20) this.syncLiveAchievements();
    }
    // 轻云出月 5pc: Quick-Swap Ghost grants incoming hero +25% ATK & -20% skill CD for 15s!
    if (getActiveFivePieceSonata(this.equippedEchoes) === 'moonlit_clouds') {
      this.introAtkBuffTimer = 15;
      this.introAtkBuffMult = Math.max(this.introAtkBuffMult, 1.25);
      this.sonataMoonlitCdTimer = 15;
    }
    // Allow up to 2 simultaneous Quick-Swap Ghosts on-field for true 3-hero team bursts!
    while (this.quickSwapPool.active.length >= 2) {
      this.quickSwapPool.releaseAt(0);
    }
    // Zero-Flashback Iron Rule: ALWAYS use the exact equipped skinId of the departing character!
    const skinId = this.metaSave.equippedSkins[departingChar];
    const weaponId = this.metaSave.equippedWeapons[departingChar];
    const pose: HeroActionPose =
      departingChar === 'phoebe'
        ? this.phoebeShieldTimer > 0
          ? 'shield'
          : this.phoebeActionPose !== 'idle'
            ? this.phoebeActionPose
            : 'heavy_cast'
        : departingChar === 'phrolova'
          ? this.phrolovaActionPose !== 'idle'
            ? this.phrolovaActionPose
            : 'music_slash'
          : departingChar === 'zani'
            ? this.zaniActionPose !== 'idle'
              ? this.zaniActionPose
              : 'greatsword_slash'
            : this.shorekeeperActionPose !== 'idle'
              ? this.shorekeeperActionPose
              : 'stellar_wave';
    const ghost = this.quickSwapPool.acquire();
    ghost.char = departingChar;
    ghost.skinId = skinId;
    ghost.weaponId = weaponId;
    ghost.pose = pose;
    ghost.x = hero.x;
    ghost.y = hero.y;
    ghost.facingLeft =
      departingChar === 'phoebe' ? this.phoebeFacingLeft
      : departingChar === 'phrolova' ? this.phrolovaFacingLeft
      : departingChar === 'zani' ? this.zaniFacingLeft
      : this.shorekeeperFacingLeft;
    ghost.aimAngle =
      departingChar === 'phoebe' ? this.phoebeAimAngle
      : departingChar === 'phrolova' ? this.phrolovaAimAngle
      : departingChar === 'zani' ? this.zaniAimAngle
      : this.shorekeeperAimAngle;
    ghost.skillTag =
      departingChar === 'phoebe'
        ? (this.phoebeShieldTimer > 0 ? 'shield' : 'starflare')
        : departingChar === 'phrolova'
          ? (pose === 'pierce_dash' ? 'waltz' : 'finale')
          : departingChar === 'zani'
            ? 'greatsword'
            : 'stellar_domain';
    ghost.life = 1.25;
    ghost.maxLife = 1.25;
    ghost.pulseCd = 0.16;
    ghost.pulsesLeft = 3;
    const qsMult = this.getIllusiveBonuses().quickSwapDmgMult;
    ghost.damagePerPulse = Math.round((
      departingChar === 'phoebe' ? 128
      : departingChar === 'phrolova' ? 142 + this.phrolovaAftersound * 8
      : departingChar === 'zani' ? (this.zaniBerserkSec > 0 ? 195 : 148)
      : 118
    ) * qsMult);
    ghost.haloColor = SKIN_DEFS[skinId]?.haloColor ?? '#fde047';
    this.shockwaves.push({
      x: ghost.x,
      y: ghost.y - 18,
      radius: 14,
      maxRadius: 115,
      life: 0.28,
      maxLife: 0.28,
      color: ghost.haloColor,
      lineWidth: 6,
    });
    this.style.addAction('concerto', 32);
    const charName = departingChar === 'phoebe' ? '菲比' : departingChar === 'phrolova' ? '弗洛洛' : departingChar === 'zani' ? '赞妮' : '守岸人';
    this.pushJudgment(`✦ 真·合轴残影 (${this.quickSwapPool.active.length}/2)! ${charName} 脱手留场协同!`, ghost.haloColor);
  }

  private updateQuickSwapGhosts(dt: number): void {
    const ghosts = this.quickSwapPool.active;
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      g.life -= dt;
      g.pulseCd -= dt;
      if (g.pulsesLeft > 0 && g.pulseCd <= 0) {
        g.pulsesLeft--;
        g.pulseCd = 0.3;
        const hitRadius = g.char === 'zani' ? 210 : g.char === 'phrolova' ? 190 : 178;
        if (g.char === 'phoebe') {
          this.vfx.spawnFeathers(g.x, g.y - 16, g.haloColor, 6);
          this.vfx.addSlashRibbon(g.x, g.y - 18, g.aimAngle + (2 - g.pulsesLeft) * 0.65, 1.55, 86, '#92400e', g.haloColor, 18, 0.24);
        } else if (g.char === 'phrolova') {
          this.vfx.spawnSpiderLily(g.x, g.y, 130, 0.55, '#2b0012', g.haloColor);
          this.vfx.addSlashRibbon(g.x, g.y - 18, g.aimAngle + (2 - g.pulsesLeft) * 0.8, 1.7, 94, '#180010', g.haloColor, 20, 0.26);
        } else if (g.char === 'zani') {
          this.vfx.addSlashRibbon(g.x, g.y - 18, g.aimAngle + (2 - g.pulsesLeft) * 0.85, 2.0, 118, '#7c2d12', g.haloColor, 28, 0.28);
          this.vfx.addGroundDecal('boss_crater', g.x, g.y, 92, g.haloColor, 3.2);
        } else {
          this.vfx.addSlashRibbon(g.x, g.y - 18, g.aimAngle + (2 - g.pulsesLeft) * 0.9, 1.85, 96, '#0c4a6e', g.haloColor, 20, 0.26);
          this.vfx.spawnFeathers(g.x, g.y - 16, g.haloColor, 6);
        }
        this.shockwaves.push({ x: g.x, y: g.y - 12, radius: 14, maxRadius: hitRadius, life: 0.28, maxLife: 0.28, color: g.haloColor, lineWidth: 6 });
        this.triggerNearbyInteractiveObstacles(g.x, g.y, hitRadius);
        const dmgEl: ElementType = g.char === 'phrolova' ? 'havoc' : 'spectro';
        for (const e of this.enemyHash.queryCircle(g.x, g.y, hitRadius, this.queryBuf)) {
          if (g.char === 'phoebe') this.applyFrazzle(e, 1);
          this.dealDamage(e, g.damagePerPulse, dmgEl, g.char, 28);
        }
      }
      if (g.life <= 0) {
        this.quickSwapPool.releaseAt(i);
      }
    }
  }

  private switchLeader(target: CharacterId): void {
    const prev = this.leader;
    const isConcerto = this.concerto >= 100;
    const departing = this.getActiveLeader();
    const oldPos = { x: departing.x, y: departing.y };

    // True 3-Hero Quick-Swap Ghost: leaving ANY hero mid-skill/combo/ult spawns a full-skin ghost (up to 2 on-field)!
    const departingMidAction =
      (prev === 'phoebe' && (this.phoebeActionTimer > 0.02 || this.phoebeShieldTimer > 0 || this.phoebeGliding || this.phoebeCombo > 0)) ||
      (prev === 'phrolova' && (this.phrolovaActionTimer > 0.02 || this.phrolovaWaltzCd > 6.0 || this.phrolovaCombo > 0 || this.hecatePhantom !== null)) ||
      (prev === 'zani' && (this.zaniActionTimer > 0.02 || this.zaniGuardTimer > 0 || this.zaniBerserkSec > 0 || this.zaniCombo > 0)) ||
      (prev === 'shorekeeper' && (this.shorekeeperActionTimer > 0.02 || this.shorekeeperGliding || this.shorekeeperShieldTimer > 0 || this.stellarDomain !== null || this.shorekeeperCombo > 0)) ||
      this.attackCd > 0.02;
    if (departingMidAction) {
      this.spawnQuickSwapGhost(prev);
    }

    // Action Cancel: swapping immediately cancels attack recovery & hitstun with a brief speed boost!
    this.attackCd = 0;
    this.phoebeGliding = false;
    this.shorekeeperGliding = false;
    this.leader = target;
    const entering = this.getActiveLeader();
    // Place entering hero seamlessly at the departing position so camera stays smooth across 3-hero swaps!
    entering.x = oldPos.x;
    entering.y = oldPos.y;
    entering.prevX = oldPos.x;
    entering.prevY = oldPos.y;
    entering.hitStunTimer = 0;
    entering.cancelBoostTimer = 0.28;
    // Keep new partner near active hero
    const nextPartner = this.getPartner();
    if (Math.hypot(nextPartner.x - oldPos.x, nextPartner.y - oldPos.y) > 280) {
      nextPartner.x = oldPos.x + 62;
      nextPartner.y = oldPos.y + 18;
      nextPartner.prevX = nextPartner.x;
      nextPartner.prevY = nextPartner.y;
    }

    if (this.mode === 'tutorial' && target === 'phrolova') this.tutorialPhrolovaSwitched = true;
    this.phoebeCombo = 0;
    this.phrolovaCombo = 0;
    this.zaniCombo = 0;
    this.shorekeeperCombo = 0;

    if (isConcerto) {
      this.concerto = 0;
      this.concertoSwitches++;
      this.audio.playConcertoSwitch();
      this.style.addAction('concerto', 55);
      this.camera.layeredFreeze(3);
      const introCol = target === 'phoebe' ? '#fde047' : target === 'zani' ? '#f97316' : target === 'shorekeeper' ? '#38bdf8' : '#ff2a55';
      this.camera.triggerSpeedLines(0.7, introCol);
      const active5 = getActiveFivePieceSonata(this.equippedEchoes);
      if (active5 === 'moonlit_clouds') {
        this.introAtkBuffTimer = 15;
        this.introAtkBuffMult = Math.max(this.introAtkBuffMult, 1.25);
        this.sonataMoonlitCdTimer = 15;
      }
      if (this.getMetaphorLv('concerto_rush') > 0) this.hp = Math.min(this.maxHp, this.hp + 14);

      // Shorekeeper 3-Stage Stellar Domain Auto-Evolution on EVERY Concerto Intro Skill (+ S6 2nd Revive Charge!)
      if (this.stellarDomain && this.stellarDomain.stage < 3) {
        this.stellarDomain.stage = (this.stellarDomain.stage + 1) as 2 | 3;
        const maxDur = this.getEffectiveChain('shorekeeper') >= 1 ? 24 : 18;
        this.stellarDomain.life = Math.min(maxDur, this.stellarDomain.life + 3.5);
        const skS6 = this.getEffectiveChain('shorekeeper') >= 6;
        if (this.stellarDomain.stage === 3 && skS6) {
          this.shorekeeperReviveCharges = Math.max(this.shorekeeperReviveCharges, 2);
        }
        const stageName =
          this.stellarDomain.stage === 3
            ? skS6
              ? '终极星域·S6!! (暴伤+130% · 双重免死!)'
              : '终极星域!! (暴击+32% 暴伤+80%)'
            : '解构星域! (暴击+22% 暴伤+50%)';
        this.shockwaves.push({ x: this.stellarDomain.x, y: this.stellarDomain.y, radius: 32, maxRadius: this.stellarDomain.radius, life: 0.55, maxLife: 0.55, color: this.stellarDomain.stage === 3 ? '#fde047' : '#818cf8', lineWidth: 12 });
        this.pushJudgment(`🦋 星域进化 → ${stageName}`, this.stellarDomain.stage === 3 ? '#fde047' : '#818cf8');
      }

      // Outro skill of departing character!
      if (prev === 'phoebe') {
        this.shockwaves.push({ x: oldPos.x, y: oldPos.y, radius: 18, maxRadius: 240, life: 0.4, maxLife: 0.4, color: '#fde047', lineWidth: 9 });
        for (const e of this.enemyHash.queryCircle(oldPos.x, oldPos.y, 240, this.queryBuf)) {
          this.applyFrazzle(e, 3);
          this.dealDamage(e, 140, 'spectro', 'phoebe', 45);
        }
      } else if (prev === 'phrolova') {
        this.shockwaves.push({ x: oldPos.x, y: oldPos.y, radius: 18, maxRadius: 250, life: 0.4, maxLife: 0.4, color: '#e11d48', lineWidth: 9 });
        for (const e of this.enemyHash.queryCircle(oldPos.x, oldPos.y, 250, this.queryBuf)) {
          this.dealDamage(e, active5 === 'sun_sinking_eclipse' ? 320 : 165, 'havoc', 'phrolova', 55);
        }
      } else if (prev === 'zani') {
        this.shockwaves.push({ x: oldPos.x, y: oldPos.y, radius: 18, maxRadius: 250, life: 0.4, maxLife: 0.4, color: '#f97316', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(oldPos.x, oldPos.y, 250, this.queryBuf)) {
          this.dealDamage(e, 185, 'spectro', 'zani', 65);
        }
      } else {
        if (!this.modeCtrl.hasCrisis('no_skewer')) this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.12));
        this.spawnShorekeeperButterflies(oldPos.x, oldPos.y, 3);
      }

      // Aerial Intro Skill: incoming hero dives onto nearest target with sky-column AoE & toughness break!
      const introTarget = this.boss ?? this.findNearestEnemy(oldPos.x, oldPos.y, 380);
      const landX = introTarget ? clamp(introTarget.x - 24, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW) : oldPos.x;
      const landY = introTarget ? clamp(introTarget.y + 12, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH) : oldPos.y;
      entering.x = landX;
      entering.y = landY;
      entering.airHeight = 135;
      entering.airVelZ = -580;
      entering.plunging = false;
      entering.invulnTimer = Math.max(entering.invulnTimer, 0.55);
      this.triggerNearbyInteractiveObstacles(landX, landY, 210);

      if (target === 'phoebe') {
        this.setPhoebePose('heavy_cast', 0.48);
        // Phoebe S1: Intro immediately refills +50% Prayer & +30 Fervor!
        if (this.getEffectiveChain('phoebe') >= 1) {
          this.phoebePrayer = Math.min(100, this.phoebePrayer + 50);
          this.phoebeFervor = Math.min(120, this.phoebeFervor + 30);
        }
        this.spawnMirrorRing(landX, landY);
        this.vfx.pillars.push({ x: landX, y: landY, width: 42, height: 420, colorKey: 'gold', color: '#fde047', life: 0.45, maxLife: 0.45, delay: 0 });
        this.vfx.spawnFeathers(landX, landY - 30, '#fde047', 14);
        for (const e of this.enemyHash.queryCircle(landX, landY, 210, this.queryBuf)) {
          this.applyFrazzle(e, 3);
          this.dealDamage(e, 225, 'spectro', 'phoebe', 75);
        }
        this.concertoSplash = { enteringChar: 'phoebe', title: '变奏入场 · 圣光天降!', line: BANTER_LINES.switchToPhoebe[0].phoebe, ttl: 0.85, maxTtl: 0.85 };
        this.banter.triggerPair(1, 0, BANTER_LINES.switchToPhoebe[0], 2.8, 0.8);
      } else if (target === 'phrolova') {
        this.setPhrolovaPose('pierce_dash', 0.48);
        this.phrolovaReincarnation = true;
        this.addPhrolovaNote('string');
        this.addPhrolovaNote('vocal');
        this.vfx.spawnSpiderLily(landX, landY, 215, 0.78, '#2b0012', '#ff2a55');
        this.vfx.addSlashRibbon(landX, landY - 22, 0, Math.PI * 1.6, 110, '#180010', '#ff2a55', 26, 0.34);
        for (const e of this.enemyHash.queryCircle(landX, landY, 210, this.queryBuf)) {
          this.dealDamage(e, 240 + this.phrolovaAftersound * 12, 'havoc', 'phrolova', 82);
        }
        this.concertoSplash = { enteringChar: 'phrolova', title: '变奏入场 · 绯红突袭!', line: BANTER_LINES.switchToPhrolova[0].phrolova, ttl: 0.85, maxTtl: 0.85 };
        this.banter.triggerPair(0, 2, BANTER_LINES.switchToPhrolova[0], 2.8, 0.8);
      } else if (target === 'zani') {
        this.setZaniPose('plunge_slam', 0.52);
        this.zaniBlaze = clamp(this.zaniBlaze + 35, 0, 100);
        this.vfx.addGroundDecal('boss_crater', landX, landY, 132, '#f97316', 4.0);
        this.shockwaves.push({ x: landX, y: landY, radius: 20, maxRadius: 235, life: 0.42, maxLife: 0.42, color: '#f97316', lineWidth: 11 });
        for (const e of this.enemyHash.queryCircle(landX, landY, 235, this.queryBuf)) {
          this.dealDamage(e, 265, 'spectro', 'zani', 95);
        }
        this.concertoSplash = { enteringChar: 'zani', title: '变奏入场 · 炽焰盾砸!', line: '加班开始——这波我来接手！', ttl: 0.85, maxTtl: 0.85 };
        this.banter.setEmote('zani', 1, '加班开始——这波我来接手！', 2.8, 0.8);
      } else {
        this.setShorekeeperPose('intro_plunge', 0.52);
        if (!this.modeCtrl.hasCrisis('no_skewer')) this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.14));
        this.shockwaves.push({ x: landX, y: landY, radius: 20, maxRadius: 235, life: 0.45, maxLife: 0.45, color: '#38bdf8', lineWidth: 10 });
        this.particles.burst(landX, landY - 20, 20, { colors: ['#38bdf8', '#e0f2fe', '#818cf8'], shape: 'star', speedMax: 280 });
        for (const e of this.enemyHash.queryCircle(landX, landY, 235, this.queryBuf)) {
          this.dealDamage(e, 230, 'spectro', 'shorekeeper', 82);
        }
        this.concertoSplash = { enteringChar: 'shorekeeper', title: '变奏入场 · 星蝶降临!', line: '群星指引着我们，由我守护大家！', ttl: 0.85, maxTtl: 0.85 };
        this.banter.setEmote('shorekeeper', 0, '群星指引着我们，由我守护大家！', 2.8, 0.8);
      }
    } else if (!departingMidAction) {
      const n = target === 'phoebe' ? '菲比 (衍射)' : target === 'phrolova' ? '弗洛洛 (湮灭)' : target === 'zani' ? '赞妮 (炽焰盾剑)' : '守岸人 (终极星域)';
      const c = target === 'phoebe' ? '#fde047' : target === 'zani' ? '#f97316' : target === 'shorekeeper' ? '#38bdf8' : '#fb7185';
      this.pushJudgment(`切换至 ${n}`, c);
    }
    this.emitHud();
  }

  private spawnShorekeeperButterflies(x: number, y: number, count: number): void {
    const col = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.timeSec;
      this.spawnProjectile({
        owner: 'shorekeeper',
        kind: 'star_butterfly',
        element: 'spectro',
        x: x + Math.cos(a) * 28,
        y: y - 20 + Math.sin(a) * 28,
        vx: Math.cos(a) * 440,
        vy: Math.sin(a) * 440,
        radius: 13,
        damage: 118,
        vibDamage: 26,
        critChance: this.getEchoStats().critRate,
        pierce: 1,
        bouncesLeft: 0,
        life: 2.3,
        maxLife: 2.3,
        rot: a,
        rotSpeed: 0,
        color: col,
        homing: true,
      });
    }
  }

  private updateLeaderMovement(hero: CharacterEntity, dt: number, mx: number, my: number, dodgePressed: boolean, glideActive: boolean): void {
    if (hero.invulnTimer > 0) hero.invulnTimer -= dt;
    if (hero.hitFlash > 0) hero.hitFlash -= dt;
    if (hero.hitStunTimer > 0) hero.hitStunTimer = Math.max(0, hero.hitStunTimer - dt);
    if (hero.cancelBoostTimer > 0) hero.cancelBoostTimer = Math.max(0, hero.cancelBoostTimer - dt);
    if (hero.portalCd > 0) hero.portalCd = Math.max(0, hero.portalCd - dt);
    if (hero.dodgeCooldown > 0) hero.dodgeCooldown -= dt;
    for (let i = hero.afterimages.length - 1; i >= 0; i--) {
      hero.afterimages[i].life -= dt * 3.5;
      if (hero.afterimages[i].life <= 0) hero.afterimages.splice(i, 1);
    }

    const onPad = this.picnicPads.some((p) => Math.abs(hero.x - p.x) < p.w * 0.5 && Math.abs(hero.y - p.y) < p.h * 0.5);
    const inTimeStasis =
      !this.phoebeGliding &&
      !this.shorekeeperGliding &&
      this.groundZones.some((z) => z.owner === 'enemy' && (z.kind === 'time_stasis' || z.kind === 'ice_slow') && Math.hypot(hero.x - z.x, hero.y - z.y) < z.radius);
    const stasisMult = inTimeStasis ? (this.modeCtrl.hasCrisis('jue_chronos_storm') ? 0.38 : 0.52) : 1;
    const cancelMult = hero.cancelBoostTimer > 0 ? 1.24 : 1;
    const illuSpd = this.mode === 'illusive' ? this.getIllusiveBonuses().moveSpeedMult : 1;
    const spd = 278 * (1 + this.style.getTier().speedBonus + this.metaSave.upgrades.moveSpeed * 0.05) * (onPad ? 1.28 : 1) * cancelMult * stasisMult * illuSpd;

    // Phoebe Broom-Staff Glide OR Shorekeeper 【化蝶穿梭】 Collision-Free Butterfly Phase Glide!
    const canPhoebeGlide = hero.id === 'phoebe' && glideActive && this.phoebeStamina > 2;
    const canSkGlide = hero.id === 'shorekeeper' && glideActive && this.shorekeeperStamina > 2;
    this.phoebeGliding = canPhoebeGlide;
    this.shorekeeperGliding = canSkGlide;
    if (canPhoebeGlide) {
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
    if (canSkGlide) {
      this.shorekeeperStamina = Math.max(0, this.shorekeeperStamina - dt * 28);
      if (Math.random() < 0.55) {
        const skCol = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
        this.particles.emit({
          x: hero.x + (Math.random() - 0.5) * 22,
          y: hero.y - 12 + (Math.random() - 0.5) * 16,
          vx: -hero.vx * 0.18 + (Math.random() - 0.5) * 30,
          vy: -20 + (Math.random() - 0.5) * 26,
          size: 6 + Math.random() * 4,
          endSize: 0.5,
          color: Math.random() < 0.5 ? skCol : '#e0f2fe',
          alpha: 0.92,
          maxLife: 0.48,
          rotation: Math.random() * 6,
          rotSpeed: 5,
          gravity: -12,
          drag: 0.94,
          shape: 'petal',
        });
      }
      // Shorekeeper S3: Butterfly Glide continuously heals squad & recharges Concerto / Dual Energy!
      if (this.getEffectiveChain('shorekeeper') >= 3) {
        this.skS3GlideHealTick -= dt;
        if (this.skS3GlideHealTick <= 0) {
          this.skS3GlideHealTick = 0.5;
          if (!this.modeCtrl.hasCrisis('no_skewer')) {
            const hAmt = Math.max(2, Math.round(this.maxHp * 0.03));
            this.hp = Math.min(this.maxHp, this.hp + hAmt);
          }
          this.addConcerto(7);
          this.dualUltCharge = clamp(this.dualUltCharge + 5, 0, 100);
        }
      }
    } else {
      this.shorekeeperStamina = Math.min(100, this.shorekeeperStamina + dt * 26);
    }

    if (dodgePressed && hero.dodgeCooldown <= 0) {
      // Action Cancel: Dodge immediately cuts attack/heavy recovery & hitstun!
      this.attackCd = 0;
      hero.hitStunTimer = 0;
      hero.cancelBoostTimer = 0.24;
      hero.dodgeTimer = 0.2;
      hero.dodgeCooldown = this.modeCtrl.hasCrisis('dodge_slow_cd') ? 0.65 * 1.4 : 0.65;
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.26);
      hero.dodgeDirX = mx !== 0 || my !== 0 ? mx : 1;
      hero.dodgeDirY = mx !== 0 || my !== 0 ? my : 0;
      this.audio.playDash();

      // Terrain-aware dash kickup (grass blades / snow spray / Tethys stardust!)
      const activeSurface = resolveActiveMapTheme(this.selectedMapId, this.biomeStage).surface;
      this.particles.emitSurfaceKickup(hero.x, hero.y, Math.atan2(hero.dodgeDirY, hero.dodgeDirX), activeSurface, 6);

      // Inside Tethys Low-Gravity Star Leap Zone, Dodge gives a crisp aerial Star-Hop!
      if (this.isInLowGravZone(hero.x, hero.y) && hero.airHeight < 18) {
        hero.airHeight = 26;
        hero.airVelZ = 430;
        this.pushJudgment('✦ 低重力星跃! 空中左键下落猛击!', '#7dd3fc');
      }

      // Check Perfect Dodge Slow-Mo Time Freeze (last 190ms before impact)!
      const threatNear =
        this.projectiles.some((p) => p.owner === 'enemy' && Math.hypot(p.x - hero.x, p.y - hero.y) < 86) ||
        this.enemies.some((e) => (e.parryWindowTimer > 0 && e.parryWindowTimer <= DODGE_WINDOW_SEC + 0.08 && Math.hypot(e.x - hero.x, e.y - hero.y) < 160)) ||
        (this.boss !== null && this.boss.parryWindowTimer > 0 && Math.hypot(this.boss.x - hero.x, this.boss.y - hero.y) < 200);

      if (threatNear) {
        this.perfectDodges++;
        this.dualUltCharge = clamp(this.dualUltCharge + 12, 0, 100);
        if (hero.id === 'phrolova') this.setPhrolovaPose('dodge', 0.42);
        const freezeDur = this.getMetaphorLv('long_witchtime') > 0 ? 1.2 : 0.6;
        this.timeFreezeTimer = freezeDur;
        this.dodgeCounterTimer = 1.2;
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
        this.pushJudgment('极限闪避! 1.2s 内左键闪避反击!', '#7dd3fc');
        const dmLv = this.getIllusiveBonuses().dodgeMirageLv;
        if (dmLv > 0) {
          this.hp = Math.min(this.maxHp, this.hp + 12 * dmLv);
          for (let b = 0; b < 4; b++) {
            const ba = (b * Math.PI) / 2 + 0.4;
            this.spawnProjectile({ owner: this.leader, kind: 'star_wave', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(ba) * 520, vy: Math.sin(ba) * 520, radius: 14, damage: 135 * dmLv, vibDamage: 28, critChance: this.getEchoStats().critRate, pierce: 2, bouncesLeft: 0, life: 1.5, maxLife: 1.5, rot: ba, rotSpeed: 4, color: '#7dd3fc', homing: true });
          }
        }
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
    } else if (this.phoebeGliding || this.shorekeeperGliding) {
      const gx = mx !== 0 || my !== 0 ? mx : hero.dodgeDirX;
      const gy = mx !== 0 || my !== 0 ? my : hero.dodgeDirY;
      const gMult = this.shorekeeperGliding ? 1.78 : 1.68;
      hero.vx += (gx * spd * gMult - hero.vx) * Math.min(1, dt * 11);
      hero.vy += (gy * spd * gMult - hero.vy) * Math.min(1, dt * 11);
    } else {
      hero.vx += (mx * spd - hero.vx) * Math.min(1, dt * 14);
      hero.vy += (my * spd - hero.vy) * Math.min(1, dt * 14);
    }
    const prevX = hero.x;
    const prevY = hero.y;
    hero.x += hero.vx * dt;
    hero.y += hero.vy * dt;

    // VFX 4.0 Terrain kickup & pooled Snow/Starfield footprints!
    const moved = Math.hypot(hero.x - prevX, hero.y - prevY);
    if (moved > 0.25 && hero.airHeight < 6) {
      const surface = resolveActiveMapTheme(this.selectedMapId, this.biomeStage).surface;
      if (this.phoebeGliding || hero.dodgeTimer > 0) {
        this.surfaceKickupCd -= dt;
        if (this.surfaceKickupCd <= 0) {
          this.surfaceKickupCd = 0.085;
          this.particles.emitSurfaceKickup(hero.x, hero.y, Math.atan2(hero.vy, hero.vx), surface, 2);
        }
      }
      if (surface === 'snow' || surface === 'starfield') {
        hero.footprintDist += moved;
        if (hero.footprintDist >= 40) {
          hero.footprintDist = 0;
          hero.footprintStep = (hero.footprintStep + 1) % 2;
          const moveAng = Math.atan2(hero.vy, hero.vx);
          const side = hero.footprintStep === 0 ? -7 : 7;
          const fx = hero.x - Math.sin(moveAng) * side;
          const fy = hero.y + Math.cos(moveAng) * side;
          this.vfx.addFootprint(fx, fy, moveAng, 6, surface === 'starfield', surface === 'snow' ? 4.4 : 2.2);
        }
      }
    }
  }

  private isInLowGravZone(x: number, y: number): boolean {
    for (const z of this.lowGravZones) {
      if (Math.hypot(x - z.x, y - z.y) <= z.radius) return true;
    }
    return false;
  }

  private updateAirbornePhysics(hero: CharacterEntity, dt: number, coopActor?: CoopCombatantState): void {
    if (hero.airHeight <= 0 && hero.airVelZ <= 0 && !hero.plunging) return;
    const inLowGrav = this.isInLowGravZone(hero.x, hero.y);
    const grav = hero.plunging ? 2600 : inLowGrav ? 600 : 1380;
    hero.airVelZ -= grav * dt;
    hero.airHeight += hero.airVelZ * dt;
    if (hero.airHeight <= 0) {
      hero.airHeight = 0;
      hero.airVelZ = 0;
      if (hero.plunging) {
        hero.plunging = false;
        this.executePlungeSlamImpact(hero, coopActor);
      }
    }
  }

  private startPlungeSlam(hero: CharacterEntity, coopActor?: CoopCombatantState): void {
    if (hero.airHeight <= 18 || hero.plunging) return;
    hero.plunging = true;
    hero.airVelZ = -1520;
    hero.invulnTimer = Math.max(hero.invulnTimer, 0.4);
    if (coopActor) {
      const cp: HeroActionPose =
        coopActor.char === 'phoebe' ? 'heavy_cast'
        : coopActor.char === 'zani' ? 'plunge_slam'
        : coopActor.char === 'shorekeeper' ? 'intro_plunge'
        : 'music_slash';
      this.setCoopPose(coopActor, cp, 0.45);
    } else if (hero.id === 'phoebe') {
      this.setPhoebePose('heavy_cast', 0.45);
    } else if (hero.id === 'zani') {
      this.setZaniPose('plunge_slam', 0.48);
    } else if (hero.id === 'shorekeeper') {
      this.setShorekeeperPose('intro_plunge', 0.48);
    } else {
      this.setPhrolovaPose('music_slash', 0.45);
    }
    this.audio.playDash();
    const slCol = hero.id === 'phoebe' ? '#fde047' : hero.id === 'zani' ? '#f97316' : hero.id === 'shorekeeper' ? '#38bdf8' : '#ff2a55';
    this.camera.triggerSpeedLines(0.75, slCol);
  }

  private executePlungeSlamImpact(hero: CharacterEntity, coopActor?: CoopCombatantState): void {
    const cid = coopActor ? coopActor.char : hero.id;
    const col = cid === 'phoebe' ? '#fde047' : cid === 'zani' ? '#f97316' : cid === 'shorekeeper' ? '#38bdf8' : '#ff2a55';
    const el: ElementType = cid === 'phrolova' ? 'havoc' : 'spectro';
    const dmg = cid === 'zani' ? 415 : 360;
    const vib = cid === 'zani' ? 148 : 118;
    this.camera.layeredFreeze(4);
    this.camera.triggerImpactFrame('gold_crimson', 2);
    this.camera.triggerChromatic(11, 0.32);
    this.camera.punchZoom(0.08, 0.36);
    this.camera.addShake(16);
    this.audio.playStaggerBreak();
    this.vfx.addGroundDecal(cid === 'phoebe' || cid === 'shorekeeper' ? 'glass_crack' : 'boss_crater', hero.x, hero.y, 138, col, 4.4);
    this.shockwaves.push({ x: hero.x, y: hero.y, radius: 20, maxRadius: 265, life: 0.44, maxLife: 0.44, color: col, lineWidth: 12 });
    this.particles.burst(hero.x, hero.y, 22, { colors: [col, '#ffffff', '#7dd3fc'], shape: 'star', speedMax: 340 });
    this.triggerNearbyInteractiveObstacles(hero.x, hero.y, 250);
    for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 265, this.queryBuf)) {
      if (cid === 'phoebe') this.applyFrazzle(e, 3);
      if (coopActor) this.dealCoopDamage(coopActor, e, dmg, el, vib);
      else this.dealDamage(e, dmg, el, cid, vib);
      this.particles.burstDirectional(e.x, e.y - 18, Math.atan2(e.y - hero.y, e.x - hero.x), 8, [col, '#ffffff']);
    }
    this.style.addAction('heavy', 70);
    if (coopActor) {
      coopActor.dualCharge = clamp(coopActor.dualCharge + 14, 0, 100);
      this.emitCoopVfx({ actor: coopActor.slot, kind: 'plunge_slam', x: hero.x, y: hero.y, color: col });
      this.emitCoopVfx({ actor: coopActor.slot, kind: 'judgment', x: hero.x, y: hero.y, text: '💥 滞空下落猛击!!', color: col });
    } else {
      this.addConcerto(18);
      this.pushJudgment('💥 滞空下落猛击!!', col);
    }
  }

  private detonateFireworkBarrel(ob: ArenaObstacle): void {
    ob.broken = true;
    ob.fuseTimer = 0;
    ob.respawnTimer = 22;
    this.camera.layeredFreeze(3);
    this.camera.addShake(15);
    this.camera.triggerChromatic(9, 0.28);
    this.audio.playStaggerBreak();
    this.vfx.addGroundDecal('boss_crater', ob.x, ob.y, 130, '#fb923c', 4.5);
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 18, maxRadius: 270, life: 0.48, maxLife: 0.48, color: '#fde047', lineWidth: 12 });
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 14, maxRadius: 210, life: 0.36, maxLife: 0.36, color: '#f43f5e', lineWidth: 8 });
    this.particles.burst(ob.x, ob.y - 14, 30, { colors: ['#fde047', '#fb7185', '#38bdf8', '#c084fc', '#4ade80'], shape: 'star', speedMax: 380 });
    this.lastHitSourceTag = 'firework';
    for (const e of this.enemyHash.queryCircle(ob.x, ob.y, 270, this.queryBuf)) {
      e.freezeTimer = Math.max(e.freezeTimer, 2.5);
      this.dealDamage(e, 380, 'spectro', 'reaction', 160);
    }
    this.lastHitSourceTag = 'normal';
    this.style.addAction('heavy', 54);
    this.pushJudgment('🎆 烟花桶大爆!! 眩晕周围敌人 2.5s!', '#fde047');
    if (this.coopActive && this.coopRole === 'host') {
      this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'firework_boom', x: ob.x, y: ob.y } });
    }
  }

  private shatterIcePillar(ob: ArenaObstacle): void {
    ob.broken = true;
    ob.fuseTimer = 0;
    ob.respawnTimer = 24;
    this.camera.layeredFreeze(3);
    this.camera.addShake(12);
    this.camera.triggerChromatic(8, 0.25);
    this.audio.playMirrorRing();
    this.vfx.addGroundDecal('glass_crack', ob.x, ob.y, 136, '#7dd3fc', 4.6);
    this.shockwaves.push({ x: ob.x, y: ob.y, radius: 18, maxRadius: 275, life: 0.45, maxLife: 0.45, color: '#38bdf8', lineWidth: 11 });
    this.particles.burst(ob.x, ob.y - 16, 26, { colors: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#ffffff'], shape: 'spark', speedMax: 340 });
    for (const e of this.enemyHash.queryCircle(ob.x, ob.y, 275, this.queryBuf)) {
      e.freezeTimer = Math.max(e.freezeTimer, 3.0);
      this.dealDamage(e, 220, 'spectro', 'reaction', 95);
    }
    this.style.addAction('heavy', 48);
    this.pushJudgment('❄ 寒冰柱碎裂!! 冻结敌人 3.0s!', '#7dd3fc');
    if (this.coopActive && this.coopRole === 'host') {
      this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'ice_shatter', x: ob.x, y: ob.y } });
    }
  }

  private triggerNearbyInteractiveObstacles(x: number, y: number, radius: number): void {
    for (const ob of this.obstacles) {
      if (ob.broken) continue;
      if (this.selectedMapId === 'classic_auto' && ob.minStage > this.biomeStage) continue;
      if (Math.hypot(ob.x - x, ob.y - y) > radius + ob.radius) continue;
      if (ob.kind === 'firework_barrel' && ob.fuseTimer <= 0) {
        ob.fuseTimer = 0.35;
        this.pushJudgment('🎆 烟花桶引信点燃! 0.35s!', '#fb923c');
      } else if (ob.kind === 'ice_pillar') {
        this.shatterIcePillar(ob);
      } else if (ob.kind === 'crystal_barrel' && ob.fuseTimer <= 0) {
        ob.fuseTimer = 0.5;
        this.pushJudgment('共鸣晶桶引信点燃! 0.5s!', '#fb923c');
      }
    }
  }

  private updateBattlefieldInteractables(dt: number, hero: CharacterEntity, coopActor?: CoopCombatantState): void {
    // 1. Firework Barrel fuses & respawns for Firework Barrels / Ice Pillars
    for (const ob of this.obstacles) {
      if (ob.broken) {
        if (ob.respawnTimer && ob.respawnTimer > 0) {
          ob.respawnTimer -= dt;
          if (ob.respawnTimer <= 0) {
            ob.broken = false;
            ob.respawnTimer = 0;
          }
        }
        continue;
      }
      if (ob.kind === 'firework_barrel' && ob.fuseTimer > 0) {
        ob.fuseTimer -= dt;
        if (ob.fuseTimer <= 0) this.detonateFireworkBarrel(ob);
      }
    }

    // 2. Carnival Jump Pads -> high-arc launch into Plunge Slam!
    for (const pad of this.jumpPads) {
      if (pad.pulseCd > 0) pad.pulseCd = Math.max(0, pad.pulseCd - dt);
      if (pad.pulseCd <= 0 && hero.airHeight < 14 && Math.hypot(hero.x - pad.x, hero.y - pad.y) <= pad.radius + 12) {
        pad.pulseCd = 1.6;
        hero.airHeight = 20;
        hero.airVelZ = 790;
        hero.invulnTimer = Math.max(hero.invulnTimer, 0.65);
        this.audio.playDash();
        this.shockwaves.push({ x: pad.x, y: pad.y, radius: 14, maxRadius: 92, life: 0.3, maxLife: 0.3, color: '#38bdf8', lineWidth: 7 });
        this.particles.burst(pad.x, pad.y, 14, { colors: ['#38bdf8', '#fde047', '#ffffff'], shape: 'star', speedMax: 240 });
        if (coopActor) {
          this.emitCoopVfx({ actor: coopActor.slot, kind: 'shockwave', x: pad.x, y: pad.y, radius: 92, color: '#38bdf8', width: 7 });
        } else {
          this.pushJudgment('🛫 弹射跳板升空! 空中左键下落猛击!', '#7dd3fc');
        }
      }
    }

    // 3. Black Shores Bi-Directional Data Portals (4s cooldown!)
    if (hero.portalCd <= 0) {
      for (const p of this.dataPortals) {
        if (Math.hypot(hero.x - p.x, hero.y - p.y) <= p.radius + 10) {
          const dest = this.dataPortals.find((o) => o.id === p.pairId);
          if (dest) {
            const ox = p.x;
            const oy = p.y;
            hero.x = dest.x;
            hero.y = dest.y;
            hero.prevX = dest.x;
            hero.prevY = dest.y;
            hero.portalCd = 4.0;
            hero.invulnTimer = Math.max(hero.invulnTimer, 0.45);
            this.audio.playMirrorRing();
            this.shockwaves.push({ x: ox, y: oy, radius: 12, maxRadius: 110, life: 0.32, maxLife: 0.32, color: p.color, lineWidth: 8 });
            this.shockwaves.push({ x: dest.x, y: dest.y, radius: 12, maxRadius: 125, life: 0.36, maxLife: 0.36, color: dest.color, lineWidth: 9 });
            this.particles.burst(dest.x, dest.y - 16, 18, { colors: [dest.color, '#ffffff', '#e0f2fe'], shape: 'star', speedMax: 260 });
            if (coopActor) {
              this.emitCoopVfx({ actor: coopActor.slot, kind: 'portal_warp', x: dest.x, y: dest.y, color: dest.color });
            } else {
              this.camera.triggerSpeedLines(0.6, dest.color);
              this.pushJudgment('🌀 泰缇斯数据跃迁! (4s冷却)', dest.color);
            }
          }
          break;
        }
      }
    }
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
        if (this.leader === 'phoebe') {
          this.triggerStarlightSwordRain(hero.x, hero.y);
        } else {
          this.camera.triggerImpactFrame('bw', 2);
          this.camera.triggerChromatic(11, 0.34);
          this.camera.addShake(18);
          this.camera.punchZoom(0.1, 0.45);
          this.vfx.addGroundDecal('boss_crater', hero.x, hero.y, 120, '#ff2a55', 4.5);
          this.shockwaves.push({ x: hero.x, y: hero.y, radius: 22, maxRadius: 280, life: 0.45, maxLife: 0.45, color: '#fde047', lineWidth: 12 });
          this.particles.burst(hero.x, hero.y, 20, { colors: ['#fde047', '#38bdf8', '#ffffff'], shape: 'star', speedMax: 320 });
          for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 280, this.queryBuf)) {
            this.dealDamage(e, 520, 'havoc', 'phrolova', 140);
          }
          this.audio.playStaggerBreak();
          this.style.addAction('heavy', 78);
          this.pushJudgment('钩锁下落猛击!!', '#fde047');
        }
      } else {
        // Anchor Grapple releases with aerial hang-time so player can trigger Plunge Slam mid-air!
        hero.airHeight = 56;
        hero.airVelZ = 340;
      }
    } else {
      hero.x += (dx / dist) * step;
      hero.y += (dy / dist) * step;
    }
  }

  // --- Phoebe & Phrolova Prototype Kits ---

  private spawnMirrorRing(x: number, y: number): void {
    const r = MIRROR_RING_RADIUS + this.getMetaphorLv('twin_mirror') * 45;
    const s6Ring = this.getEffectiveChain('phoebe') >= 6 ? 1 : 0;
    const maxRings = Math.min(5, 1 + s6Ring + this.getMetaphorLv('triple_prism') * 2 + this.getIllusiveBonuses().phoebeExtraRings);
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
    const cdMult = this.sonataMoonlitCdTimer > 0 ? 0.8 : 1.0;
    if (this.leader === 'zani') {
      // Zani E: 【过载 · 光噪引爆】 — S3 expands radius +50% (245->368) & detonation +30%!
      if (this.zaniSkillCd > 0) return;
      this.zaniSkillCd = 5.5 * cdMult;
      const zaniS3 = this.getEffectiveChain('zani') >= 3;
      const blastR = zaniS3 ? 368 : 245;
      const ang = Math.atan2(my - this.zani.y, mx - this.zani.x);
      this.zaniAimAngle = ang;
      this.zaniWeaponSwing = 1.0;
      this.setZaniPose('plunge_slam', 0.56);
      const cx = this.zani.x + Math.cos(ang) * 95;
      const cy = this.zani.y + Math.sin(ang) * 95;
      const col = SKIN_DEFS[this.metaSave.equippedSkins.zani]?.haloColor ?? '#f97316';
      this.audio.playStaggerBreak();
      this.vfx.addGroundDecal('boss_crater', cx, cy, zaniS3 ? 210 : 148, col, 4.2);
      this.shockwaves.push({ x: cx, y: cy, radius: 22, maxRadius: blastR, life: 0.44, maxLife: 0.44, color: col, lineWidth: 12 });
      this.particles.burst(cx, cy - 16, 22, { colors: [col, '#fde047', '#ef4444', '#ffffff'], shape: 'flame', speedMax: 340 });
      this.triggerNearbyInteractiveObstacles(cx, cy, blastR);
      let detonatedStacks = 0;
      for (const e of this.enemyHash.queryCircle(cx, cy, blastR, this.queryBuf)) {
        const stacks = e.frazzleStacks;
        if (stacks > 0) {
          detonatedStacks += stacks;
          e.frazzleStacks = 0;
          this.dealDamage(e, (190 + stacks * 125) * (zaniS3 ? 2.6 : 2.0), 'spectro', 'zani', 120);
          this.vfx.pillars.push({ x: e.x, y: e.y, width: 38, height: 390, colorKey: 'orange', color: '#fb923c', life: 0.44, maxLife: 0.44, delay: 0 });
        } else {
          this.dealDamage(e, 195, 'spectro', 'zani', 72);
        }
      }
      if (detonatedStacks > 0) {
        if (getActiveFivePieceSonata(this.equippedEchoes) === 'celestial_light') this.sonataCelestialTimer = 10.0;
        this.zaniBlaze = clamp(this.zaniBlaze + 40, 0, 100);
        this.zaniLibCd = Math.max(0, this.zaniLibCd - 4.0);
        this.addConcerto(28);
        this.camera.layeredFreeze(4);
        this.camera.triggerImpactFrame('gold_crimson', 2);
        this.camera.addShake(15);
        this.banter.setEmote('zani', 3, '菲比的光噪引爆得真痛快！', 2.4, 0.5);
        this.pushJudgment(`🔥 过载光噪引爆${zaniS3 ? '·S3扩域' : ''} ×${detonatedStacks}! 双倍烈焰伤害 + 共鸣大回能!!`, '#fde047');
      } else {
        this.zaniBlaze = clamp(this.zaniBlaze + 20, 0, 100);
        this.addConcerto(16);
        this.camera.addShake(9);
        this.pushJudgment('🔥 过载重击! (命中菲比光噪触发双倍引爆!)', col);
      }
      this.style.addAction('heavy', 54);
      return;
    }
    if (this.leader === 'shorekeeper') {
      // Shorekeeper E: 【星蝶协奏】 — S2 +25% heal, S5 +2 extra homing butterflies!
      if (this.shorekeeperSkillCd > 0) return;
      this.shorekeeperSkillCd = 7.5 * cdMult;
      const skChain = this.getEffectiveChain('shorekeeper');
      this.shorekeeperAimAngle = Math.atan2(my - this.shorekeeper.y, mx - this.shorekeeper.x);
      this.shorekeeperWeaponSwing = 1.0;
      this.setShorekeeperPose('stellar_wave', 0.52);
      this.audio.playMirrorRing();
      const col = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
      this.spawnShorekeeperButterflies(this.shorekeeper.x, this.shorekeeper.y, skChain >= 5 ? 7 : 5);
      const wepR = this.getWeaponRefine('shorekeeper', 'stellar_symphony');
      const healPct = (0.24 + (wepR > 0 ? 0.06 + wepR * 0.02 : 0)) * (skChain >= 2 ? 1.25 : 1.0);
      if (!this.modeCtrl.hasCrisis('no_skewer')) {
        const healAmt = Math.round(this.maxHp * healPct);
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.particles.spawnDamage(this.shorekeeper.x, this.shorekeeper.y - 68, `+${healAmt} HP`, { color: '#4ade80', size: 20 });
      }
      this.shockwaves.push({ x: this.shorekeeper.x, y: this.shorekeeper.y - 16, radius: 18, maxRadius: 210, life: 0.42, maxLife: 0.42, color: col, lineWidth: 9 });
      this.vfx.spawnFeathers(this.shorekeeper.x, this.shorekeeper.y - 24, col, 14);
      this.addConcerto(20);
      this.style.addAction('echo', 44);
      this.pushJudgment(skChain >= 5 ? '🦋 星蝶协奏·S5! 7只追踪星蝶 + 强化群疗!' : '🦋 星蝶协奏! 5只追踪星蝶 + 全队群疗!', col);
      return;
    }
    if (this.leader === 'phoebe') {
      const s6Ring = this.getEffectiveChain('phoebe') >= 6 ? 1 : 0;
      const maxRings = Math.min(5, 1 + s6Ring + this.getMetaphorLv('triple_prism') * 2 + this.getIllusiveBonuses().phoebeExtraRings);
      if (this.mirrorRings.length > 0 && this.phoebeSkillCd <= 0.1 && (this.mirrorRings.length >= maxRings || maxRings === 1)) {
        // 2nd tap E: Blink straight into newest Mirror Ring center & detonate!
        const mr = this.mirrorRings.pop()!;
        this.phoebe.x = mr.x;
        this.phoebe.y = mr.y;
        this.phoebe.invulnTimer = 0.4;
        this.shockwaves.push({ x: mr.x, y: mr.y, radius: 18, maxRadius: mr.radius, life: 0.38, maxLife: 0.38, color: '#fde047', lineWidth: 10 });
        for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
          this.dealDamage(e, 145, 'spectro', 'phoebe', 48);
        }
        this.phoebeSkillCd = (this.mirrorRings.length > 0 ? 0.6 : 4.2) * cdMult;
        this.addConcerto(16);
        this.audio.playMirrorRing();
      } else if (this.phoebeSkillCd <= 0) {
        this.spawnMirrorRing(mx, my);
        this.phoebeSkillCd = 0.55 * cdMult;
        this.addConcerto(12);
        if (s6Ring > 0 && this.mirrorRings.length >= 2) {
          this.pushJudgment('✨ S6·双镜之环已就位！重击星辉双环折射 2.0× 核爆！', '#fde047');
        }
      }
    } else {
      // Skill 4: During Maestro R, pressing E triggers 【终章 · 安魂交叉斩】 (once per ult)!
      if (this.hecatePhantom && !this.requiemUsedThisUlt) {
        this.triggerRequiemCrossSlash();
        return;
      }
      // Phrolova E: Never-Fading Murmur (S1 grants extra note & aftersound!)
      if (this.phrolovaSkillCd > 0) return;
      this.phrolovaSkillCd = 3.2 * cdMult;
      const phrS1 = this.getEffectiveChain('phrolova') >= 1;
      this.setPhrolovaPose('music_slash', 0.42);
      this.phrolovaWeaponSwing = 1.0;
      this.addConcerto(14);
      if (this.phrolovaReincarnation) {
        this.phrolovaReincarnation = false;
        this.addPhrolovaNote('vocal');
        if (phrS1) this.addPhrolovaNote('string');
        this.phrolovaAftersound += 1 + (phrS1 ? 1 : 0) + this.getMetaphorLv('aftersound_echo');
        const lilyR = this.getEffectiveChain('phrolova') >= 2 ? 258 : 215;
        this.vfx.spawnSpiderLily(this.phrolova.x, this.phrolova.y, lilyR, 0.9, '#3b0764', '#ff2a55');
        this.addLilyNode(this.phrolova.x, this.phrolova.y, 7.5);
        this.vfx.addSlashRibbon(this.phrolova.x, this.phrolova.y - 16, 0, Math.PI * 1.65, 92, '#1f0012', '#c084fc', 26, 0.36);
        this.particles.burst(this.phrolova.x, this.phrolova.y, 14, { colors: ['#c084fc', '#ff2a55', '#fde047'], shape: 'note' });
        this.shockwaves.push({ x: this.phrolova.x, y: this.phrolova.y, radius: 18, maxRadius: lilyR, life: 0.4, maxLife: 0.4, color: '#e11d48', lineWidth: 8 });
        for (const e of this.enemyHash.queryCircle(this.phrolova.x, this.phrolova.y, lilyR, this.queryBuf)) {
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          this.dealDamage(e, 155 + this.phrolovaAftersound * 12, 'havoc', 'phrolova', 45);
        }
        this.pushJudgment(phrS1 ? '永不消逝的梦呓·S1 (+2乐声)' : '永不消逝的梦呓 (+声乐)', '#fda4af');
      } else {
        this.phrolovaReincarnation = true;
        if (phrS1) this.addPhrolovaNote('string');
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
    this.input.rumble('light', this.settings.gamepadVibration !== false);
    // 1. Mid-air LMB triggers Plunge Slam!
    if (hero.airHeight > 22 && !hero.plunging) {
      this.startPlungeSlam(hero);
      return;
    }
    // 沉日劫明 5pc: Normal Attacks stack +8% dmg up to 5 stacks (+40%) for 10s!
    if (getActiveFivePieceSonata(this.equippedEchoes) === 'sun_sinking_eclipse') {
      this.sonataEclipseStacks = Math.min(5, this.sonataEclipseStacks + 1);
      this.sonataEclipseTimer = 10.0;
    }

    const ang = Math.atan2(my - hero.y, mx - hero.x);

    // 2. Explosive Dodge Counter within 1.2s of Perfect Dodge time-freeze!
    if (this.dodgeCounterTimer > 0) {
      this.dodgeCounterTimer = 0;
      const cid = hero.id;
      const col = cid === 'phoebe' ? '#fde047' : cid === 'zani' ? '#f97316' : cid === 'shorekeeper' ? '#38bdf8' : '#ff2a55';
      const el: ElementType = cid === 'phrolova' ? 'havoc' : 'spectro';
      const dashDist = cid === 'shorekeeper' ? 46 : 72;
      hero.x = clamp(hero.x + Math.cos(ang) * dashDist, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      hero.y = clamp(hero.y + Math.sin(ang) * dashDist, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.32);
      hero.afterimages.push({ x: hero.x - Math.cos(ang) * 34, y: hero.y - Math.sin(ang) * 34, life: 0.85, flipX: Math.cos(ang) < 0, view: 'side' });
      this.attackCd = 0.22;
      if (cid === 'phoebe') {
        this.phoebeAimAngle = ang;
        this.phoebeWeaponSwing = 1.0;
        this.setPhoebePose('dash', 0.36);
        this.phoebePrayer = Math.min(100, this.phoebePrayer + 22);
      } else if (cid === 'zani') {
        this.zaniAimAngle = ang;
        this.zaniWeaponSwing = 1.0;
        this.setZaniPose('dodge_counter', 0.44);
        this.zaniBlaze = clamp(this.zaniBlaze + 28, 0, 100);
      } else if (cid === 'shorekeeper') {
        this.shorekeeperAimAngle = ang;
        this.shorekeeperWeaponSwing = 1.0;
        this.setShorekeeperPose('dodge_counter', 0.44);
      } else {
        this.phrolovaAimAngle = ang;
        this.phrolovaWeaponSwing = 1.0;
        this.setPhrolovaPose('pierce_dash', 0.36);
        this.addPhrolovaNote('string');
      }
      this.vfx.addSlashRibbon(hero.x, hero.y - 16, ang, Math.PI * 1.15, 118, cid === 'phrolova' ? '#180010' : '#78350f', col, 28, 0.34);
      this.shockwaves.push({ x: hero.x + Math.cos(ang) * 42, y: hero.y + Math.sin(ang) * 42, radius: 16, maxRadius: 185, life: 0.32, maxLife: 0.32, color: col, lineWidth: 10 });
      this.camera.layeredFreeze(3);
      this.camera.triggerChromatic(8, 0.22);
      this.camera.addShake(11, Math.cos(ang), Math.sin(ang));
      this.audio.playReverseCounter();
      this.triggerNearbyInteractiveObstacles(hero.x + Math.cos(ang) * 45, hero.y + Math.sin(ang) * 45, 165);
      for (const e of this.enemyHash.queryCircle(hero.x + Math.cos(ang) * 45, hero.y + Math.sin(ang) * 45, 185, this.queryBuf)) {
        if (cid === 'phoebe') this.applyFrazzle(e, 3);
        if (cid === 'shorekeeper') e.slowTimer = Math.max(e.slowTimer, 2.5);
        const dmg = cid === 'zani' ? 265 : cid === 'shorekeeper' ? 225 : cid === 'phoebe' ? 210 : 235 + this.phrolovaAftersound * 12;
        this.dealDamage(e, dmg, el, cid, cid === 'zani' ? 95 : 72);
        this.particles.burstDirectional(e.x, e.y - 16, ang, 10, [col, '#ffffff', '#7dd3fc']);
      }
      this.style.addAction('dodge', 54);
      this.addConcerto(14);
      this.pushJudgment(cid === 'zani' ? '🛡️ 盾冲突进反击!!' : cid === 'shorekeeper' ? '✦ 棱镜星爆反击!!' : '⚡ 极限闪避反击!!', col);
      this.tryReverseCounter(hero, true);
      return;
    }

    // 3. Zani & Shorekeeper Differentiated 3-Hit Combos!
    if (hero.id === 'zani') {
      const step = this.zaniCombo;
      this.zaniCombo = (this.zaniCombo + 1) % 3;
      const berserk = this.zaniBerserkSec > 0;
      const skinCol = SKIN_DEFS[this.metaSave.equippedSkins.zani]?.haloColor ?? '#f97316';
      const coreCol = this.metaSave.equippedSkins.zani === 'zani_formal' ? '#450a0a' : '#7c2d12';
      this.attackCd = berserk ? (step === 2 ? 0.30 : 0.23) : (step === 2 ? 0.32 : 0.25);
      this.zaniAimAngle = ang;
      this.zaniWeaponSwing = step === 2 ? 1.0 : 0.88;
      this.setZaniPose(berserk || step >= 1 ? 'greatsword_slash' : 'guard_parry', berserk ? 0.38 : 0.3);
      const lunge = berserk ? (step === 2 ? 34 : 22) : (step === 2 ? 22 : 12);
      hero.x = clamp(hero.x + Math.cos(ang) * lunge, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      hero.y = clamp(hero.y + Math.sin(ang) * lunge, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      if (step === 1) this.comboHeavyChainTimer = 0.85;
      this.zaniBlaze = clamp(this.zaniBlaze + (step === 2 ? 20 : 12), 0, 100);
      this.addConcerto(step === 2 ? 10 : 6);

      const hitR = berserk ? (step === 2 ? 215 : 178) : (step === 2 ? 148 : 118);
      const hitX = hero.x + Math.cos(ang) * (berserk ? 76 : 56);
      const hitY = hero.y + Math.sin(ang) * (berserk ? 76 : 56);
      this.vfx.addSlashRibbon(hero.x, hero.y - 16, ang + (step === 1 ? 0.18 : -0.16), berserk ? Math.PI * 1.25 : 1.55, berserk ? 132 : 84, coreCol, skinCol, berserk ? 34 : 20, berserk ? 0.34 : 0.24);
      if (berserk) {
        this.vfx.addGroundDecal('boss_crater', hitX, hitY, step === 2 ? 115 : 85, skinCol, 3.6);
        this.particles.burstDirectional(hitX, hitY - 14, ang, 10, [skinCol, '#fde047', '#ef4444']);
        const zaniS6 = this.getEffectiveChain('zani') >= 6;
        if (zaniS6 || this.getWeaponRefine('zani', 'blazing_justice') > 0 || step === 2) {
          this.spawnProjectile({
            owner: 'zani',
            kind: 'zani_blaze_wave',
            element: 'spectro',
            x: hero.x,
            y: hero.y - 16,
            vx: Math.cos(ang) * (zaniS6 ? 780 : 690),
            vy: Math.sin(ang) * (zaniS6 ? 780 : 690),
            radius: zaniS6 ? 34 : 28,
            damage: zaniS6 ? 195 : 135,
            vibDamage: zaniS6 ? 62 : 48,
            critChance: this.getEchoStats().critRate,
            pierce: zaniS6 ? 7 : 5,
            bouncesLeft: 0,
            life: 0.72,
            maxLife: 0.72,
            rot: ang,
            rotSpeed: 0,
            color: skinCol,
          });
        }
      }
      this.triggerNearbyInteractiveObstacles(hitX, hitY, hitR);
      const zaniS5 = this.getEffectiveChain('zani') >= 5;
      const dmg = (berserk ? (step === 2 ? 235 : step === 1 ? 175 : 155) : (step === 2 ? 115 : step === 1 ? 78 : 62)) * (berserk && zaniS5 ? 1.3 : 1.0);
      const vib = (berserk ? (step === 2 ? 78 : 52) : (step === 2 ? 48 : 26)) * (berserk && zaniS5 ? 1.25 : 1.0);
      for (const e of this.enemyHash.queryCircle(hitX, hitY, hitR, this.queryBuf)) {
        this.dealDamage(e, dmg, 'spectro', 'zani', vib);
      }
      if (berserk && step === 2) this.camera.layeredFreeze(3);
      this.tryReverseCounter(hero, true);
      return;
    }

    if (hero.id === 'shorekeeper') {
      const step = this.shorekeeperCombo;
      this.shorekeeperCombo = (this.shorekeeperCombo + 1) % 3;
      const skinCol = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
      this.attackCd = step === 2 ? 0.26 : 0.2;
      this.shorekeeperAimAngle = ang;
      this.shorekeeperWeaponSwing = step === 2 ? 1.0 : 0.82;
      this.setShorekeeperPose('stellar_wave', 0.34);
      if (step === 1) this.comboHeavyChainTimer = 0.85;
      this.addConcerto(step === 2 ? 10 : 7);
      this.vfx.addSlashRibbon(hero.x, hero.y - 16, ang + (step === 1 ? 0.16 : -0.14), step === 2 ? 1.95 : 1.35, step === 2 ? 90 : 66, '#0c4a6e', skinCol, step === 2 ? 22 : 14, 0.24);
      const count = step === 2 ? 3 : 1;
      for (let k = 0; k < count; k++) {
        const a = ang + (count === 3 ? (k - 1) * 0.18 : 0);
        this.spawnProjectile({
          owner: 'shorekeeper',
          kind: step === 2 ? 'star_butterfly' : 'star_wave',
          element: 'spectro',
          x: hero.x,
          y: hero.y - 16,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          radius: step === 2 ? 14 : 15,
          damage: step === 2 ? 68 : step === 1 ? 52 : 42,
          vibDamage: step === 2 ? 26 : 16,
          critChance: this.getEchoStats().critRate,
          pierce: step === 2 ? 2 : 1,
          bouncesLeft: 0,
          life: 1.35,
          maxLife: 1.35,
          rot: a,
          rotSpeed: 0,
          color: skinCol,
          homing: true,
        });
      }
      this.tryReverseCounter(hero, true);
      return;
    }

    // 3. Differentiated 3-Hit Combo (A1 light start -> A2 wide sweep -> A3 upward heavy cleave)
    if (hero.id === 'phoebe') {
      const inMirror = this.mirrorRings.some((mr) => Math.hypot(hero.x - mr.x, hero.y - mr.y) <= mr.radius);
      const step = this.phoebeCombo; // 0 = A1, 1 = A2, 2 = A3
      this.phoebeCombo = (this.phoebeCombo + 1) % 3;
      this.attackCd = inMirror ? (step === 2 ? 0.21 : 0.15) : (step === 2 ? 0.29 : 0.22);
      this.phoebeAimAngle = ang;
      this.phoebeWeaponSwing = step === 2 ? 1.0 : step === 1 ? 0.88 : 0.72;
      const lunge = step === 2 ? 22 : step === 1 ? 14 : 8;
      hero.x = clamp(hero.x + Math.cos(ang) * lunge, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      hero.y = clamp(hero.y + Math.sin(ang) * lunge, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      if (step === 1) this.comboHeavyChainTimer = 0.85; // A -> A -> Heavy chain window!
      if (step === 2) {
        this.phoebeHeavyReady = true;
        this.setPhoebePose('heavy_cast', 0.26);
        this.vfx.addSlashRibbon(hero.x, hero.y - 16, ang, Math.PI * 1.12, 92, '#78350f', '#fde047', 24, 0.28);
        this.triggerNearbyInteractiveObstacles(hero.x + Math.cos(ang) * 58, hero.y + Math.sin(ang) * 58, 95);
      } else {
        this.vfx.addSlashRibbon(hero.x, hero.y - 16, ang + (step === 1 ? 0.15 : -0.15), step === 1 ? 1.65 : 1.05, step === 1 ? 74 : 58, '#92400e', '#fef08a', step === 1 ? 16 : 12, 0.2);
      }
      if (inMirror) {
        this.phoebeMirrorCombo++;
        if (this.phoebeMirrorCombo >= 4) {
          this.phoebeMirrorCombo = 0;
          this.triggerStarlightSwordRain(mx, my);
        }
      } else {
        this.phoebeMirrorCombo = 0;
      }
      this.addConcerto(step === 2 ? 9 : 6);

      // 【烤串圣餐】28% chance giant flaming holy kebab meteor!
      if (this.getMetaphorLv('skewer_eucharist') > 0 && this.rng.chance(0.28)) {
        this.spawnProjectile({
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
        });
      }

      const stepMult = step === 2 ? 1.55 : step === 1 ? 1.18 : 1.0;
      const bolts = inMirror ? (step === 2 ? 3 : 2) : step === 2 ? 2 : 1;
      for (let k = 0; k < bolts; k++) {
        const spread = bolts === 3 ? (k - 1) * 0.14 : bolts === 2 ? (k === 0 ? -0.1 : 0.1) : 0;
        const a = ang + spread;
        this.spawnProjectile({
          owner: 'phoebe',
          kind: inMirror || step === 2 ? 'shamir_star' : 'spectro_bolt',
          element: 'spectro',
          x: hero.x,
          y: hero.y - 16,
          vx: Math.cos(a) * (inMirror ? 760 : 640),
          vy: Math.sin(a) * (inMirror ? 760 : 640),
          radius: step === 2 ? 16 : inMirror ? 13 : 11,
          damage: (inMirror ? 46 : 34) * stepMult,
          vibDamage: (inMirror ? 20 : 14) * (step === 2 ? 1.5 : 1),
          critChance: this.getEchoStats().critRate,
          pierce: step === 2 ? 2 : 1,
          bouncesLeft: 0,
          life: 1.0,
          maxLife: 1.0,
          rot: a,
          rotSpeed: 0,
          color: step === 2 ? '#facc15' : inMirror ? '#fde047' : '#fef08a',
        });
      }
    } else {
      const step = this.phrolovaCombo; // 0 = A1, 1 = A2, 2 = A3
      this.phrolovaCombo = (this.phrolovaCombo + 1) % 3;
      this.attackCd = step === 2 ? 0.27 : 0.2;
      this.phrolovaAimAngle = ang;
      this.phrolovaWeaponSwing = step === 2 ? 1.0 : 0.85;
      this.setPhrolovaPose('music_slash', step === 2 ? 0.38 : 0.28);
      const lunge = step === 2 ? 26 : step === 1 ? 16 : 10;
      hero.x = clamp(hero.x + Math.cos(ang) * lunge, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      hero.y = clamp(hero.y + Math.sin(ang) * lunge, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      if (step === 1) this.comboHeavyChainTimer = 0.85;
      this.addConcerto(step === 2 ? 9 : 6);
      if (this.phrolovaReincarnation) {
        // Poem of Death & Withering (+string note + Aftersound!)
        this.phrolovaReincarnation = false;
        this.addPhrolovaNote('string');
        this.phrolovaAftersound += 1 + this.getMetaphorLv('aftersound_echo');
        this.vfx.addSlashRibbon(hero.x, hero.y - 14, ang, Math.PI * 1.05, 98, '#180010', '#ff2a55', 28, 0.32);
        this.vfx.spawnSpiderLily(hero.x + Math.cos(ang) * 78, hero.y + Math.sin(ang) * 78, 86, 0.68, '#3b0014', '#fb7185');
        this.addLilyNode(hero.x + Math.cos(ang) * 78, hero.y + Math.sin(ang) * 78, 7.0);
        this.particles.burst(hero.x, hero.y - 10, 8, { colors: ['#ff2a55', '#fda4af', '#fde047'], shape: 'note' });
        this.triggerNearbyInteractiveObstacles(hero.x + Math.cos(ang) * 72, hero.y + Math.sin(ang) * 72, 110);
        this.spawnProjectile({
          owner: 'phrolova',
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 650,
          vy: Math.sin(ang) * 650,
          radius: 26,
          damage: 118 + this.phrolovaAftersound * 10,
          vibDamage: 42,
          critChance: this.getEchoStats().critRate,
          pierce: 4,
          bouncesLeft: 0,
          life: 0.52,
          maxLife: 0.52,
          rot: ang,
          rotSpeed: 0,
          color: '#ff2a55',
        });
        this.pushJudgment('亡与死的乐章 (+弦乐)', '#fb7185');
      } else {
        if (step === 2) {
          this.phrolovaReincarnation = true;
          this.triggerNearbyInteractiveObstacles(hero.x + Math.cos(ang) * 64, hero.y + Math.sin(ang) * 64, 100);
        }
        const arc = step === 2 ? Math.PI * 1.1 : step === 1 ? 1.75 : 1.1;
        const rad = step === 2 ? 84 : step === 1 ? 70 : 58;
        const wid = step === 2 ? 24 : step === 1 ? 18 : 13;
        this.vfx.addSlashRibbon(hero.x, hero.y - 14, ang + (step === 1 ? 0.2 : -0.15), arc, rad, '#2e1065', step === 2 ? '#ff2a55' : '#c084fc', wid, step === 2 ? 0.28 : 0.21);
        this.spawnProjectile({
          owner: 'phrolova',
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 640,
          vy: Math.sin(ang) * 640,
          radius: step === 2 ? 22 : 16,
          damage: step === 2 ? 64 : step === 1 ? 46 : 36,
          vibDamage: step === 2 ? 30 : 16,
          critChance: this.getEchoStats().critRate,
          pierce: step === 2 ? 3 : 2,
          bouncesLeft: 0,
          life: 0.5,
          maxLife: 0.5,
          rot: ang,
          rotSpeed: 0,
          color: step === 2 ? '#fb7185' : '#c084fc',
        });
      }
    }

    // Normal melee/attack inside active yellow-white parry ring ALSO triggers Reverse Counter!
    this.tryReverseCounter(hero, true);
  }

  private handleHeavyRelease(mx: number, my: number): void {
    const active = this.getActiveLeader();
    if (active.airHeight > 22 && !active.plunging) {
      this.startPlungeSlam(active);
      return;
    }
    const isChainHeavy = this.comboHeavyChainTimer > 0;
    this.comboHeavyChainTimer = 0;
    const beatMult = this.checkBeatPerfectBonus(active.x, active.y);
    const chainBonus = (isChainHeavy ? 1.35 : 1.0) * beatMult;
    this.input.rumble('heavy', this.settings.gamepadVibration !== false);
    // 浮星祛暗 5pc: Heavy Attack triggers 10s +30% DMG bonus!
    if (getActiveFivePieceSonata(this.equippedEchoes) === 'celestial_light') {
      this.sonataCelestialTimer = 10.0;
    }

    if (this.leader === 'zani') {
      const free = this.zaniBerserkSec > 0;
      if (!free && this.zaniBlaze < 25) {
        this.pushJudgment(`烈焰值不足 (${Math.round(this.zaniBlaze)}/25)`, '#fb923c');
        return;
      }
      if (!free) this.zaniBlaze -= 25;
      const col = SKIN_DEFS[this.metaSave.equippedSkins.zani]?.haloColor ?? '#f97316';
      this.setZaniPose('greatsword_slash', 0.56);
      this.zaniWeaponSwing = 1.0;
      const ang = Math.atan2(my - this.zani.y, mx - this.zani.x);
      const cx = this.zani.x + Math.cos(ang) * 85;
      const cy = this.zani.y + Math.sin(ang) * 85;
      this.audio.playStaggerBreak();
      this.camera.layeredFreeze(4);
      this.camera.addShake(14);
      this.vfx.addSlashRibbon(this.zani.x, this.zani.y - 18, ang, Math.PI * 1.4, 140, '#7c2d12', col, 36, 0.38);
      this.vfx.addGroundDecal('boss_crater', cx, cy, 155, col, 4.4);
      this.shockwaves.push({ x: cx, y: cy, radius: 20, maxRadius: 235, life: 0.44, maxLife: 0.44, color: col, lineWidth: 12 });
      this.triggerNearbyInteractiveObstacles(cx, cy, 235);
      for (const e of this.enemyHash.queryCircle(cx, cy, 235, this.queryBuf)) {
        this.dealDamage(e, (free ? 345 : 265) * chainBonus, 'spectro', 'zani', 108);
      }
      this.style.addAction('heavy', 58);
      this.addConcerto(18);
      this.pushJudgment(isChainHeavy ? '🔥 A→A→炽焰重斩派生 (×1.35)!!' : '🔥 炽焰大剑重斩!!', col);
      return;
    }
    if (this.leader === 'shorekeeper') {
      const col = SKIN_DEFS[this.metaSave.equippedSkins.shorekeeper]?.haloColor ?? '#38bdf8';
      this.setShorekeeperPose('stellar_wave', 0.54);
      this.shorekeeperWeaponSwing = 1.0;
      this.audio.playMirrorRing();
      this.shockwaves.push({ x: mx, y: my, radius: 22, maxRadius: 245, life: 0.46, maxLife: 0.46, color: col, lineWidth: 10 });
      this.particles.burst(mx, my, 20, { colors: [col, '#ffffff', '#818cf8'], shape: 'star', speedMax: 240 });
      this.triggerNearbyInteractiveObstacles(mx, my, 245);
      for (const e of this.enemyHash.queryCircle(mx, my, 245, this.queryBuf)) {
        e.x += (mx - e.x) * 0.62;
        e.y += (my - e.y) * 0.62;
        e.slowTimer = Math.max(e.slowTimer, 2.5);
        this.dealDamage(e, 195 * chainBonus, 'spectro', 'shorekeeper', 62);
      }
      this.style.addAction('heavy', 48);
      this.addConcerto(18);
      this.pushJudgment(isChainHeavy ? '✦ A→A→星尘牵引聚怪 (×1.35)!' : '✦ 星尘牵引聚怪!', col);
      return;
    }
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
      this.setPhoebePose('heavy_cast', 0.52);
      this.phoebeWeaponSwing = 1.0;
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
        this.camera.layeredFreeze(3);
        this.camera.addShake(16, -Math.cos(ang), -Math.sin(ang));
        this.camera.triggerChromatic(11, 0.3);
        this.camera.punchZoom(0.08, 0.38);
        for (const e of this.enemyHash.querySegment(this.phoebe.x, this.phoebe.y, endX, endY, 42, this.queryBuf)) {
          const fm = e.frazzleStacks > 0 ? 2.8 : 1.0;
          this.dealDamage(e, (260 + lv * 110) * fm * chainBonus, 'spectro', 'phoebe', 75);
        }
        this.pushJudgment(isChainHeavy ? 'A→A→重击派生 · 圣光轨道炮!!' : '圣光轨道炮 · 贯通!!', '#fde047');
        return;
      }
      const r = 135 * (isConf ? 1.1 : 1 + this.getMetaphorLv('absolution_nova') * 0.5);
      this.triggerNearbyInteractiveObstacles(mx, my, r);
      this.shockwaves.push({ x: mx, y: my, radius: 18, maxRadius: r, life: 0.38, maxLife: 0.38, color: isConf ? '#38bdf8' : '#fde047', lineWidth: 10 });
      this.vfx.spawnFeathers(mx, my, isConf ? '#38bdf8' : '#fde047', 12);
      if (!isConf) {
        this.camera.layeredFreeze(3);
        this.camera.addShake(10, mx - this.phoebe.x, my - this.phoebe.y);
        this.camera.triggerChromatic(7, 0.22);
        this.camera.punchZoom(0.04, 0.25);
      }
      if (this.getWeaponRefine('phoebe', 'radiant_bbq_skewer') > 0) {
        for (let k = -1; k <= 1; k++) {
          this.spawnProjectile({
            owner: 'phoebe',
            kind: 'skewer_meteor',
            element: 'spectro',
            x: mx + k * 42,
            y: my - 190,
            vx: k * 25,
            vy: 560,
            radius: 22,
            damage: 145 * chainBonus,
            vibDamage: 42,
            critChance: this.getEchoStats().critRate,
            pierce: 2,
            bouncesLeft: 0,
            life: 0.75,
            maxLife: 0.75,
            rot: 1.5,
            rotSpeed: 8,
            color: '#fb923c',
          });
        }
      }
      const phoebeS6Dual = this.getEffectiveChain('phoebe') >= 6 && this.mirrorRings.length >= 2;
      const dualMirrorMult = phoebeS6Dual ? 2.0 : 1.0;
      if (phoebeS6Dual) {
        const rA = this.mirrorRings[0];
        const rB = this.mirrorRings[this.mirrorRings.length - 1];
        this.lasers.push({ x1: rA.x, y1: rA.y, x2: rB.x, y2: rB.y, color: '#fde047', width: 28, life: 0.5, maxLife: 0.5, owner: 'friendly' });
        this.shockwaves.push({ x: rA.x, y: rA.y, radius: 22, maxRadius: rA.radius, life: 0.44, maxLife: 0.44, color: '#fde047', lineWidth: 11 });
        this.shockwaves.push({ x: rB.x, y: rB.y, radius: 22, maxRadius: rB.radius, life: 0.44, maxLife: 0.44, color: '#7dd3fc', lineWidth: 11 });
        for (const e of this.enemyHash.querySegment(rA.x, rA.y, rB.x, rB.y, 68, this.queryBuf)) {
          this.dealDamage(e, 260 * chainBonus, 'spectro', 'phoebe', 65);
        }
      }
      for (const e of this.enemyHash.queryCircle(mx, my, r, this.queryBuf)) {
        if (isConf) {
          this.applyFrazzle(e, 5 + this.getMetaphorLv('confession_surge') * 3);
          this.dealDamage(e, 115 * chainBonus * dualMirrorMult, 'spectro', 'phoebe', 42);
        } else {
          const frazzleMult = e.frazzleStacks > 0 ? 2.8 : 1.0; // +180% Spectro Deepen!
          const staggerBonus = e.staggerTimer > 0 ? 1 + this.getMetaphorLv('absolution_nova') * 0.65 : 1;
          this.dealDamage(e, 185 * frazzleMult * staggerBonus * chainBonus * dualMirrorMult, 'spectro', 'phoebe', 56);
        }
      }
      this.pushJudgment(
        phoebeS6Dual
          ? '✨ S6·双镜圣光折射 2.0× 星辉核爆!!'
          : isConf ? (isChainHeavy ? '派生星辉 (+5光噪 · ×1.35!)' : '重击·星辉 (+5光噪!)') : isChainHeavy ? 'A→A→重击派生 · 赦罪核爆!!' : '赦罪·星辉核爆!!',
        isConf ? '#7dd3fc' : '#facc15'
      );
    } else {
      // Phrolova Heavy: Scarlet Finale (requires 6 Notes -> counts as ECHO SKILL -> Tuned!)
      if (this.phrolovaNotes.length < 6) {
        this.pushJudgment(`还差 ${6 - this.phrolovaNotes.length} 枚乐声`, '#fda4af');
        return;
      }
      this.phrolovaTuned = true;
      this.setPhrolovaPose('music_slash', 0.62);
      this.phrolovaWeaponSwing = 1.0;
      this.style.addAction('heavy', 68);
      this.addConcerto(25);
      this.audio.playHecateSlash();
      this.vfx.spawnSpiralFinale(this.phrolova.x, this.phrolova.y);
      this.camera.layeredFreeze(4);
      this.camera.triggerImpactFrame('gold_crimson', 2);
      this.camera.triggerChromatic(11, 0.32);
      this.camera.triggerSpeedLines(0.85, '#ff2a55');
      this.camera.punchZoom(0.08, 0.42);
      this.camera.addShake(14);
      this.liberationSlowTimer = 0.16;
      const pullR = 320 + this.getMetaphorLv('aftersound_echo') * 60;
      this.triggerNearbyInteractiveObstacles(this.phrolova.x, this.phrolova.y, pullR);
      this.shockwaves.push({ x: this.phrolova.x, y: this.phrolova.y, radius: 22, maxRadius: pullR, life: 0.5, maxLife: 0.5, color: '#e11d48', lineWidth: 12 });
      const dmg = (340 + this.phrolovaAftersound * 28) * chainBonus;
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
      this.pushJudgment(isChainHeavy ? 'A→A→重击派生 · 谱曲终末 (×1.35)!' : '谱曲终末! 已进入【定音】!', '#ff2a55');
    }
  }

  private addPhrolovaNote(type: PhrolovaNoteType): void {
    if (this.phrolovaNotes.length < 6) this.phrolovaNotes.push(type);
  }

  private castLiberation(hero: CharacterEntity, _mx: number, _my: number): void {
    // 沉日劫明 5pc: Resonance Liberation adds +2 stacks (+16%, up to 5 stacks = +40%)!
    if (getActiveFivePieceSonata(this.equippedEchoes) === 'sun_sinking_eclipse') {
      this.sonataEclipseStacks = Math.min(5, this.sonataEclipseStacks + 2);
      this.sonataEclipseTimer = 10.0;
    }
    if (hero.id === 'zani') {
      if (this.zaniLibCd > 0) return;
      const zaniS6 = this.getEffectiveChain('zani') >= 6;
      this.zaniLibCd = 18;
      this.zaniBerserkSec = 12.0 + (zaniS6 ? 6.0 : 0) + this.getIllusiveBonuses().zaniExtraBerserkSec;
      this.zaniBlaze = 100;
      this.dualUltCharge = clamp(this.dualUltCharge + 26, 0, 100);
      this.pendingDpsMarker = 'lib';
      const skinId = this.metaSave.equippedSkins.zani;
      const col = SKIN_DEFS[skinId]?.haloColor ?? '#f97316';
      this.setZaniPose('ultimate', 1.15);
      this.vfx.triggerDomainDim('46, 16, 4', 1.35, 0.55);
      this.vfx.triggerCutIn('zani', zaniS6 ? 'S6·终末无限加班 · 贯日剑气' : '终末加班 · 烈焰大剑狂暴', 'OVERTIME · BLAZING GREATSWORD', 1, 0.48, skinId);
      this.vfx.addGroundDecal('boss_crater', hero.x, hero.y, 200, col, 5.0);
      this.camera.triggerImpactFrame('gold_crimson', 2);
      this.camera.triggerChromatic(12, 0.36);
      this.camera.triggerSpeedLines(0.95, col);
      this.camera.punchZoom(0.1, 0.45);
      this.camera.addShake(18);
      this.liberationSlowTimer = 0.24;
      this.audio.playLiberation();
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 24, maxRadius: 560, life: 0.62, maxLife: 0.62, color: col, lineWidth: 16 });
      this.particles.burst(hero.x, hero.y - 20, 28, { colors: [col, '#fde047', '#ef4444', '#ffffff'], shape: 'flame', speedMax: 380 });
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 580) {
          this.dealDamage(e, 560, 'spectro', 'zani', 165);
        }
      }
      this.style.addAction('liberation', 82);
      this.banter.setEmote('zani', 1, zaniS6 ? 'S6 无限加班开启！每一剑都有烈焰剑气！' : '终末加班模式启动——烈焰大剑全开！', 3.0, 1.0);
      this.pushJudgment(zaniS6 ? '🔥 S6·无限加班! 18秒大剑狂暴 + 每段烈焰剑气!!' : '🔥 终末加班! 12秒烈焰大剑狂暴形态!!', col);
      return;
    }
    if (hero.id === 'shorekeeper') {
      if (this.shorekeeperLibCd > 0) return;
      const skChain = this.getEffectiveChain('shorekeeper');
      const skS1 = skChain >= 1;
      const skS6 = skChain >= 6;
      this.shorekeeperLibCd = 20;
      this.dualUltCharge = clamp(this.dualUltCharge + 26, 0, 100);
      this.pendingDpsMarker = 'lib';
      const skinId = this.metaSave.equippedSkins.shorekeeper;
      const col = SKIN_DEFS[skinId]?.haloColor ?? '#38bdf8';
      this.setShorekeeperPose('ultimate', 1.15);
      const domRadius = skS1 ? Math.round(440 * 1.35) : 440;
      const domDur = skS1 ? 24.0 : 18.0;
      this.stellarDomain = { x: hero.x, y: hero.y, radius: domRadius, stage: skS6 ? 2 : 1, life: domDur, maxLife: domDur, tickCd: 1.0 };
      this.shorekeeperReviveCharges = Math.max(this.shorekeeperReviveCharges, 1);
      this.vfx.triggerDomainDim('10, 26, 58', 1.35, 0.55);
      this.vfx.triggerCutIn('shorekeeper', skS6 ? 'S6·终极星域 · 解构起步' : '终极星域 · 浅析展开', 'STELLAR DOMAIN · EVOLVE ON INTRO', 0, 0.48, skinId);
      this.vfx.spawnFeathers(hero.x, hero.y - 20, col, 20);
      this.camera.triggerImpactFrame('cyan_white', 2);
      this.camera.triggerChromatic(11, 0.34);
      this.camera.triggerSpeedLines(0.9, col);
      this.camera.punchZoom(0.09, 0.42);
      this.camera.addShake(14);
      this.liberationSlowTimer = 0.24;
      this.audio.playLiberation();
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 24, maxRadius: domRadius, life: 0.65, maxLife: 0.65, color: col, lineWidth: 14 });
      if (!this.modeCtrl.hasCrisis('no_skewer')) {
        const healFactor = skChain >= 2 ? 0.32 : 0.25;
        this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * healFactor));
      }
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, domRadius, this.queryBuf)) {
        e.slowTimer = Math.max(e.slowTimer, 3.0);
        this.dealDamage(e, 320, 'spectro', 'shorekeeper', 105);
      }
      this.style.addAction('liberation', 80);
      this.banter.setEmote('shorekeeper', 0, skS6 ? 'S6 二阶解构星域直接展开！下次变奏即登顶三阶！' : '终极星域展开——变奏切人可进化至三阶！', 3.2, 1.0);
      this.pushJudgment(skS6 ? `🦋 S6·二阶解构星域起步 (${domDur}s)! 变奏直达三阶 (+130%暴伤 & 双重免死)!` : `🦋 终极星域展开 (${domDur}s)! 变奏切人进化三阶 + 免死保命就绪!`, col);
      return;
    }
    if (hero.id === 'phoebe') {
      if (this.phoebeLibCd > 0) return;
      const phoebeS5 = this.getEffectiveChain('phoebe') >= 5;
      this.dualUltCharge = clamp(this.dualUltCharge + 25, 0, 100);
      this.setPhoebePose('ultimate', 1.15);
      this.vfx.addGroundDecal('glass_crack', hero.x, hero.y, 175, '#fde047', 4.6);
      this.phoebeLibCd = Math.max(8, this.phoebeLibMaxCd - (phoebeS5 ? 3 : 0));
      this.pendingDpsMarker = 'lib';
      this.audio.playLiberation();
      this.style.addAction('liberation', 75);
      this.banter.triggerPair(1, 0, BANTER_LINES.libPhoebe[0], 3.0, 1.0);
      this.vfx.triggerDomainDim('30, 27, 75', 1.25, 0.55);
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
      const s5Mult = phoebeS5 ? 1.4 : 1.0;
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 720) {
          if (isConf) this.applyFrazzle(e, 8);
          this.dealDamage(e, (isConf ? 260 : 520 * (e.frazzleStacks > 0 ? 1.8 : 1)) * s5Mult, 'spectro', 'phoebe', 120);
        }
      }
      this.camera.addShake(12);
      this.pushJudgment(phoebeS5 ? '启明之誓愿·S5 (×1.40)!!' : '启明之誓愿!!', '#fde047');
    } else {
      if (this.hecatePhantom) {
        // 2nd press R: Curtain Call early detonation!
        this.triggerHecateCurtainCall();
        return;
      }
      if (!this.phrolovaTuned && this.phrolovaLibCd > 0) return;
      const phrS6 = this.getEffectiveChain('phrolova') >= 6;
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
      this.dualUltCharge = clamp(this.dualUltCharge + 25, 0, 100);
      this.requiemUsedThisUlt = false;
      this.setPhrolovaPose('ultimate', 1.2);
      this.vfx.addGroundDecal('burnt_staff', hero.x, hero.y, 170, '#ff2a55', 4.8);
      this.vfx.triggerDomainDim('42, 3, 18', 1.4, 0.55);
      this.vfx.triggerCutIn('phrolova', phrS6 ? 'S6·双生赫卡忒降临' : '指挥状态 · 赫卡忒降临', 'MAESTRO · SCARLET OVERTURE', 2, 0.48, this.metaSave.equippedSkins.phrolova);
      this.vfx.spawnSpiderLily(hero.x, hero.y, 320, 1.25, '#1a000d', '#ff2a55');
      this.particles.burst(hero.x, hero.y, 18, { colors: ['#ff2a55', '#fde047', '#fda4af'], shape: 'petal', speedMax: 300 });
      this.camera.triggerImpactFrame('bw', 2);
      this.camera.triggerChromatic(11, 0.36);
      this.camera.triggerSpeedLines(0.9, '#ff2a55');
      this.camera.punchZoom(0.09, 0.42);
      this.camera.addShake(14);
      this.liberationSlowTimer = 0.24; // Enemy-only slowdown; Cut-in & domain expand smoothly at 60fps!
      this.banter.triggerPair(1, 2, BANTER_LINES.libPhrolova[0], 3.4, 1.2);
      this.pushJudgment(phrS6 ? '🌺 S6·双生赫卡忒降临! 左右夹击!!' : '指挥状态! 赫卡忒降临!', '#e11d48');
    }
  }

  private triggerHecateCurtainCall(): void {
    if (!this.hecatePhantom) return;
    const h = this.hecatePhantom;
    const phrS5Mult = this.getEffectiveChain('phrolova') >= 5 ? 1.45 : 1.0;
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
        this.dealDamage(e, (460 + this.phrolovaAftersound * 35) * phrS5Mult, 'havoc', 'phrolova', 130);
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
    const ibEcho = this.mode === 'illusive' ? this.getIllusiveBonuses() : null;
    const mult = (1 + this.getMetaphorLv('echo_overdrive') * 0.45) * (ibEcho ? ibEcho.echoDmgMult : 1);
    if (!free) this.echoSkillCd = this.echoSkillMaxCd * (this.modeCtrl.hasCrisis('echo_cd_up') ? 1.5 : 1) * (ibEcho ? ibEcho.echoCdMult * ibEcho.cdMult : 1);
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
    } else if (main.id === 'lorelei') {
      this.particles.burst(mx, my, 24, { colors: ['#38bdf8', '#7dd3fc', '#e0f2fe'], shape: 'star', speedMax: 280 });
      this.shockwaves.push({ x: mx, y: my, radius: 22, maxRadius: 245, life: 0.45, maxLife: 0.45, color: '#38bdf8', lineWidth: 10 });
    } else if (main.id === 'crownless') {
      for (let s = 0; s < 3; s++) {
        this.vfx.addSlashRibbon(hero.x + Math.cos(ang) * (50 + s * 65), hero.y - 16 + Math.sin(ang) * (50 + s * 65), ang, 1.5, 130, '#3b0764', '#a855f7', 26, 0.34);
      }
      this.particles.burstDirectional(hero.x, hero.y - 18, ang, 18, ['#a855f7', '#ff2a55', '#ffffff']);
    } else if (main.id === 'jue') {
      this.particles.burst(hero.x, hero.y - 36, 26, { colors: ['#fde047', '#38bdf8', '#ffffff'], shape: 'spark', speedMax: 340 });
      this.shockwaves.push({ x: hero.x, y: hero.y, radius: 24, maxRadius: 340, life: 0.48, maxLife: 0.48, color: '#fde047', lineWidth: 10 });
    } else if (main.id === 'diurnus_knight') {
      this.vfx.addSlashRibbon(hero.x, hero.y - 18, ang, 1.8, 120, '#92400e', '#fde047', 26, 0.32);
    }

    // Trigger Hecate Phantom cross-character combo EVERY time Q is cast!
    if (this.hecatePhantom) this.triggerHecateConcertoSlash();

    if (main.id === 'gulpuff') {
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.22;
        this.spawnProjectile({ owner: 'echo', kind: 'echo_bubble', element: 'none', x: hero.x, y: hero.y - 12, vx: Math.cos(a) * 390, vy: Math.sin(a) * 390, radius: 13, damage: 75 * mult, vibDamage: 25, critChance: this.getEchoStats().critRate, pierce: 1, bouncesLeft: 0, life: 2.2, maxLife: 2.2, rot: 0, rotSpeed: 0, color: '#38bdf8', homing: true, slowSec: 3 });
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
        this.spawnProjectile({ owner: 'echo', kind: 'echo_sword', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, radius: 26, damage: 175 * mult, vibDamage: 65 * mult, critChance: this.getEchoStats().critRate, pierce: 5, bouncesLeft: 0, life: 0.9, maxLife: 0.9, rot: a, rotSpeed: 0, color: '#fbbf24', frazzleAdd: 2 });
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
    } else if (main.id === 'lorelei') {
      // Lorelei 4C Echo Q: Deep-Sea Tidal Vortex (continuous hydro damage + 40% strong slow!)
      this.groundZones.push({
        id: this.nextEntityId++,
        kind: 'tidal_vortex',
        x: mx,
        y: my,
        radius: 245,
        life: 5.5,
        maxLife: 5.5,
        damage: 74 * mult,
        tickCd: 0.18,
        owner: 'friendly',
      });
      for (const e of this.enemyHash.queryCircle(mx, my, 245, this.queryBuf)) {
        e.slowTimer = Math.max(e.slowTimer, 4.5);
        this.dealDamage(e, 195 * mult, 'spectro', 'echo', 95 * mult);
      }
      this.audio.playMirrorRing();
    } else if (main.id === 'crownless') {
      // Crownless 4C Echo Q: 3-Hit High-Speed Dark-Thunder Lance Piercing Dashes with huge stagger shred!
      for (let step = 0; step < 3; step++) {
        const px = hero.x + Math.cos(ang) * (85 + step * 82);
        const py = hero.y + Math.sin(ang) * (85 + step * 82);
        this.lasers.push({ x1: hero.x, y1: hero.y - 16, x2: px, y2: py - 16, color: step === 2 ? '#ff2a55' : '#a855f7', width: 16, life: 0.24 + step * 0.06, maxLife: 0.24 + step * 0.06, owner: 'friendly' });
        for (const e of this.enemyHash.queryCircle(px, py, 130, this.queryBuf)) {
          this.dealDamage(e, 155 * mult, 'havoc', 'echo', 115 * mult);
        }
      }
      this.camera.addShake(11);
      this.audio.playHecateSlash();
    } else if (main.id === 'jue') {
      // Jué 4C Echo Q: Freeze nearby non-boss mobs 2.5s + strike 5 homing Sky Lightning Pillars!
      const nearby = this.enemyHash.queryCircle(hero.x, hero.y, 440, this.queryBuf);
      for (const e of nearby) {
        if (!e.isBoss) e.freezeTimer = Math.max(e.freezeTimer, 2.5);
        this.dealDamage(e, 110 * mult, 'spectro', 'echo', 55 * mult);
      }
      const strikeTargets = this.allLivingTargets()
        .slice()
        .sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
      for (let k = 0; k < 5; k++) {
        const tgt = strikeTargets[k % Math.max(1, strikeTargets.length)];
        const tx = tgt ? tgt.x + (k > 0 ? this.rng.range(-28, 28) : 0) : mx + Math.cos(k * 1.25) * 110;
        const ty = tgt ? tgt.y + (k > 0 ? this.rng.range(-28, 28) : 0) : my + Math.sin(k * 1.25) * 110;
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'jue_lightning_pillar',
          x: tx,
          y: ty,
          radius: 92,
          life: 0.48 + k * 0.12,
          maxLife: 0.48 + k * 0.12,
          damage: 215 * mult,
          tickCd: 0,
          owner: 'friendly',
        });
      }
      this.audio.playReverseCounter();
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
    const phrS3Parry = this.leader === 'phrolova' && this.getEffectiveChain('phrolova') >= 3 ? PARRY_WINDOW_SEC * 0.25 : 0;
    const crisisWinMult = this.modeCtrl.hasCrisis('parry_narrow') ? 0.7 : 1;
    const extraWin = (this.getMetaphorLv('golden_ring') * 0.09 + this.metaSave.upgrades.beatBonus * 0.02 + metBonus + phrS3Parry) * crisisWinMult;
    let countered = 0;
    let counteredCrownless = false;

    // Check active Yellow-White Double Parry Rings on enemies/boss!
    for (const e of this.allLivingTargets()) {
      if (e.parryWindowTimer > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) <= 210 + e.radius) {
        if (e.parryWindowTimer <= PARRY_WINDOW_SEC + extraWin) {
          e.parryWindowTimer = 0;
          e.aiState = 'idle';
          e.attackCd = (e.echoId === 'crownless' || e.echoId === 'nightmare_hecate') && e.comboStep > 0 ? 0.56 : 1.6;
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          if (e.echoId === 'crownless') counteredCrownless = true;
          const vibCut = e.isBoss && e.echoId === 'dragon_of_dirge' ? e.maxVibration * 0.4 : e.echoId === 'crownless' ? e.maxVibration * 0.28 : e.maxVibration * 0.34;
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
      if (this.leader === 'phrolova') this.setPhrolovaPose('parry', 0.48);
      this.dualUltCharge = clamp(this.dualUltCharge + 14, 0, 100);
      if (this.modeCtrl.hecateDrillActive) this.modeCtrl.drillParryStreak += countered;
      if (counteredCrownless) this.crownlessNoHitParryStreak += countered;
      if (this.modeCtrl.drillParryStreak >= 5 || this.crownlessNoHitParryStreak >= 5) {
        this.metaSave = {
          ...this.metaSave,
          cumulativeStats: {
            ...this.metaSave.cumulativeStats,
            fourParryStreak: Math.max(5, this.metaSave.cumulativeStats.fourParryStreak),
            crownlessFiveParry: this.crownlessNoHitParryStreak >= 5 || Boolean(this.metaSave.cumulativeStats.crownlessFiveParry),
          },
        };
        this.syncLiveAchievements();
      } else if (this.modeCtrl.drillParryStreak >= 4 && this.metaSave.cumulativeStats.fourParryStreak < 4) {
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
      this.input.rumble('parry', this.settings.gamepadVibration !== false);
      const beatBonus = this.checkBeatPerfectBonus(hero.x, hero.y);
      if (beatBonus > 1) {
        for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 260, this.queryBuf)) {
          this.dealDamage(e, 95, this.leader === 'phoebe' ? 'spectro' : 'havoc', this.leader, 35);
        }
      }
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
      // 【天雷逆势引】Parry Thunder Core -> calls down 3 Sky Lightning Pillars!
      const ibP = this.getIllusiveBonuses();
      if (ibP.parryThunderLv > 0) {
        const tgts = this.allLivingTargets().slice().sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
        for (let k = 0; k < 3; k++) {
          const t = tgts[k % Math.max(1, tgts.length)];
          this.groundZones.push({
            id: this.nextEntityId++,
            kind: 'jue_lightning_pillar',
            x: t ? t.x : hero.x + Math.cos(k * 2.1) * 140,
            y: t ? t.y : hero.y + Math.sin(k * 2.1) * 140,
            radius: 105,
            life: 0.42 + k * 0.1,
            maxLife: 0.42 + k * 0.1,
            damage: 210 * (1 + (ibP.parryThunderLv - 1) * 0.45),
            tickCd: 0,
            owner: 'friendly',
          });
        }
      }
      if (ibP.prismCounterLv > 0) this.illusivePrismBuffTimer = 5.0;
      this.pushJudgment(`逆势回击 ×${countered}! 铛——!`, '#fde047');
      this.banter.triggerPair(4, 3, BANTER_LINES.parry[this.parryCount % BANTER_LINES.parry.length], 2.2, 0.5);
    } else if (!silentIfNone) {
      this.pushJudgment('空振~ 等黄白双圈重合!', '#fda4af');
    }
  }

  private damageVibration(e: EchoEnemyEntity, amt: number): void {
    if (e.maxVibration <= 0 || e.staggerTimer > 0) return;
    const ibVib = this.mode === 'illusive' ? this.getIllusiveBonuses().vibShredMult : 1;
    e.vibration = Math.max(0, e.vibration - amt * ibVib * (1 + (e.isRed120 || e.isBoss ? this.getMetaphorLv('red_hunter') * 0.3 : 0)));
    if (e.vibration <= 0) {
      e.staggerTimer = 5.0; // 5s paralyzed kneeling state (+50% dmg!)
      this.staggerCount++;
      if (e.isBoss && isBossEchoId(e.echoId)) {
        const prevStg = this.metaSave.cumulativeStats.staggeredBossIds ?? [];
        if (!prevStg.includes(e.echoId)) {
          this.metaSave = {
            ...this.metaSave,
            cumulativeStats: {
              ...this.metaSave.cumulativeStats,
              staggeredBossIds: [...prevStg, e.echoId],
            },
          };
          this.syncLiveAchievements();
        }
      }
      this.dualUltCharge = clamp(this.dualUltCharge + 18, 0, 100);
      this.audio.playStaggerBreak();
      this.input.rumble('heavy', this.settings.gamepadVibration !== false);
      this.camera.freeze(0.06);
      this.camera.triggerImpactFrame('gold_crimson', 3);
      this.camera.triggerChromatic(11, 0.34);
      this.camera.triggerSpeedLines(0.95, '#fde047');
      this.camera.punchZoom(0.09, 0.45);
      this.camera.addShake(16);
      this.style.addAction('stagger', 72);
      this.banter.triggerPair(1, 2, BANTER_LINES.stagger[0], 3.0, 0.8);
      this.pushJudgment('破韧瘫痪! 5秒爆发窗口!', '#fde047');
      if (this.coopActive && this.coopRole === 'host') {
        this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'stagger_break', x: e.x, y: e.y } });
      }
    }
  }

  private applyFrazzle(e: EchoEnemyEntity, stacks: number): void {
    e.frazzleStacks = Math.min(10, e.frazzleStacks + stacks);
  }

  private dealDamage(e: EchoEnemyEntity, raw: number, el: ElementType | 'none', src: CharacterId | 'hecate' | 'echo' | 'reaction', vibDmg = 0): void {
    // Element Immunity mechanic for Prisms!
    if (e.echoId === 'prism' && e.prismElement && el === e.prismElement) {
      if (this.settings.showDamageNumbers) this.particles.spawnDamage(e.x, e.y - 38, '免疫! 切人', { color: '#cbd5e1', size: 15 });
      return;
    }

    const stats = this.getEchoStats();
    const finaleAtkMult = 1 + this.modeCtrl.finaleAtkBonusPct / 100;
    const sonata5Mult =
      (this.sonataCelestialTimer > 0 ? 1.3 : 1.0) *
      (this.sonataEclipseStacks > 0 ? 1 + this.sonataEclipseStacks * 0.08 : 1.0);
    let dmg = raw * this.introAtkBuffMult * (1 + stats.atkPct) * finaleAtkMult * sonata5Mult;
    if (el === 'spectro') dmg *= stats.spectroDmg;
    if (el === 'havoc') dmg *= stats.havocDmg;
    if (e.echoId === 'hoartoise' && !e.tortoiseFlipped) dmg *= 0.25; // 75% armor unless flipped!
    if (e.staggerTimer > 0) dmg *= 1.5 + (this.mode === 'illusive' ? this.getIllusiveBonuses().staggerBonusDmg : 0);
    if (e.isRed120 || e.isBoss) dmg *= 1 + this.getMetaphorLv('red_hunter') * 0.35;
    if (this.style.rank === 'S' || this.style.rank === 'SSS') dmg *= 1 + this.getMetaphorLv('moonlit_blessing') * 0.45;
    const crit = this.rng.chance(stats.critRate);
    if (crit) {
      dmg *= stats.critDmg;
      // 【绯红嗜血獠牙】Crit Vampirism Heal!
      if (this.mode === 'illusive' && this.illusiveVampIcd <= 0) {
        const vh = this.getIllusiveBonuses().vampCritHeal;
        if (vh > 0) {
          this.illusiveVampIcd = 0.25;
          this.hp = Math.min(this.maxHp, this.hp + vh);
        }
      }
    }

    // Lorelei Day-Mode Pearl Shield absorbs part of HP damage until shattered!
    if (e.echoId === 'lorelei' && !e.loreleiNightMode && (e.loreleiShieldHp ?? 0) > 0 && e.staggerTimer <= 0) {
      const absorbed = Math.min(e.loreleiShieldHp!, dmg * 0.6);
      e.loreleiShieldHp = Math.max(0, e.loreleiShieldHp! - absorbed);
      dmg -= absorbed * 0.7;
    }

    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (dmg >= 100000 && (this.metaSave.cumulativeStats.maxSingleHit ?? 0) < 100000) {
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, maxSingleHit: Math.round(dmg) },
      };
      this.syncLiveAchievements();
    }
    if (e.isBoss && e.hp <= 0 && (this.lastHitSourceTag === 'skewer_meteor' || this.lastHitSourceTag === 'firework')) {
      if (!this.metaSave.cumulativeStats.skewerOrFireworkBossKill) {
        this.metaSave = {
          ...this.metaSave,
          cumulativeStats: { ...this.metaSave.cumulativeStats, skewerOrFireworkBossKill: true },
        };
        this.syncLiveAchievements();
      }
    }
    if (vibDmg > 0) this.damageVibration(e, vibDmg);
    this.dpsBucketDmg += dmg;
    if (src === 'phoebe') this.phoebeDamage += dmg;
    else if (src === 'phrolova') this.phrolovaDamage += dmg;
    else if (src === 'zani') this.zaniDamage += dmg;
    else if (src === 'shorekeeper') this.shorekeeperDamage += dmg;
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
    if (this.coopActive && this.coopRole === 'host' && (crit || dmg >= 85)) {
      this.coopNet.send({
        t: 'VFX',
        data: {
          actor: 'sys',
          kind: 'dmg_num',
          x: Math.round(e.x + this.rng.range(-12, 12)),
          y: Math.round(e.y - 34),
          text: String(Math.round(dmg)),
          crit,
          color: el === 'spectro' ? '#fde047' : el === 'havoc' ? '#ff6b81' : '#7dd3fc',
        },
      });
    }
    this.audio.playHit(crit);
  }

  private allLivingTargets(): EchoEnemyEntity[] {
    this.allTargetsBuf.length = 0;
    for (let i = 0; i < this.enemies.length; i++) this.allTargetsBuf.push(this.enemies[i]);
    if (this.boss) this.allTargetsBuf.push(this.boss);
    return this.allTargetsBuf;
  }

  private addLilyNode(x: number, y: number, life = 7.0): void {
    if (this.lilyNodes.length > 6) swapAndPop(this.lilyNodes, 0);
    this.lilyNodes.push({ x, y, life, maxLife: life, tickCd: 0.25 });
  }

  private updateLilyNodes(dt: number): void {
    const chainLv = this.getMetaphorLv('lily_chain');
    for (let i = this.lilyNodes.length - 1; i >= 0; i--) {
      const ln = this.lilyNodes[i];
      ln.life -= dt;
      if (ln.life <= 0) { swapAndPop(this.lilyNodes, i); continue; }
      ln.tickCd -= dt;
    }
    if (chainLv > 0 && this.lilyNodes.length >= 2) {
      for (let i = 0; i < this.lilyNodes.length; i++) {
        for (let j = i + 1; j < this.lilyNodes.length; j++) {
          const a = this.lilyNodes[i];
          const b = this.lilyNodes[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) > 540) continue;
          if (a.tickCd <= 0) {
            for (const e of this.enemyHash.querySegment(a.x, a.y, b.x, b.y, 24, this.queryBuf)) {
              this.dealDamage(e, 68 * chainLv, 'havoc', 'reaction', 18);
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
    const autoLilyLv = this.mode === 'illusive' ? this.getIllusiveBonuses().phrolovaAutoLilyLv : 0;
    if (autoLilyLv > 0) {
      this.illusiveAutoLilyTimer -= dt;
      if (this.illusiveAutoLilyTimer <= 0) {
        this.illusiveAutoLilyTimer = 1.0;
        this.addLilyNode(h.x + this.rng.range(-90, 90), h.y + this.rng.range(-90, 90), 6.0);
        this.vfx.spawnSpiderLily(h.x, h.y, 130, 0.55, '#2d0014', '#ff2a55');
      }
    }
    h.actCd -= dt;
    if (h.actCd <= 0) {
      const phrChain = this.getEffectiveChain('phrolova');
      const batonBoost =
        (this.getWeaponRefine('phrolova', 'lethean_elegy') > 0 ? 1.35 : 1) *
        (phrChain >= 5 ? 1.2 : 1) *
        (autoLilyLv > 0 ? 1.5 : 1);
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
      // Phrolova S6: Twin Flanking Hecate Phantom delivers synchronized pincer slash from opposite side!
      if (phrChain >= 6) {
        const lx = h.x - 108;
        const ly = h.y - 8;
        this.vfx.spawnRiftSlash(lx, ly - 24, Math.random() * Math.PI, r * 1.3, 20, '#ff2a55');
        this.shockwaves.push({ x: lx, y: ly, radius: 16, maxRadius: r * 0.9, life: 0.32, maxLife: 0.32, color: '#fda4af', lineWidth: 7 });
        for (const e of this.enemyHash.queryCircle(lx, ly, r * 0.95, this.queryBuf)) {
          this.dealDamage(e, 125 + this.phrolovaAftersound * 14, 'havoc', 'hecate', 30);
        }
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
            if (this.coopActive) {
              for (const actor of this.getLivingCoopActors()) {
                if (!actor.gliding && Math.abs(actor.entity.x - f.x) < f.w * 0.5 && Math.abs(actor.entity.y - f.y) < f.h * 0.5) {
                  this.damageCoopActor(actor, 14);
                }
              }
            } else if (!this.phoebeGliding && !this.shorekeeperGliding && Math.abs(active.x - f.x) < f.w * 0.5 && Math.abs(active.y - f.y) < f.h * 0.5) {
              this.damagePlayer(14);
            }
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
      if (this.coopActive) {
        this.arenaRingTickCd -= dt;
        if (this.arenaRingTickCd <= 0) {
          this.arenaRingTickCd = 0.5;
          for (const actor of this.getLivingCoopActors()) {
            if (Math.hypot(actor.entity.x - WORLD_W / 2, actor.entity.y - WORLD_H / 2) > this.arenaRingRadius) {
              this.damageCoopActor(actor, 18);
            }
          }
        }
      } else if (Math.hypot(active.x - WORLD_W / 2, active.y - WORLD_H / 2) > this.arenaRingRadius) {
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
      } else if (z.kind === 'tidal_vortex') {
        z.tickCd -= dt;
        if (z.owner === 'friendly') {
          for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
            e.slowTimer = Math.max(e.slowTimer, 1.4); // 40% strong hydro slow!
            e.x += (z.x - e.x) * Math.min(1, dt * 1.4);
            e.y += (z.y - e.y) * Math.min(1, dt * 1.4);
            if (z.tickCd <= 0) this.dealDamage(e, z.damage, 'spectro', 'echo', 16);
          }
          if (z.tickCd <= 0) z.tickCd = 0.38;
        } else {
          // Enemy Lorelei Tidal Vortex gently pulls players and ticks hydro damage!
          if (this.coopActive) {
            for (const actor of this.getLivingCoopActors()) {
              if (!actor.gliding && Math.hypot(actor.entity.x - z.x, actor.entity.y - z.y) < z.radius) {
                actor.entity.x += (z.x - actor.entity.x) * Math.min(1, dt * 0.75);
                actor.entity.y += (z.y - actor.entity.y) * Math.min(1, dt * 0.75);
                if (z.tickCd <= 0) this.damageCoopActor(actor, z.damage);
              }
            }
          } else if (!this.phoebeGliding && !this.shorekeeperGliding && Math.hypot(active.x - z.x, active.y - z.y) < z.radius) {
            active.x += (z.x - active.x) * Math.min(1, dt * 0.75);
            active.y += (z.y - active.y) * Math.min(1, dt * 0.75);
            if (z.tickCd <= 0) this.damagePlayer(z.damage);
          }
          if (z.tickCd <= 0) z.tickCd = 0.55;
        }
      } else if (z.kind === 'jue_lightning_pillar') {
        const prog = 1 - Math.max(0, z.life / Math.max(0.01, z.maxLife));
        if (prog >= 0.65 && z.tickCd === 0) {
          z.tickCd = 1; // mark thunderbolt struck!
          this.shockwaves.push({ x: z.x, y: z.y, radius: 14, maxRadius: z.radius, life: 0.3, maxLife: 0.3, color: '#38bdf8', lineWidth: 8 });
          this.particles.burst(z.x, z.y, 12, { colors: ['#fde047', '#38bdf8', '#ffffff'], shape: 'spark', speedMax: 240 });
          this.vfx.addGroundDecal('glass_crack', z.x, z.y, z.radius * 0.65, '#38bdf8', 3.4);
          if (z.owner === 'friendly') {
            for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
              this.dealDamage(e, z.damage, 'spectro', 'echo', 58);
            }
          } else if (this.coopActive) {
            for (const actor of this.getLivingCoopActors()) {
              if (Math.hypot(actor.entity.x - z.x, actor.entity.y - z.y) <= z.radius) this.damageCoopActor(actor, z.damage);
            }
          } else if (Math.hypot(active.x - z.x, active.y - z.y) <= z.radius) {
            this.damagePlayer(z.damage);
          }
        }
      } else if (z.owner === 'enemy' && (z.kind === 'lamentation_domain' || z.kind === 'enemy_fire' || z.kind === 'frost_sweep')) {
        z.tickCd -= dt;
        if (z.tickCd <= 0) {
          z.tickCd = 0.45;
          if (this.coopActive) {
            for (const actor of this.getLivingCoopActors()) {
              if (!actor.gliding && Math.hypot(actor.entity.x - z.x, actor.entity.y - z.y) < z.radius) {
                this.damageCoopActor(actor, z.damage);
              }
            }
          } else if (!this.phoebeGliding && !this.shorekeeperGliding && Math.hypot(active.x - z.x, active.y - z.y) < z.radius) {
            this.damagePlayer(z.damage);
          }
        }
      }
      if (z.life <= 0) {
        if (z.kind === 'hecate_petal_bomb' || z.kind === 'boss_red_circle') {
          this.shockwaves.push({ x: z.x, y: z.y, radius: 14, maxRadius: z.radius, life: 0.3, maxLife: 0.3, color: '#ff2a55', lineWidth: 8 });
          this.vfx.addGroundDecal('boss_crater', z.x, z.y, z.radius * 0.72, '#ff2a55', 3.6);
          if (this.coopActive) {
            for (const actor of this.getLivingCoopActors()) {
              if (Math.hypot(actor.entity.x - z.x, actor.entity.y - z.y) <= z.radius) this.damageCoopActor(actor, z.damage);
            }
          } else if (Math.hypot(active.x - z.x, active.y - z.y) <= z.radius) {
            this.damagePlayer(z.damage);
          }
        } else if (z.kind === 'music_bud') {
          this.shockwaves.push({ x: z.x, y: z.y, radius: 16, maxRadius: z.radius, life: 0.34, maxLife: 0.34, color: '#ff2a55', lineWidth: 9 });
          this.vfx.spawnSpiderLily(z.x, z.y, z.radius, 0.7, '#2d0013', '#ff2a55');
          this.vfx.addGroundDecal('lily_petals', z.x, z.y, z.radius * 0.72, '#ff2a55', 4.0);
          if (this.coopActive && this.coopRole === 'host') {
            this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'spider_lily', x: z.x, y: z.y, radius: z.radius, color: '#ff2a55' } });
          }
          for (const e of this.enemyHash.queryCircle(z.x, z.y, z.radius, this.queryBuf)) {
            this.dealDamage(e, z.damage, 'havoc', 'phrolova', 34);
          }
        }
        swapAndPop(this.groundZones, i);
      }
    }
  }

  private updateProjectiles(dt: number, enemyDt: number, active: CharacterEntity): void {
    const projs = this.projectilePool.active;
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      const step = p.owner === 'enemy' ? enemyDt : dt;
      p.life -= step;
      if (p.life <= 0) { this.projectilePool.releaseAt(i); continue; }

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

      // Phoebe Mirror Ring Refraction Pull + Triple Prism laser web + 【和光回唱】 2x rainbow beam (works for BOTH players in 2P co-op!)
      if ((p.owner === 'phoebe' || (this.coopActive && p.owner !== 'enemy')) && !p.ringRefracted && this.mirrorRings.length > 0) {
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

      // Solid stone pillar blocking & Interactive Obstacle triggers (Crystal Barrel, Firework Barrel, Ice Pillar!)
      let blocked = false;
      for (const ob of this.obstacles) {
        if (ob.broken) continue;
        if (this.selectedMapId === 'classic_auto' && ob.minStage > this.biomeStage) continue;
        if (Math.hypot(p.x - ob.x, p.y - ob.y) < ob.radius + p.radius) {
          if (ob.kind === 'pillar' && p.owner === 'enemy') {
            blocked = true;
            break;
          }
          if (ob.kind === 'crystal_barrel' && p.owner !== 'enemy' && ob.fuseTimer <= 0) {
            ob.fuseTimer = 0.5;
            this.pushJudgment('共鸣晶桶引信点燃! 0.5s!', '#fb923c');
          } else if (ob.kind === 'firework_barrel' && p.owner !== 'enemy' && ob.fuseTimer <= 0) {
            ob.fuseTimer = 0.35;
            this.pushJudgment('🎆 烟花桶引信点燃! 0.35s!', '#fb923c');
          } else if (ob.kind === 'ice_pillar' && p.owner !== 'enemy') {
            this.shatterIcePillar(ob);
            blocked = true;
            break;
          }
        }
      }
      if (blocked) { this.projectilePool.releaseAt(i); continue; }

      if (p.owner === 'enemy') {
        if (this.coopActive) {
          let reflected = false;
          for (const actor of this.getLivingCoopActors()) {
            if (actor.char === 'phoebe' && actor.shieldTimer > 0 && Math.hypot(p.x - actor.entity.x, p.y - actor.entity.y) < 76) {
              p.owner = 'phoebe';
              p.coopActor = actor.slot;
              p.parryable = false;
              p.homing = true;
              p.vx *= -1.8;
              p.vy *= -1.8;
              p.color = '#fde047';
              p.damage *= 2.4;
              actor.prayer = Math.min(100, actor.prayer + 18);
              this.particles.burstDirectional(p.x, p.y, Math.atan2(p.vy, p.vx), 8, ['#fde047', '#ffffff']);
              reflected = true;
              break;
            }
            if (actor.char === 'zani' && actor.guardTimer > 0 && Math.hypot(p.x - actor.entity.x, p.y - actor.entity.y) < 78) {
              p.owner = 'zani';
              p.coopActor = actor.slot;
              p.parryable = false;
              p.homing = true;
              p.vx *= -2.0;
              p.vy *= -2.0;
              p.color = '#f97316';
              p.damage *= 2.8;
              actor.blaze = Math.min(100, actor.blaze + 18);
              this.particles.burstDirectional(p.x, p.y, Math.atan2(p.vy, p.vx), 10, ['#fde047', '#f97316']);
              reflected = true;
              break;
            }
          }
          if (reflected) continue;
          let hitHero = false;
          for (const actor of this.getLivingCoopActors()) {
            if (Math.hypot(p.x - actor.entity.x, p.y - actor.entity.y) < actor.entity.radius + p.radius - 4) {
              this.damageCoopActor(actor, p.damage);
              hitHero = true;
              break;
            }
          }
          if (hitHero) this.projectilePool.releaseAt(i);
          continue;
        }
        // Phoebe Golden Hexagonal Dome Shield reflects projectiles & grants +18 Prayer!
        if (this.phoebeShieldTimer > 0 && Math.hypot(p.x - this.phoebe.x, p.y - this.phoebe.y) < 76) {
          p.owner = 'phoebe'; p.parryable = false; p.homing = true; p.vx *= -1.8; p.vy *= -1.8; p.color = '#fde047'; p.damage *= 2.4;
          this.phoebePrayer = Math.min(100, this.phoebePrayer + 18);
          this.particles.burstDirectional(p.x, p.y, Math.atan2(p.vy, p.vx), 8, ['#fde047', '#ffffff']);
          this.pushJudgment('棱镜折射! +18祈愿!', '#fde047');
          continue;
        }
        // Zani Tower Shield Guard blocks & counters enemy bubbles/projectiles into fiery counterbolts!
        if (this.zaniGuardTimer > 0 && this.leader === 'zani' && Math.hypot(p.x - this.zani.x, p.y - this.zani.y) < 78) {
          p.owner = 'zani'; p.parryable = false; p.homing = true; p.vx *= -2.0; p.vy *= -2.0; p.color = '#f97316'; p.damage *= 2.8;
          this.zaniBlaze = Math.min(100, this.zaniBlaze + 20);
          this.audio.playReverseCounter();
          this.particles.burstDirectional(p.x, p.y, Math.atan2(p.vy, p.vx), 10, ['#fde047', '#f97316']);
          this.pushJudgment('🛡️ 坚壁完美弹幕格挡! +20烈焰!', '#fb923c');
          continue;
        }
        // Prism Shield reflects enemy projectiles!
        if (this.prismShieldTimer > 0 && Math.hypot(p.x - active.x, p.y - active.y) < 76) {
          p.owner = 'echo'; p.vx *= -1.6; p.vy *= -1.6; p.color = '#c084fc'; p.damage *= 2; continue;
        }
        if (Math.hypot(p.x - active.x, p.y - active.y) < active.radius + p.radius - 4) {
          this.damagePlayer(p.damage);
          this.projectilePool.releaseAt(i);
        }
        continue;
      }

      let hit = false;
      if (p.kind === 'skewer_meteor') {
        this.lastHitSourceTag = 'skewer_meteor';
      }
      for (const e of this.enemyHash.queryCircle(p.x, p.y, p.radius + 10, this.queryBuf)) {
        if (p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);
        if (p.frazzleAdd) this.applyFrazzle(e, p.frazzleAdd);
        if (p.slowSec) e.slowTimer = Math.max(e.slowTimer, p.slowSec);
        if (p.kind === 'skewer_meteor') {
          e.freezeTimer = Math.max(e.freezeTimer, 1.25);
          this.particles.burst(e.x, e.y, 10, { colors: ['#fb923c', '#fde047', '#ef4444'], shape: 'flame', speedMax: 180 });
        }
        if (this.coopActive && p.coopActor && p.coopActor !== 'enemy') {
          const shooter = p.coopActor === 'p2' ? this.coopP2 : this.coopP1;
          if (shooter) this.dealCoopDamage(shooter, e, p.damage, p.element, p.vibDamage);
          else this.dealDamage(e, p.damage, p.element, p.owner, p.vibDamage);
        } else {
          this.dealDamage(e, p.damage, p.element, p.owner, p.vibDamage);
        }
        if (p.pierce > 0) p.pierce--;
        else { hit = true; break; }
      }
      this.lastHitSourceTag = 'normal';
      if (hit) this.projectilePool.releaseAt(i);
    }
  }

  private updateEnemies(dt: number, active: CharacterEntity): void {
    // O(N) SpatialHashGrid neighborhood separation so 200+ echoes spread smoothly (<0.25ms)
    if (this.enemies.length > 1) {
      this.enemyHash.resolveSeparation(this.enemies, 0.22, (e) => e.mimicDisguised || e.isBoss);
    }
    const all = this.allLivingTargets();
    for (let i = all.length - 1; i >= 0; i--) {
      const e = all[i];
      if (e.hp <= 0) {
        this.onEchoKilled(e);
        if (e.isBoss) this.boss = null;
        else {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) swapAndPop(this.enemies, idx);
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
          if (idx >= 0) swapAndPop(this.enemies, idx);
          continue;
        }
      }

      if (e.freezeTimer > 0) continue;

      const coopTarget = this.coopActive
        ? (this.mode === 'pvpve_race'
            ? (e.arenaZone === 1 ? this.coopP2 : this.coopP1)
            : this.getNearestCoopTarget(e.x, e.y, e.isElite || e.isRed120))
        : null;
      const targetEnt = coopTarget ? coopTarget.entity : active;
      const hurtTarget = (amt: number) => {
        if (coopTarget) this.damageCoopActor(coopTarget, amt);
        else this.damagePlayer(amt);
      };

      const dx = targetEnt.x - e.x;
      const dy = targetEnt.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dreadMult = this.hecatePhantom && !e.isBoss && this.getMetaphorLv('deadpan_dread') > 0 ? 0.5 : 1;
      const pvpveHaste =
        this.mode === 'pvpve_race' &&
        ((e.arenaZone === 0 && this.pvpveP1Chaos === 'haste' && this.pvpveP1ChaosSec > 0) ||
          (e.arenaZone === 1 && this.pvpveP2Chaos === 'haste' && this.pvpveP2ChaosSec > 0))
          ? 1.45
          : 1;
      const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1) * dreadMult * pvpveHaste;

      // Disguised Chest Mimic ambush!
      if (e.mimicDisguised) {
        if (dist <= 115) {
          e.mimicDisguised = false;
          e.aiState = 'chase';
          this.banter.triggerPair(2, 0, BANTER_LINES.mimic[0], 2.5, 0.5);
          hurtTarget(e.damage * (1 + this.getMetaphorLv('mimic_fortune') * 0.35));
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
            this.spawnProjectile({ owner: 'enemy', coopActor: 'enemy', kind: 'enemy_bubble', element: 'none', x: e.x, y: e.y - 10, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, radius: 9, damage: e.damage, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 3.2, maxLife: 3.2, rot: 0, rotSpeed: 0, color: '#7dd3fc', parryable: true });
          }
        }
      } else if (e.echoId === 'prism') {
        if (e.attackCd <= 0 && dist < 480) {
          e.attackCd = 3.2;
          const a = Math.atan2(dy, dx);
          const lx = e.x + Math.cos(a) * 420;
          const ly = e.y + Math.sin(a) * 420;
          this.lasers.push({ x1: e.x, y1: e.y - 12, x2: lx, y2: ly, color: e.prismElement === 'spectro' ? '#facc15' : '#a855f7', width: 8, life: 0.28, maxLife: 0.28, owner: 'enemy' });
          if (distToSegSq(targetEnt.x, targetEnt.y, e.x, e.y - 12, lx, ly) <= 22 ** 2) hurtTarget(e.damage);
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
            this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: targetEnt.x, y: targetEnt.y, radius: e.echoId === 'cuddle_wuddle' ? 92 : 76, life: 0.62, maxLife: 0.62, damage: e.damage, tickCd: 0, owner: 'enemy' });
          }
        }
      } else if (e.isBoss) {
        const prevBx = e.x;
        const prevBy = e.y;
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        const bSurface = resolveActiveMapTheme(this.selectedMapId, this.biomeStage).surface;
        if (bSurface === 'snow' || bSurface === 'starfield') {
          this.bossFootprintDist += Math.hypot(e.x - prevBx, e.y - prevBy);
          if (this.bossFootprintDist >= 64) {
            this.bossFootprintDist = 0;
            this.bossFootprintStep = (this.bossFootprintStep + 1) % 2;
            const bAng = Math.atan2(dy, dx);
            const side = this.bossFootprintStep === 0 ? -16 : 16;
            this.vfx.addFootprint(e.x - Math.sin(bAng) * side, e.y + Math.cos(bAng) * side, bAng, 13, bSurface === 'starfield', 5.0);
          }
        }
        const aggro = DIFFICULTY_DEFS[this.difficulty].bossAggroMult * (this.modeCtrl.hasCrisis('boss_aggro_up') ? 1.35 : 1);
        if ((e.echoId === 'sentry_construct' || e.echoId === 'jue') && e.laserActive) {
          e.aiTimer -= dt;
          e.laserAngle += dt * (e.echoId === 'jue' ? 1.25 : 1.45);
          const beamLen = e.echoId === 'jue' ? 620 : 460;
          const lx = e.x + Math.cos(e.laserAngle) * beamLen;
          const ly = e.y + Math.sin(e.laserAngle) * beamLen;
          this.lasers.push({
            x1: e.x,
            y1: e.y - 26,
            x2: lx,
            y2: ly,
            color: e.echoId === 'jue' ? '#38bdf8' : '#60a5fa',
            width: e.echoId === 'jue' ? 22 : 12,
            life: 0.08,
            maxLife: 0.08,
            owner: 'enemy',
          });
          if (e.echoId === 'jue') {
            this.lasers.push({ x1: e.x, y1: e.y - 26, x2: lx, y2: ly, color: '#fef08a', width: 8, life: 0.08, maxLife: 0.08, owner: 'enemy' });
          }
          if (distToSegSq(targetEnt.x, targetEnt.y, e.x, e.y - 26, lx, ly) <= (e.echoId === 'jue' ? 32 : 26) ** 2) {
            hurtTarget(e.damage * (e.echoId === 'jue' ? 0.85 : 0.75));
          }
          if (e.aiTimer <= 0) e.laserActive = false;
        }
        // Lorelei Day/Night Domain Cycle!
        if (e.echoId === 'lorelei') {
          e.loreleiCycleTimer = (e.loreleiCycleTimer ?? 7.5) - dt;
          if (!e.loreleiNightMode && e.staggerTimer <= 0) {
            // Day Mode: gentle periodic shield & HP regen (boosted under crisis)
            const regenMult = this.modeCtrl.hasCrisis('lorelei_night_deluge') ? 1.5 : 1.0;
            e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.0085 * regenMult * dt);
            e.loreleiShieldHp = Math.min(e.maxHp * 0.16, (e.loreleiShieldHp ?? 0) + e.maxHp * 0.025 * regenMult * dt);
          }
          if (e.loreleiCycleTimer <= 0) {
            e.loreleiNightMode = !e.loreleiNightMode;
            e.loreleiCycleTimer = e.loreleiNightMode ? 9.5 : 7.0;
            if (!e.loreleiNightMode) e.loreleiShieldHp = Math.round(e.maxHp * 0.14);
            this.shockwaves.push({
              x: e.x,
              y: e.y,
              radius: 22,
              maxRadius: 240,
              life: 0.42,
              maxLife: 0.42,
              color: e.loreleiNightMode ? '#6366f1' : '#fde047',
              lineWidth: 9,
            });
            this.pushJudgment(
              e.loreleiNightMode ? '🌙 洛蕾莱 · 永夜海歌（高密度可反弹弹幕!）' : '☀️ 洛蕾莱 · 白昼潮汐（回血护盾展开!）',
              e.loreleiNightMode ? '#818cf8' : '#fde047'
            );
          }
        }
        const bossDef = getBossDef(e.echoId);
        const phase2Ratio = bossDef?.phase2HpRatio ?? (e.echoId === 'nightmare_hecate' ? 0.5 : 0.3);
        if (e.echoId === 'nightmare_hecate' && e.phase === 1 && e.hp <= e.maxHp * phase2Ratio) {
          e.phase = 2;
          e.vibration = e.maxVibration;
          e.comboStep = 4;
          e.attackCd = 0.65;
          this.vfx.triggerDomainDim('43, 3, 19', 1.35, 0.5);
          if (this.coopActive && this.coopRole === 'host') {
            this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'domain_dim', x: e.x, y: e.y, color: '43, 3, 19', radius: 1.35 } });
          }
          this.pushJudgment('梦魇·赫卡忒 二阶段四连甩鞭!', '#ff2a55');
        }
        if ((e.echoId === 'sentry_construct' || e.echoId === 'dragon_of_dirge' || e.echoId === 'lorelei' || e.echoId === 'crownless' || e.echoId === 'jue') && e.phase === 1 && e.hp <= e.maxHp * phase2Ratio) {
          e.phase = 2;
          e.vibration = Math.max(e.vibration, e.maxVibration * 0.68);
          this.camera.addShake(15);
          const rgb =
            e.echoId === 'sentry_construct' ? '8, 47, 73'
            : e.echoId === 'dragon_of_dirge' ? '42, 13, 4'
            : e.echoId === 'lorelei' ? '12, 26, 68'
            : e.echoId === 'crownless' ? '38, 6, 56'
            : '22, 34, 62';
          const col = bossDef?.themeColor ?? '#fb923c';
          this.vfx.triggerDomainDim(rgb, 1.35, 0.5);
          if (this.coopActive && this.coopRole === 'host') {
            this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'domain_dim', x: e.x, y: e.y, color: rgb, radius: 1.35 } });
          }
          this.vfx.addGroundDecal('boss_crater', e.x, e.y, 170, col, 4.8);
          if (e.echoId === 'lorelei') {
            e.loreleiNightMode = true;
            e.loreleiCycleTimer = 14;
            this.groundZones.push({ id: this.nextEntityId++, kind: 'tidal_vortex', x: targetEnt.x, y: targetEnt.y, radius: 220, life: 8.0, maxLife: 8.0, damage: e.damage * 0.65, tickCd: 0.4, owner: 'enemy' });
          } else if (e.echoId === 'crownless') {
            e.comboStep = 5;
            e.attackCd = 0.55;
          } else if (e.echoId === 'jue') {
            for (let k = 0; k < 5; k++) {
              this.groundZones.push({ id: this.nextEntityId++, kind: 'jue_lightning_pillar', x: targetEnt.x + this.rng.range(-220, 220), y: targetEnt.y + this.rng.range(-180, 180), radius: 92, life: 1.0 + k * 0.22, maxLife: 1.0 + k * 0.22, damage: e.damage * 1.05, tickCd: 0, owner: 'enemy' });
            }
          }
          this.pushJudgment(`${BOSS_ECHO_META[e.echoId].name} · 二阶段狂暴觉醒!`, col);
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
              this.groundZones.push({ id: this.nextEntityId++, kind: 'frost_sweep', x: targetEnt.x, y: targetEnt.y, radius: 115, life: 2.8, maxLife: 2.8, damage: e.damage * 0.6, tickCd: 0.25, owner: 'enemy' });
            } else {
              for (let k = 0; k < 10; k++) {
                const a = (k * Math.PI * 2) / 10 + this.timeSec;
                this.spawnProjectile({ owner: 'enemy', coopActor: 'enemy', kind: 'enemy_bubble', element: 'none', x: e.x, y: e.y, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215, radius: 11, damage: e.damage, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 4, maxLife: 4, rot: 0, rotSpeed: 0, color: '#60a5fa', parryable: k % 2 === 0 });
              }
            }
          } else if (e.echoId === 'dragon_of_dirge') {
            e.attackCd = 2.85 / aggro;
            e.parryWindowTimer = 0.62;
            e.parryWindowMax = 0.62;
            e.comboStep = (e.comboStep + 1) % 2;
            if (e.comboStep === 0) {
              this.groundZones.push({ id: this.nextEntityId++, kind: 'lamentation_domain', x: targetEnt.x, y: targetEnt.y, radius: 155, life: 6.0, maxLife: 6.0, damage: e.damage * 0.7, tickCd: 0.25, owner: 'enemy' });
            } else {
              // Sky-dive parry ring + 3 tracking fire spikes!
              this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: targetEnt.x, y: targetEnt.y, radius: 120, life: 0.85, maxLife: 0.85, damage: e.damage * 1.15, tickCd: 0, owner: 'enemy' });
              const baseA = Math.atan2(dy, dx);
              for (let k = -1; k <= 1; k++) {
                const a = baseA + k * 0.3;
                this.spawnProjectile({ owner: 'enemy', coopActor: 'enemy', kind: 'enemy_spike', element: 'none', x: e.x, y: e.y, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270, radius: 12, damage: e.damage * 0.85, vibDamage: 0, critChance: 0, pierce: 0, bouncesLeft: 0, life: 3.4, maxLife: 3.4, rot: a, rotSpeed: 0, color: '#fb923c', parryable: true });
              }
            }
          } else if (e.echoId === 'lorelei') {
            // Lorelei: Night high-density reflectable bubble & note barrage + Phase 2 Tidal Vortex!
            const nightBoost = e.loreleiNightMode || e.phase >= 2;
            const deluge = this.modeCtrl.hasCrisis('lorelei_night_deluge');
            e.attackCd = (nightBoost ? (deluge ? 1.45 : 1.85) : 2.55) / aggro;
            e.parryWindowTimer = 0.58;
            e.parryWindowMax = 0.58;
            const baseA = Math.atan2(dy, dx);
            const count = nightBoost ? (deluge ? 12 : 9) : 5;
            for (let k = 0; k < count; k++) {
              const offset = (k - (count - 1) / 2) * (nightBoost ? 0.22 : 0.26);
              const a = baseA + offset + (e.phase >= 2 ? Math.sin(this.timeSec * 3) * 0.14 : 0);
              const spdB = nightBoost ? 235 : 195;
              this.spawnProjectile({
                owner: 'enemy',
                coopActor: 'enemy',
                kind: 'enemy_bubble',
                element: 'none',
                x: e.x,
                y: e.y - 16,
                vx: Math.cos(a) * spdB,
                vy: Math.sin(a) * spdB,
                radius: 12,
                damage: e.damage * 0.85,
                vibDamage: 0,
                critChance: 0,
                pierce: 0,
                bouncesLeft: 0,
                life: 4.2,
                maxLife: 4.2,
                rot: a,
                rotSpeed: 2.5,
                color: k % 2 === 0 ? '#38bdf8' : '#a78bfa',
                parryable: true,
              });
            }
            if (e.phase >= 2 && this.modeCtrl.activeDrillKind !== 'lorelei' && this.rng.chance(0.48)) {
              this.groundZones.push({ id: this.nextEntityId++, kind: 'tidal_vortex', x: targetEnt.x, y: targetEnt.y, radius: 195, life: 5.5, maxLife: 5.5, damage: e.damage * 0.62, tickCd: 0.4, owner: 'enemy' });
            }
          } else if (e.echoId === 'crownless') {
            // Crownless: Signature 5-Hit Parry Spear Dance (五连疾风枪舞) + Phase 2 Shadow Backstab!
            const hyper = this.modeCtrl.hasCrisis('crownless_hyper_chain');
            if (e.comboStep > 0) {
              e.comboStep--;
              // Lunge rapidly toward player with crisp Yellow-White Parry Ring!
              const stepA = Math.atan2(dy, dx);
              const lunge = Math.min(Math.max(40, dist - 78), 210);
              e.x += Math.cos(stepA) * lunge;
              e.y += Math.sin(stepA) * lunge;
              e.parryWindowTimer = hyper ? 0.44 : 0.54;
              e.parryWindowMax = e.parryWindowTimer;
              e.attackCd = (hyper ? 0.52 : 0.68) / Math.max(0.9, Math.min(1.22, aggro));
              this.shockwaves.push({ x: e.x, y: e.y, radius: 20, maxRadius: 190, life: 0.26, maxLife: 0.26, color: '#a855f7', lineWidth: 8 });
              this.vfx.addSlashRibbon(e.x, e.y - 20, stepA, 1.55, 130, '#3b0764', '#a855f7', 24, 0.26);
              if (e.comboStep === 0) {
                if (this.modeCtrl.activeDrillKind === 'crownless') {
                  e.comboStep = 5;
                  e.attackCd = 1.15;
                } else {
                  e.attackCd = (e.phase >= 2 ? 1.85 : 2.4) / aggro;
                }
              }
            } else {
              // Start a fresh 5-hit flurry, OR in Phase 2 shadow-blink behind player!
              if (e.phase >= 2 && this.rng.chance(0.45)) {
                const behindA = Math.atan2(dy, dx) + Math.PI;
                e.x = clamp(targetEnt.x + Math.cos(behindA) * 115, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
                e.y = clamp(targetEnt.y + Math.sin(behindA) * 115, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
                this.particles.burst(e.x, e.y - 18, 18, { colors: ['#a855f7', '#ff2a55', '#ffffff'], shape: 'spark', speedMax: 280 });
                this.groundZones.push({ id: this.nextEntityId++, kind: 'boss_red_circle', x: targetEnt.x, y: targetEnt.y, radius: 135, life: 0.78, maxLife: 0.78, damage: e.damage * 1.15, tickCd: 0, owner: 'enemy' });
                e.parryWindowTimer = 0.52;
                e.parryWindowMax = 0.52;
                e.comboStep = 3;
                e.attackCd = 0.75 / aggro;
                this.pushJudgment('⚡ 无冠者瞬移背刺暗雷砸地!', '#c084fc');
              } else {
                e.comboStep = 5;
                e.attackCd = 0.25;
                this.pushJudgment('⚔ 无冠者 · 五连疾风枪舞! 连续按 Space!', '#a855f7');
              }
            }
          } else if (e.echoId === 'jue') {
            // Jué (岁主·角): Golden Time-Stasis Clock + Sweeping Dragon Breath + Phase 2 Sky Lightning Pillars!
            const storm = this.modeCtrl.hasCrisis('jue_chronos_storm');
            e.attackCd = (e.phase >= 2 ? (storm ? 2.1 : 2.6) : 3.1) / aggro;
            e.parryWindowTimer = 0.62;
            e.parryWindowMax = 0.62;
            e.comboStep = (e.comboStep + 1) % 3;
            if (e.comboStep === 0) {
              // Cast Golden Clockwork Time-Stasis field!
              this.groundZones.push({ id: this.nextEntityId++, kind: 'time_stasis', x: targetEnt.x, y: targetEnt.y, radius: 195, life: 6.5, maxLife: 6.5, damage: 0, tickCd: 9, owner: 'enemy' });
              this.pushJudgment('⏳ 岁主·角展开「时序凝滞结界」!', '#fde047');
            } else if (e.comboStep === 1) {
              // Sweeping Sky-Thunder Dragon Breath laser across arena!
              e.laserActive = true;
              e.aiTimer = 2.45;
              e.laserAngle = Math.atan2(dy, dx) - 0.85;
              this.pushJudgment('⚡ 天雷龙息横扫!', '#38bdf8');
            } else {
              // Sky Lightning Pillars barrage!
              const pillars = e.phase >= 2 ? (storm ? 6 : 4) : 3;
              for (let p = 0; p < pillars; p++) {
                this.groundZones.push({
                  id: this.nextEntityId++,
                  kind: 'jue_lightning_pillar',
                  x: targetEnt.x + (p === 0 ? 0 : this.rng.range(-230, 230)),
                  y: targetEnt.y + (p === 0 ? 0 : this.rng.range(-190, 190)),
                  radius: 94,
                  life: 0.95 + p * 0.24,
                  maxLife: 0.95 + p * 0.24,
                  damage: e.damage * 1.05,
                  tickCd: 0,
                  owner: 'enemy',
                });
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
                    this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: targetEnt.x + this.rng.range(-180, 180), y: targetEnt.y + this.rng.range(-150, 150), radius: 88, life: 1.0 + p * 0.2, maxLife: 1.0 + p * 0.2, damage: e.damage, tickCd: 0, owner: 'enemy' });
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
                  this.groundZones.push({ id: this.nextEntityId++, kind: 'hecate_petal_bomb', x: targetEnt.x + this.rng.range(-150, 150), y: targetEnt.y + this.rng.range(-130, 130), radius: 85, life: 1.0 + p * 0.25, maxLife: 1.0 + p * 0.25, damage: e.damage, tickCd: 0, owner: 'enemy' });
                }
              }
            }
          }
        }
      }

      if (!e.isBoss && !e.mimicDisguised) this.resolvePillarCollisions(e);
      e.x = clamp(e.x, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      e.y = clamp(e.y, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      if (this.coopActive) {
        for (const actor of this.getLivingCoopActors()) {
          if (Math.hypot(actor.entity.x - e.x, actor.entity.y - e.y) < e.radius + actor.entity.radius - 6) {
            this.damageCoopActor(actor, e.damage);
          }
        }
      } else if (dist < e.radius + active.radius - 6 && !this.shorekeeperGliding) {
        this.damagePlayer(e.damage);
      }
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

    if (this.mode === 'pvpve_race' && e.arenaZone !== undefined) {
      const ptsGain = e.isRed120 ? 30 : e.isElite ? 22 : 12;
      const scoreGain = e.isRed120 ? 250 : e.isElite ? 160 : 85;
      if (e.arenaZone === 0) {
        this.pvpveP1Pts = Math.min(150, this.pvpveP1Pts + ptsGain);
        this.pvpveP1Score += scoreGain;
      } else {
        this.pvpveP2Pts = Math.min(150, this.pvpveP2Pts + ptsGain);
        this.pvpveP2Score += scoreGain;
      }
      return;
    }

    if (e.isBoss) {
      this.pendingDpsMarker = 'boss';
      const bid = e.echoId as BossId;
      this.defeatedBosses.push(bid);
      if (this.mode === 'hologram_rush') {
        this.ghostRecorder.recordBossSplit(this.timeSec);
        if (this.modeCtrl.bossRushStage < this.modeCtrl.bossRushQueue.length - 1) {
          this.modeCtrl.bossRushInterlude = 3.0;
          this.pushJudgment(`击败 ${BOSS_ECHO_META[bid].name}! 3秒后迎来下一位!`, '#fde047');
        } else {
          this.finishRun(true);
        }
      } else if (this.mode === 'custom_stage') {
        const otherBossAlive = this.allLivingTargets().some((t) => t.id !== e.id && t.isBoss && t.hp > 0);
        if (!otherBossAlive) {
          this.finishRun(true);
        } else {
          this.pushJudgment(`击败 ${BOSS_ECHO_META[bid].name}！继续击溃剩余 Boss！`, '#fde047');
        }
      } else if (this.mode === 'finale_rush') {
        if (this.modeCtrl.finaleStage < FINALE_RUSH_ORDER.length - 1) {
          this.enterFinaleSupplyStation();
        } else {
          this.finishRun(true);
        }
      } else if (this.mode === 'tower' || this.mode === 'training' || this.mode === 'illusive') {
        // Tower advances via 3 reward doors; Illusive advances via room-clear check; training stays open!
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
    // Zani RMB 【坚壁 · 盾反架势】 Perfect Guard Parry on incoming hit!
    if (this.zaniGuardTimer > 0 && active.id === 'zani') {
      this.tryZaniGuardParry(active, active.x, active.y, false);
      return;
    }
    // Shorekeeper RMB 【星穹折射】 absorbs hit & knocks back enemies!
    if (this.shorekeeperShieldTimer > 0 && active.id === 'shorekeeper') {
      active.invulnTimer = 0.45;
      this.audio.playMirrorRing();
      this.shockwaves.push({ x: active.x, y: active.y - 18, radius: 16, maxRadius: 185, life: 0.34, maxLife: 0.34, color: '#38bdf8', lineWidth: 9 });
      for (const e of this.enemyHash.queryCircle(active.x, active.y, 185, this.queryBuf)) {
        this.dealDamage(e, 130, 'spectro', 'shorekeeper', 48);
      }
      this.pushJudgment('✦ 星穹折射吸收并反震!', '#38bdf8');
      return;
    }
    // Phoebe RMB Golden Hexagonal Dome absorbs hit into +18 Prayer!
    if (this.phoebeShieldTimer > 0 && active.id === 'phoebe') {
      this.phoebePrayer = Math.min(100, this.phoebePrayer + 18);
      active.invulnTimer = 0.35;
      this.audio.playMirrorRing();
      this.particles.burst(active.x, active.y - 24, 10, { colors: ['#fde047', '#ffffff'], shape: 'star', speedMax: 200 });
      this.pushJudgment('穹顶壁垒吸收! +18祈愿', '#fde047');
      return;
    }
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
    this.crownlessNoHitParryStreak = 0;
    const frostTwoPc = computeSonataBonuses(this.equippedEchoes).some((s) => s.id === 'freezing_frost' && s.twoPc);
    const shieldPotencyMult = frostTwoPc ? 0.82 : 1.0; // 凝夜白霜 2pc: 护盾强效减伤 +20%!
    const armorMult = (this.hoartoiseArmorTimer > 0 ? 0.5 : 1) * shieldPotencyMult;
    const defMult = 100 / (100 + this.getEchoStats().flatDef * 0.4);
    const qMult = 1 + this.getMetaphorLv('counter_quake') * 0.15;
    const curseMult = this.mode === 'illusive' ? this.getIllusiveBonuses().dmgTakenMult : 1;
    const dmg = Math.max(4, Math.round(raw * armorMult * defMult * qMult * curseMult));
    this.hp -= dmg;
    active.invulnTimer = 0.75;
    active.hitFlash = 0.25;
    active.hitStunTimer = 0.24;
    this.combo = 0;
    const pen = this.style.penalizeHit();
    this.camera.addShake(9);
    this.audio.playPlayerHurt();
    this.particles.spawnDamage(active.x, active.y - 68, `-${dmg} (${pen.prevRank}→${pen.newRank})`, { crit: true, color: '#ff6b81', size: 22 });
    if (this.hp <= 0) {
      // Shorekeeper Stellar Domain Fatal-Hit Cheat-Death (S0..S5: 1 charge; S6 Stage 3: 2 charges!)
      if (this.shorekeeperReviveCharges > 0) {
        this.shorekeeperReviveCharges--;
        this.hp = Math.max(1, Math.round(this.maxHp * 0.30));
        active.invulnTimer = 2.2;
        this.audio.playLiberation();
        this.camera.layeredFreeze(4);
        this.camera.triggerImpactFrame('cyan_white', 2);
        this.shockwaves.push({ x: active.x, y: active.y, radius: 22, maxRadius: 340, life: 0.6, maxLife: 0.6, color: '#38bdf8', lineWidth: 14 });
        this.vfx.spawnFeathers(active.x, active.y - 24, '#38bdf8', 22);
        this.banter.setEmote('shorekeeper', 0, '绝不会让你倒下——星域庇护生效！', 3.2, 1.0);
        this.pushJudgment(
          this.shorekeeperReviveCharges > 0
            ? '🦋 S6·终极星域免死保命!! (剩余 1 次双重庇护!)'
            : '🦋 终极星域免死保命!! 锁血回复 30% HP + 2.2s 无敌!',
          '#7dd3fc'
        );
        return;
      }
      this.hp = 0;
      this.finishRun(false);
    }
  }

  private updatePickups(dt: number, active: CharacterEntity): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { swapAndPop(this.pickups, i); continue; }
      if (this.coopActive && this.coopP1 && this.coopP2) {
        // Shared drops, independent pickup per player (xp shared; ticket/skewer tracked per player!)
        if (pk.kind === 'xp') {
          const near = this.getNearestCoopTarget(pk.x, pk.y).entity;
          const dx = near.x - pk.x; const dy = near.y - pk.y; const d = Math.hypot(dx, dy) || 1;
          if (d < 165 || pk.magnetized) { pk.magnetized = true; pk.vx = (dx / d) * 480; pk.vy = (dy / d) * 480; }
          pk.x += pk.vx * dt; pk.y += pk.vy * dt;
          if (d < 36) {
            this.xp += pk.value;
            swapAndPop(this.pickups, i);
            if (this.xp >= this.xpNext) this.levelUp();
          }
          continue;
        }
        // Skewer & Ticket: each player can independently pick up their own share!
        const checkPlayer = (actor: CoopCombatantState | null, flag: 'pickedByP1' | 'pickedByP2' | 'pickedByP3') => {
          if (!actor || pk[flag] || actor.downedTimer > 0) return;
          const d = Math.hypot(actor.entity.x - pk.x, actor.entity.y - pk.y);
          if (d < 46) {
            pk[flag] = true;
            if (pk.kind === 'skewer') {
              const blockSkewer = this.modeCtrl.hasCrisis('no_skewer') || (this.mode === 'tower' && this.modeCtrl.towerAffix.id === 'crit_no_heal');
              if (!blockSkewer) {
                actor.hp = Math.min(actor.maxHp, actor.hp + pk.value);
                this.metaSave.cumulativeStats.skewers += 1;
              }
            } else {
              this.runTickets += pk.value;
            }
          }
        };
        checkPlayer(this.coopP1, 'pickedByP1');
        checkPlayer(this.coopP2, 'pickedByP2');
        checkPlayer(this.coopP3, 'pickedByP3');
        const allPicked =
          Boolean(pk.pickedByP1) &&
          (!this.coopP2 || Boolean(pk.pickedByP2)) &&
          (!this.coopP3 || Boolean(pk.pickedByP3));
        if (allPicked) swapAndPop(this.pickups, i);
        continue;
      }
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
        swapAndPop(this.pickups, i);
      }
    }
  }

  private levelUp(): void {
    this.xp -= this.xpNext;
    this.level++;
    this.xpNext = Math.round(52 + this.level * 26);
    this.forceGoldNextLevelUp = false;
    if (this.coopActive) {
      this.startCoopLevelUpSync();
      return;
    }
    this.openLevelUpChoices();
  }

  private rollThreeUpgradeChoices(forceGold: boolean): UpgradeChoice[] {
    const available = [...ALL_METAPHOR_IDS].filter((id) => (this.metaphors.get(id) ?? 0) < METAPHOR_DEFS[id].maxLevel);
    const goldPool = available.filter((id) => METAPHOR_DEFS[id].isMetamorphosis);
    const normalPool = available.filter((id) => !METAPHOR_DEFS[id].isMetamorphosis);
    this.rng.shuffle(goldPool);
    this.rng.shuffle(normalPool);
    const picked: UpgradeMetaphorId[] = [];
    if ((this.forceAllMetamorph || forceGold) && goldPool.length > 0) {
      picked.push(...goldPool.slice(0, 3));
    } else {
      if (goldPool.length > 0) picked.push(goldPool[0]);
      const rest = [...goldPool.slice(1), ...normalPool];
      this.rng.shuffle(rest);
      while (picked.length < 3 && rest.length > 0) picked.push(rest.shift()!);
    }
    return picked.map((id) => {
      const d = METAPHOR_DEFS[id];
      return { id, name: d.name, owner: d.owner, level: (this.metaphors.get(id) ?? 0) + 1, maxLevel: d.maxLevel, icon: d.icon, tag: d.tag, description: d.description, tradeoff: d.tradeoff, flavor: d.flavor, isMetamorphosis: d.isMetamorphosis };
    });
  }

  private startCoopLevelUpSync(): void {
    if (this.coopRole !== 'host') return;
    this.camera.reset(this.getShakeDomTargets());
    this.audio.playLevelUp();
    this.upgradeChoices = this.rollThreeUpgradeChoices(this.forceGoldNextLevelUp);
    this.coopLevelUpP2Choices = this.rollThreeUpgradeChoices(this.forceGoldNextLevelUp);
    this.coopLevelUpP3Choices = this.rollThreeUpgradeChoices(this.forceGoldNextLevelUp);
    this.forceGoldNextLevelUp = false;
    this.coopLevelUpActive = true;
    this.coopLevelUpSec = 20.0;
    this.coopLevelUpP1Done = false;
    this.coopLevelUpP2Done = !this.coopP2;
    this.coopLevelUpP3Done = !this.coopP3;
    if (this.coopP2) {
      this.coopNet.send({ t: 'LEVELUP_START', level: this.level, choices: this.coopLevelUpP2Choices, sec: 20 }, 'p2');
    }
    if (this.coopP3) {
      this.coopNet.send({ t: 'LEVELUP_START', level: this.level, choices: this.coopLevelUpP3Choices, sec: 20 }, 'p3');
    }
    this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
    this.emitHud();
  }

  public selectCoopUpgrade(id: UpgradeMetaphorId): void {
    if (!this.coopActive) {
      this.selectUpgrade(id);
      return;
    }
    if (this.coopRole === 'host') {
      if (!this.coopLevelUpActive || this.coopLevelUpP1Done) return;
      this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
      this.coopP1?.metaphors.set(id, (this.coopP1.metaphors.get(id) ?? 0) + 1);
      this.coopLevelUpP1Done = true;
      if (this.isAllCoopLevelUpDone()) {
        this.finishCoopLevelUp();
      } else {
        this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
        this.emitHud();
      }
    } else if (this.coopClientLevelUp && !this.coopClientLevelUp.myPicked) {
      this.coopClientLevelUp = { ...this.coopClientLevelUp, myPicked: true };
      this.coopNet.send({ t: 'LEVELUP_PICK', id });
      this.emitHud();
    }
  }

  private finishCoopLevelUp(): void {
    this.coopLevelUpActive = false;
    this.coopLevelUpSec = 0;
    this.coopLevelUpP1Done = false;
    this.coopLevelUpP2Done = false;
    this.coopLevelUpP3Done = false;
    this.loop?.resetClock();
    this.input.clearPending();
    this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
    this.emitHud();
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
      if (r.life <= 0) swapAndPop(this.shockwaves, i);
      else r.radius = r.maxRadius * (1 - Math.pow(r.life / r.maxLife, 3));
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      if ((this.lasers[i].life -= dt) <= 0) swapAndPop(this.lasers, i);
    }
    for (let i = this.overheadBubbles.length - 1; i >= 0; i--) {
      if ((this.overheadBubbles[i].life -= dt) <= 0) swapAndPop(this.overheadBubbles, i);
    }
  }

  private findNearestEnemy(x: number, y: number, maxD: number): EchoEnemyEntity | null {
    return this.enemyHash.queryNearest(x, y, maxD, (e) => !e.mimicDisguised);
  }

  private finishRun(victory: boolean): void {
    this.audio.stop();
    this.beatAnalyzer.pauseOrStopPlayback();
    if (this.mode === 'hologram_rush' && victory && !this.coopActive) {
      const targetName =
        this.modeCtrl.hologramTargetBoss === 'classic_trio'
          ? '全息三连'
          : BOSS_ECHO_META[this.modeCtrl.hologramTargetBoss]?.name ?? '全息速通';
      const data = this.ghostRecorder.finalize(this.timeSec, `${targetName} ${this.timeSec.toFixed(2)}s`);
      this.lastGhostCode = encodeGhostCode(data);
    } else {
      this.ghostRecorder.stop();
    }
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
    if (this.mode === 'illusive' && !this.coopActive) {
      clearIllusiveSuspendedRun();
    }
    const mult = DIFFICULTY_DEFS[this.difficulty].ticketMult;
    const ticketsEarned = Math.round((this.runTickets + this.timeSec / 12 + (victory ? 160 : 0)) * mult);
    const astriteEarned = Math.round(
      (victory ? 320 : 80) +
      this.redMobsKilled * 160 +
      (this.mode === 'hologram_rush' && victory ? (calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)) * 30) : 0) +
      (this.mode === 'finale_rush' ? (victory ? 680 : this.modeCtrl.finaleStage * 80) : 0) +
      (this.mode === 'illusive' ? (victory ? 640 : (this.illusiveState?.floorCleared ?? 0) * 35) : 0) +
      (this.mode === 'tower' ? this.modeCtrl.towerTotalStars * 25 : 0) +
      Math.floor(this.kills / 10) * 5
    );
    const prevAchSet = new Set(this.metaSave.unlockedAchievements);
    const phoebeW = this.metaSave.equippedWeapons.phoebe;
    const phrolovaW = this.metaSave.equippedWeapons.phrolova;
    const hologramStars = this.mode === 'hologram_rush' ? calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)) : undefined;
    const hologramEmblem = (victory && this.difficulty === 'hologram') || (victory && this.mode === 'hologram_rush') || (victory && this.mode === 'finale_rush');
    const summary: RunSummary = {
      victory,
      endless: this.isEndless,
      seed: this.currentSeed,
      mode: this.mode,
      difficulty: this.difficulty,
      survivalSec: Math.round(this.timeSec),
      exactTimeSec: Number(this.timeSec.toFixed(2)),
      hologramStars,
      hologramTargetBoss: this.mode === 'hologram_rush' ? this.modeCtrl.hologramTargetBoss : undefined,
      finaleRushCleared: this.mode === 'finale_rush' && victory,
      finaleRushStageReached: this.mode === 'finale_rush' ? (victory ? 6 : this.modeCtrl.finaleStage + 1) : undefined,
      illusiveCleared: this.mode === 'illusive' && victory,
      illusiveFloorReached: this.mode === 'illusive' ? (victory ? 15 : (this.illusiveState?.floorCleared ?? 1)) : undefined,
      illusiveRelicIds: this.mode === 'illusive' ? (this.illusiveState?.relics.filter((r) => ILLUSIVE_RELIC_MAP[r.id]?.rarity !== 'curse').map((r) => r.id) ?? []) : undefined,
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
      title:
        this.mode === 'illusive' && victory
          ? '👑 深坠异想奇境 · 15 层制霸'
          : this.mode === 'finale_rush' && victory
            ? '👑 6 Boss 终焉制霸 · 共鸣之巅'
          : hologramEmblem
            ? '全息6·双生共鸣传说'
            : this.redMobsKilled > 0
              ? '屠红名战神'
              : victory
                ? '拉古那协奏冠军'
                : '声骸觉醒见习生',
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
        zani: Math.round(this.zaniDamage),
        shorekeeper: Math.round(this.shorekeeperDamage),
        hecate: Math.round(this.hecateDamage),
        echo: Math.round(this.echoDamage),
        reaction: Math.round(this.reactionDamage),
      },
      parryAttempts: Math.max(this.parryCount, this.parryAttempts),
      equippedPhoebeWeapon: phoebeW && (this.metaSave.weapons[phoebeW] ?? 0) > 0 ? { id: phoebeW, refine: this.metaSave.weapons[phoebeW]! } : null,
      equippedPhrolovaWeapon: phrolovaW && (this.metaSave.weapons[phrolovaW] ?? 0) > 0 ? { id: phrolovaW, refine: this.metaSave.weapons[phrolovaW]! } : null,
      equippedTitleId: this.metaSave.equippedTitleId,
      phoebeSkinId: this.metaSave.equippedSkins.phoebe,
      phrolovaSkinId: this.metaSave.equippedSkins.phrolova,
      squadRoster: [...this.squadRoster],
      squadSkins: {
        phoebe: this.metaSave.equippedSkins.phoebe,
        phrolova: this.metaSave.equippedSkins.phrolova,
        zani: this.metaSave.equippedSkins.zani,
        shorekeeper: this.metaSave.equippedSkins.shorekeeper,
      },
      squadWeapons: {
        phoebe: phoebeW && (this.metaSave.weapons[phoebeW] ?? 0) > 0 ? { id: phoebeW, refine: this.metaSave.weapons[phoebeW]! } : null,
        phrolova: phrolovaW && (this.metaSave.weapons[phrolovaW] ?? 0) > 0 ? { id: phrolovaW, refine: this.metaSave.weapons[phrolovaW]! } : null,
        zani: this.metaSave.equippedWeapons.zani ? { id: this.metaSave.equippedWeapons.zani, refine: Math.max(1, this.metaSave.weapons[this.metaSave.equippedWeapons.zani] ?? 1) } : null,
        shorekeeper: this.metaSave.equippedWeapons.shorekeeper ? { id: this.metaSave.equippedWeapons.shorekeeper, refine: Math.max(1, this.metaSave.weapons[this.metaSave.equippedWeapons.shorekeeper] ?? 1) } : null,
      },
      newlyUnlockedAchievements: [],
      ghostCode: this.mode === 'hologram_rush' && victory ? (this.lastGhostCode ?? undefined) : undefined,
      ghostDeltaSec:
        this.mode === 'hologram_rush' && victory && this.activeGhost
          ? Number((this.timeSec - this.activeGhost.totalTimeSec).toFixed(2))
          : undefined,
      workshopCode: this.mode === 'custom_stage' ? this.workshopCode : undefined,
      workshopTitle: this.mode === 'custom_stage' ? this.workshopConfig?.title : undefined,
      coopSummary:
        this.coopActive && this.coopP1 && (this.coopP2 || this.coopP3)
          ? (() => {
              const packRecap = (a: CoopCombatantState) => ({
                slot: a.slot,
                char: a.char,
                skinId: a.skinId,
                weaponId: a.weaponId,
                weaponRefine: a.weaponRefine,
                titleId: a.titleId ?? null,
                resonanceChain: a.resonanceChain,
                damage: Math.round(a.damageDealt),
                parries: a.parries,
                perfectDodges: a.perfectDodges,
                rescues: a.rescues,
                peakDps: Math.round(a.peakDps),
                disruptionsSent: a.disruptionsSent,
              });
              const p2Recap = this.coopP2 ? packRecap(this.coopP2) : packRecap(this.coopP3!);
              const p3Recap = this.coopP2 && this.coopP3 ? packRecap(this.coopP3) : undefined;
              return {
                roomCode: this.coopNet.roomCode || 'COOP',
                playerCount: p3Recap ? (3 as const) : (2 as const),
                overloadCount: this.coopOverloadCount,
                p1: packRecap(this.coopP1!),
                p2: p2Recap,
                p3: p3Recap,
                pvpve:
                  this.mode === 'pvpve_race'
                    ? {
                        winnerSlot: this.pvpveWinner?.slot ?? (victory ? 'p1' : 'p2'),
                        reason: this.pvpveWinner?.reason ?? (victory ? '率先清完 5 波怪潮！' : '竞速分出胜负！'),
                        p1Waves: this.pvpveP1Wave,
                        p2Waves: this.pvpveP2Wave,
                        p1Score: this.pvpveP1Score,
                        p2Score: this.pvpveP2Score,
                        p1Disruptions: this.coopP1!.disruptionsSent,
                        p2Disruptions: this.coopP2?.disruptionsSent ?? 0,
                      }
                    : undefined,
              };
            })()
          : undefined,
    };
    this.metaSave = applyRunToMeta(this.metaSave, summary);
    summary.newlyUnlockedAchievements = this.metaSave.unlockedAchievements.filter((id) => !prevAchSet.has(id));
    this.summary = summary;
    this.phase = victory ? 'victory' : 'gameover';
    if (this.coopActive && this.coopRole === 'host' && summary.coopSummary) {
      this.coopNet.send({
        t: 'MATCH_END',
        victory,
        kills: this.kills,
        timeSec: this.timeSec,
        p1Dmg: summary.coopSummary.p1.damage,
        p2Dmg: summary.coopSummary.p2.damage,
        p3Dmg: summary.coopSummary.p3?.damage,
        parryCount: this.parryCount,
        staggerCount: this.staggerCount,
        perfectDodges: this.perfectDodges,
        hologramStars,
        towerFloor: summary.towerFloor,
        towerStars: summary.towerStars,
        dpsSamples: summary.dpsSamples.slice(-60),
        peakDps: summary.peakDps,
        damageBreakdown: summary.damageBreakdown,
        coopSummary: summary.coopSummary,
      });
    }
    this.emitHud();
  }

  private buildRadarDots(): RadarDot[] {
    const coopActors = this.getAllCoopActors();
    if (this.coopActive && coopActors.length >= 2) {
      const isClient = this.coopRole === 'client';
      const me = this.getLocalCoopActor() ?? coopActors[0];
      const dots: RadarDot[] = [{ nx: me.entity.x / WORLD_W, ny: me.entity.y / WORLD_H, kind: 'player' }];
      if (this.mode !== 'pvpve_race') {
        for (const a of coopActors) {
          if (a.slot !== me.slot) dots.push({ nx: a.entity.x / WORLD_W, ny: a.entity.y / WORLD_H, kind: 'teammate' });
        }
      }
      const dropSrc = isClient ? this.coopSync.clientDrops : this.echoDrops;
      for (const d of dropSrc) dots.push({ nx: d.x / WORLD_W, ny: d.y / WORLD_H, kind: 'echo_drop' });
      if (this.biomeStage === 3) for (const s of this.spotlights) dots.push({ nx: s.x / WORLD_W, ny: s.y / WORLD_H, kind: 'spotlight', r: s.radius / WORLD_W });
      const enemySrc = isClient ? Array.from(this.coopSync.clientEnemies.values()) : this.allLivingTargets();
      for (const e of enemySrc) {
        if (e.isBoss) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'boss' });
        else if (e.isRed120) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'red120' });
        else if (e.isShiny) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'shiny' });
        else if (e.mimicDisguised) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'chest' });
        else if (e.isElite) dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'elite' });
        else dots.push({ nx: e.x / WORLD_W, ny: e.y / WORLD_H, kind: 'enemy' });
      }
      return dots;
    }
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

  private buildSoloHeroRenderItem(char: CharacterId): SoloHeroRenderItem {
    const skinId = this.metaSave.equippedSkins[char];
    const skinDef = SKIN_DEFS[skinId];
    const entity = this.getHeroEntity(char);
    const anim =
      char === 'phoebe' ? this.lastPhoebeAnim
      : char === 'phrolova' ? this.lastPhrolovaAnim
      : char === 'zani' ? this.lastZaniAnim
      : this.lastShorekeeperAnim;
    const actionPose: HeroActionPose =
      char === 'phoebe' ? this.phoebeActionPose
      : char === 'phrolova' ? this.phrolovaActionPose
      : char === 'zani' ? this.zaniActionPose
      : this.shorekeeperActionPose;
    const facingLeft =
      char === 'phoebe' ? this.phoebeFacingLeft
      : char === 'phrolova' ? this.phrolovaFacingLeft
      : char === 'zani' ? this.zaniFacingLeft
      : this.shorekeeperFacingLeft;
    const weaponSwing =
      char === 'phoebe' ? this.phoebeWeaponSwing
      : char === 'phrolova' ? this.phrolovaWeaponSwing
      : char === 'zani' ? this.zaniWeaponSwing
      : this.shorekeeperWeaponSwing;
    const aimAngle =
      char === 'phoebe' ? this.phoebeAimAngle
      : char === 'phrolova' ? this.phrolovaAimAngle
      : char === 'zani' ? this.zaniAimAngle
      : this.shorekeeperAimAngle;
    return {
      char,
      entity,
      anim,
      skinId,
      weaponId: this.metaSave.equippedWeapons[char],
      actionPose,
      facingLeft,
      weaponSwing,
      aimAngle,
      haloColor: skinDef?.haloColor,
      trailColor: skinDef?.trailColor,
      shieldActive:
        char === 'phoebe' ? this.phoebeShieldTimer > 0
        : char === 'zani' ? this.zaniGuardTimer > 0
        : char === 'shorekeeper' ? this.shorekeeperShieldTimer > 0
        : false,
      gliding: char === 'phoebe' ? this.phoebeGliding : char === 'shorekeeper' ? this.shorekeeperGliding : false,
      stamina: char === 'shorekeeper' ? this.shorekeeperStamina : this.phoebeStamina,
      berserkActive: char === 'zani' && this.zaniBerserkSec > 0,
      activeSonata5: getActiveFivePieceSonata(this.equippedEchoes),
      equippedTitleId: char === this.leader ? this.metaSave.equippedTitleId : null,
    };
  }

  private buildCoopRenderItem(actor: CoopCombatantState, isLocal: boolean): CoopHeroRenderItem {
    return {
      slot: actor.slot,
      isLocal,
      char: actor.char,
      skinId: actor.skinId,
      weaponId: actor.weaponId,
      entity: actor.entity,
      anim: actor.lastAnim,
      actionPose: actor.pose,
      facingLeft: actor.facingLeft,
      weaponSwing: actor.weaponSwing,
      aimAngle: actor.aimAngle,
      hp: actor.hp,
      maxHp: actor.maxHp,
      stance: actor.stance,
      reincarnation: actor.reincarnation,
      gliding: actor.gliding,
      stamina: actor.stamina,
      shieldActive: actor.shieldTimer > 0 || actor.guardTimer > 0 || actor.skShieldTimer > 0,
      berserkActive: actor.char === 'zani' && actor.berserkSec > 0,
      grappleActive: actor.grappleState !== null,
      downedSec: actor.downedTimer,
      rescueProgress: actor.rescueProgress,
      haloColor: SKIN_DEFS[actor.skinId]?.haloColor,
      trailColor: SKIN_DEFS[actor.skinId]?.trailColor,
      activeSonata5: actor.activeSonata5 ?? (isLocal ? getActiveFivePieceSonata(this.equippedEchoes) : null),
      equippedTitleId: actor.titleId ?? (isLocal ? this.metaSave.equippedTitleId : null),
    };
  }

  private render(alpha = 1): void {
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

    const coopActors = this.getAllCoopActors();
    const inCoop = this.coopActive && coopActors.length >= 1 && this.coopP1 !== null;
    const isClient = inCoop && this.coopRole === 'client';
    const localSlot = inCoop ? this.coopLocalSlot : 'p1';
    const localActor = inCoop ? (this.getLocalCoopActor() ?? this.coopP1!) : null;
    const activeHero = localActor ? localActor.entity : this.getActiveLeader();
    const renderAimX = this.touchMode
      ? (this.lockedTarget ? this.lockedTarget.x : activeHero.x + this.lastMoveDirX * 260)
      : mp.x + this.camX;
    const renderAimY = this.touchMode
      ? (this.lockedTarget ? this.lockedTarget.y : activeHero.y + this.lastMoveDirY * 260)
      : mp.y + this.camY;

    let renderEnemies = this.enemies;
    let renderBoss = this.boss;
    if (isClient) {
      this.renderEnemiesBuf.length = 0;
      renderBoss = null;
      for (const e of this.coopSync.clientEnemies.values()) {
        if (e.isBoss && !renderBoss) renderBoss = e;
        else this.renderEnemiesBuf.push(e);
      }
      renderEnemies = this.renderEnemiesBuf;
    }
    const rawDrops = isClient ? this.coopSync.clientDrops : this.echoDrops;
    this.renderDropsBuf.length = 0;
    for (let i = 0; i < rawDrops.length; i++) {
      const d = rawDrops[i];
      const alreadyMine = localSlot === 'p1' ? d.pickedByP1 : localSlot === 'p2' ? d.pickedByP2 : d.pickedByP3;
      if (!inCoop || !alreadyMine) this.renderDropsBuf.push(d);
    }
    const rawPickups = isClient ? this.coopSync.clientPickups : this.pickups;
    this.renderPickupsBuf.length = 0;
    for (let i = 0; i < rawPickups.length; i++) {
      const pk = rawPickups[i];
      const alreadyMine = localSlot === 'p1' ? pk.pickedByP1 : localSlot === 'p2' ? pk.pickedByP2 : pk.pickedByP3;
      if (!inCoop || !alreadyMine) this.renderPickupsBuf.push(pk);
    }
    let renderProjs = this.projectilePool.active;
    if (isClient) {
      this.renderProjsBuf.length = 0;
      for (const pr of this.coopSync.clientProjs.values()) this.renderProjsBuf.push(pr);
      renderProjs = this.renderProjsBuf;
    }

    const renderHecate = isClient ? this.coopSync.clientHecate : this.hecatePhantom;
    const localGrappleCd = localActor ? localActor.grappleCd : this.grappleCooldown;
    const localGrappleState = localActor ? localActor.grappleState : this.grappleState;
    const beatState = this.beatAnalyzer.getState();
    const effectiveBeatPulse = beatState.playing ? Math.max(beatPulse, beatState.beatPulse) : beatPulse;
    const ghostSample =
      this.mode === 'hologram_rush' && this.activeGhost && this.phase === 'playing'
        ? sampleGhostAtTime(this.activeGhost, this.timeSec)
        : null;
    const localBbqSmokeSec =
      this.mode === 'pvpve_race'
        ? (isClient
            ? (this.pvpveClientSnap?.p2Smoke ?? 0)
            : this.pvpveP1SmokeSec)
        : 0;

    this.renderer.render(
      this.ctx,
      {
        timeSec: this.timeSec,
        alpha: this.phase === 'playing' ? alpha : 1,
        beatPulse: effectiveBeatPulse,
        beatPulseRing: beatState.playing
          ? { active: true, pulse: beatState.beatPulse, bassEnergy: beatState.bassEnergy, inWindow: beatState.inBeatWindow }
          : undefined,
        ghostSample: ghostSample && this.activeGhost
          ? { ...ghostSample, label: this.activeGhost.label }
          : null,
        bbqSmokeSec: localBbqSmokeSec,
        weatherOverride: this.mode === 'custom_stage' ? this.workshopConfig?.weather : undefined,
        vfxQuality: this.settings.vfxQuality,
        isMobilePerf: this.mobilePerf,
        teammateVfxOpacity: this.settings.teammateVfxOpacity,
        lockedTargetPos: this.touchMode && this.lockedTarget ? { x: this.lockedTarget.x, y: this.lockedTarget.y, radius: this.lockedTarget.radius, isBoss: this.lockedTarget.isBoss } : null,
        coopView: inCoop
          ? {
              localSlot,
              players: coopActors.map((a) => this.buildCoopRenderItem(a, a.slot === localSlot)),
              p1: this.buildCoopRenderItem(this.coopP1!, localSlot === 'p1'),
              p2: this.coopP2 ? this.buildCoopRenderItem(this.coopP2, localSlot === 'p2') : undefined,
              p3: this.coopP3 ? this.buildCoopRenderItem(this.coopP3, localSlot === 'p3') : undefined,
              hideTeammates: this.mode === 'pvpve_race',
            }
          : undefined,
        vfx: this.vfx,
        actionSprites: this.actionSprites,
        camera: this.camera,
        selectedMapId: this.selectedMapId,
        biomeStage: this.biomeStage,
        jumpPads: this.jumpPads,
        dataPortals: this.dataPortals,
        lowGravZones: this.lowGravZones,
        quickSwapGhosts: this.quickSwapPool.active,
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
        leaderId: localActor ? localActor.char : this.leader,
        soloLeader: this.buildSoloHeroRenderItem(this.leader),
        soloPartner: this.buildSoloHeroRenderItem(this.getPartnerChar()),
        stellarDomain: isClient ? this.coopSync.clientStellarDomain : this.stellarDomain,
        phoebe: this.phoebe,
        phoebeAnim: this.lastPhoebeAnim,
        phoebeStance: this.phoebeStance,
        phoebeSkinId: this.metaSave.equippedSkins.phoebe,
        phoebeWeaponId: this.metaSave.equippedWeapons.phoebe,
        phoebeActionPose: this.phoebeActionPose,
        phoebeFacingLeft: this.phoebeFacingLeft,
        phoebeWeaponSwing: this.phoebeWeaponSwing,
        phoebeAimAngle: this.phoebeAimAngle,
        phoebeShieldActive: this.phoebeShieldTimer > 0,
        phoebeHaloColor: SKIN_DEFS[this.metaSave.equippedSkins.phoebe]?.haloColor,
        phoebeTrailColor: SKIN_DEFS[this.metaSave.equippedSkins.phoebe]?.trailColor,
        phrolova: this.phrolova,
        phrolovaAnim: this.lastPhrolovaAnim,
        phrolovaReincarnation: this.phrolovaReincarnation,
        phrolovaSkinId: this.metaSave.equippedSkins.phrolova,
        phrolovaWeaponId: this.metaSave.equippedWeapons.phrolova,
        phrolovaActionPose: this.phrolovaActionPose,
        phrolovaFacingLeft: this.phrolovaFacingLeft,
        phrolovaWeaponSwing: this.phrolovaWeaponSwing,
        phrolovaAimAngle: this.phrolovaAimAngle,
        phrolovaHaloColor: SKIN_DEFS[this.metaSave.equippedSkins.phrolova]?.haloColor,
        phrolovaTrailColor: SKIN_DEFS[this.metaSave.equippedSkins.phrolova]?.trailColor,
        phrolovaMaestroActive: renderHecate !== null,
        mirrorRings: isClient ? this.coopSync.clientRings : this.mirrorRings,
        hecatePhantom: renderHecate,
        trioHecateActive: renderHecate !== null && this.getMetaphorLv('trio_hecate') > 0,
        dualHecateS6Active: renderHecate !== null && this.getEffectiveChain('phrolova') >= 6,
        lilyNodes: isClient ? this.coopSync.clientLilies : this.lilyNodes,
        lilyChainActive: this.getMetaphorLv('lily_chain') > 0,
        phoebeGliding: localActor ? localActor.gliding : this.phoebeGliding,
        phoebeStamina: localActor ? localActor.stamina : this.phoebeStamina,
        aegisReady: this.getMetaphorLv('strawhat_aegis') > 0 && this.aegisCooldown <= 0,
        grappleAnchors: this.grappleAnchors,
        grappleState: localGrappleState,
        grappleLockTarget:
          this.phase === 'playing' && !localGrappleState && localGrappleCd <= 0
            ? this.getSmartGrappleTargetForBoss(activeHero, renderAimX, renderAimY, renderBoss)
            : null,
        intermissionActive: this.intermissionActive,
        arenaHalfW: this.arenaHalfW,
        arenaHalfH: this.arenaHalfH,
        towerChoosingDoor: this.mode === 'tower' && this.modeCtrl.towerChoosingDoor,
        inSpotlight: this.inSpotlight,
        obstacles: this.obstacles,
        picnicPads: this.picnicPads,
        fissures: this.fissures,
        spotlights: this.spotlights,
        enemies: renderEnemies,
        boss: renderBoss,
        echoDrops: this.renderDropsBuf,
        groundZones: isClient ? this.coopSync.clientZones : this.groundZones,
        projectiles: renderProjs,
        pickups: this.renderPickupsBuf,
        shockwaves: this.shockwaves,
        lasers: isClient ? this.coopSync.clientLasers : this.lasers,
        overheadBubbles: this.overheadBubbles,
        mouseWorldX: mp.x + this.camX,
        mouseWorldY: mp.y + this.camY,
        isPlaying: this.phase === 'playing',
      },
      this.particles
    );
  }

  private getSmartGrappleTargetForBoss(
    hero: CharacterEntity,
    mx: number,
    my: number,
    bossRef: EchoEnemyEntity | null
  ): { x: number; y: number; isBossPlunge: boolean } | null {
    if (bossRef && bossRef.staggerTimer > 0 && Math.hypot(bossRef.x - hero.x, bossRef.y - hero.y) <= 780) {
      return { x: bossRef.x, y: bossRef.y - 24, isBossPlunge: true };
    }
    return this.getSmartGrappleTarget(hero, mx, my);
  }

  private emitHud(): void {
    const coopActors = this.getAllCoopActors();
    const inCoop = this.coopActive && coopActors.length >= 1 && this.coopP1 !== null;
    const isClient = inCoop && this.coopRole === 'client';
    const localSlot = inCoop ? this.coopLocalSlot : 'p1';
    const me = inCoop ? (this.getLocalCoopActor() ?? this.coopP1!) : null;
    const mates = inCoop ? coopActors.filter((a) => a.slot !== localSlot) : [];
    const mate = mates[0] ?? null;

    const active = me ? me.entity : this.getActiveLeader();
    const dropList = (isClient ? this.coopSync.clientDrops : this.echoDrops).filter(
      (d) => !inCoop || !(localSlot === 'p1' ? d.pickedByP1 : localSlot === 'p2' ? d.pickedByP2 : d.pickedByP3)
    );
    const ringList = isClient ? this.coopSync.clientRings : this.mirrorRings;
    const hecateRef = isClient ? this.coopSync.clientHecate : this.hecatePhantom;
    const enemyList = isClient ? Array.from(this.coopSync.clientEnemies.values()) : this.allLivingTargets();
    const bossRef = isClient ? (enemyList.find((e) => e.isBoss) ?? null) : this.boss;
    const projList = isClient ? Array.from(this.coopSync.clientProjs.values()) : this.projectiles;

    const nearbyDrop = dropList.find((d) => Math.hypot(d.x - active.x, d.y - active.y) < 125);
    const tier = this.style.getTier();
    const curLeader = me ? me.char : this.leader;
    const curHp = me ? me.hp : this.hp;
    const curMaxHp = me ? me.maxHp : this.maxHp;
    const curGrappleCd = me ? me.grappleCd : this.grappleCooldown;
    const curGrappleState = me ? me.grappleState : this.grappleState;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      biomeStage: this.biomeStage,
      biomeName: resolveActiveMapTheme(this.selectedMapId, this.biomeStage).name,
      seed: this.currentSeed,
      timeSec: this.timeSec,
      maxTimeSec: RUN_DURATION_SEC,
      leader: curLeader,
      squadRoster: [...this.squadRoster],
      squadSkins: {
        phoebe: this.metaSave.equippedSkins.phoebe,
        phrolova: this.metaSave.equippedSkins.phrolova,
        zani: this.metaSave.equippedSkins.zani,
        shorekeeper: this.metaSave.equippedSkins.shorekeeper,
      },
      hp: Math.max(0, Math.round(curHp)),
      maxHp: curMaxHp,
      xp: this.xp,
      xpNext: this.xpNext,
      level: this.level,
      kills: this.kills,
      tickets: this.runTickets,
      phoebePrayer: Math.round(me ? me.prayer : this.phoebePrayer),
      phoebeFervor: Math.round(me ? me.fervor : this.phoebeFervor),
      phoebeStance: me ? me.stance : this.phoebeStance,
      phoebeSkillCd: me ? me.skillCd : this.phoebeSkillCd,
      phoebeMirrorActive: ringList.length > 0,
      phoebeMirrorCount: ringList.length,
      phoebeLibCd: me ? me.libCd : this.phoebeLibCd,
      phoebeLibMaxCd: this.phoebeLibMaxCd,
      phoebeHeavyReady: me ? me.fervor >= (me.stance === 'absolution' ? 15 : 30) : this.phoebeHeavyReady,
      phoebeGliding: me ? me.gliding : this.phoebeGliding,
      phoebeStamina: Math.round(me ? me.stamina : this.phoebeStamina),
      phoebeShieldActive: me ? me.shieldTimer > 0 : this.phoebeShieldTimer > 0,
      phoebeShieldCd: me ? me.shieldCd : this.phoebeShieldCd,
      phrolovaWaltzCd: me ? me.waltzCd : this.phrolovaWaltzCd,
      requiemReady: hecateRef !== null && !(me ? me.requiemUsed : this.requiemUsedThisUlt),
      dualUltCharge: Math.round(this.dualUltCharge),
      phoebeMirrorCombo: me ? me.mirrorCombo : this.phoebeMirrorCombo,
      grappleReady: curGrappleCd <= 0,
      grappleLockedBoss: Boolean(bossRef && bossRef.staggerTimer > 0 && Math.hypot(bossRef.x - active.x, bossRef.y - active.y) <= 780),
      hasGrappleTarget: (() => {
        if (curGrappleCd > 0 || curGrappleState) return false;
        const ax = this.touchMode && this.lockedTarget ? this.lockedTarget.x : active.x + this.lastMoveDirX * 260;
        const ay = this.touchMode && this.lockedTarget ? this.lockedTarget.y : active.y + this.lastMoveDirY * 260;
        return this.getSmartGrappleTargetForBoss(active, ax, ay, bossRef) !== null;
      })(),
      hasParryThreatNear:
        enemyList.some((e) => e.parryWindowTimer > 0 && Math.hypot(e.x - active.x, e.y - active.y) <= 360) ||
        projList.some((p) => p.owner === 'enemy' && p.parryable && Math.hypot(p.x - active.x, p.y - active.y) <= 170),
      aegisReady: this.getMetaphorLv('strawhat_aegis') > 0 && this.aegisCooldown <= 0,
      phrolovaNotes: me ? [...me.notes] : [...this.phrolovaNotes],
      phrolovaAftersound: me ? me.aftersound : this.phrolovaAftersound,
      phrolovaReincarnation: me ? me.reincarnation : this.phrolovaReincarnation,
      phrolovaTuned: me ? me.tuned : this.phrolovaTuned,
      phrolovaMaestroActive: hecateRef !== null,
      phrolovaMaestroRemaining: hecateRef ? hecateRef.life : 0,
      phrolovaSkillCd: me ? me.skillCd : this.phrolovaSkillCd,
      phrolovaLibCd: me ? me.libCd : this.phrolovaLibCd,
      zaniBlaze: Math.round(me ? me.blaze : this.zaniBlaze),
      zaniBerserkSec: Math.max(0, me ? me.berserkSec : this.zaniBerserkSec),
      zaniGuardActive: me ? me.guardTimer > 0 : this.zaniGuardTimer > 0,
      zaniSkillCd: me ? me.skillCd : this.zaniSkillCd,
      zaniGuardCd: me ? me.guardCd : this.zaniGuardCd,
      zaniLibCd: me ? me.libCd : this.zaniLibCd,
      shorekeeperDomainStage: (isClient ? this.coopSync.clientStellarDomain : this.stellarDomain)?.stage ?? 0,
      shorekeeperDomainSec: Math.max(0, (isClient ? this.coopSync.clientStellarDomain : this.stellarDomain)?.life ?? 0),
      shorekeeperReviveReady: me ? me.reviveReady : this.shorekeeperReviveCharges > 0,
      shorekeeperGliding: me ? (me.char === 'shorekeeper' && me.gliding) : this.shorekeeperGliding,
      shorekeeperStamina: Math.round(me ? me.stamina : this.shorekeeperStamina),
      shorekeeperSkillCd: me ? me.skillCd : this.shorekeeperSkillCd,
      shorekeeperShieldActive: me ? me.skShieldTimer > 0 : this.shorekeeperShieldTimer > 0,
      shorekeeperShieldCd: me ? me.skShieldCd : this.shorekeeperShieldCd,
      shorekeeperLibCd: me ? me.libCd : this.shorekeeperLibCd,
      concerto: Math.round(this.concerto),
      dodgeCdRatio: clamp(1 - active.dodgeCooldown / 0.65, 0, 1),
      dodgeCounterReady: (me ? me.dodgeCounterTimer : this.dodgeCounterTimer) > 0,
      timeFreezeActive: this.timeFreezeTimer > 0,
      echoSkillCd: me ? me.echoCd : this.echoSkillCd,
      echoSkillMaxCd: me ? me.echoMaxCd : this.echoSkillMaxCd,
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
        if (active.airHeight > 22 && !active.plunging) return '滞空中！按 [左键] 发动下落猛击！';
        if (bossRef && bossRef.staggerTimer > 0 && curGrappleCd <= 0) return 'Boss 破韧！按 T 钩锁下落猛击！';
        if (inCoop && this.dualUltCharge >= 100) return '双人合体槽满！按 G（2秒内双人同按触发双倍超载）！';
        if (!inCoop && this.concerto >= 100) return '协奏满！按 Tab 触发变奏切人！';
        if (curLeader === 'phrolova' && (me ? me.tuned : this.phrolovaTuned) && !hecateRef) return '定音就绪！按 R 召唤赫卡忒！';
        if (curLeader === 'phrolova' && (me ? me.notes.length : this.phrolovaNotes.length) >= 6) return '6 乐声满！长按左键 · 谱曲终末！';
        if (curLeader === 'phoebe' && (me ? me.prayer : this.phoebePrayer) >= 100) return '祈愿满！长按 E·告解 / 长按左键·赦罪';
        const parryNear = enemyList.some((e) => e.parryWindowTimer > 0 && Math.hypot(e.x - active.x, e.y - active.y) <= 340);
        if (parryNear) return '黄白双圈闪烁！按 Space 逆势回击！';
        return null;
      })(),
      dodgeCooldownSec: Math.max(0, active.dodgeCooldown),
      grappleCooldownSec: Math.max(0, curGrappleCd),
      tutorialActive: this.mode === 'tutorial',
      tutorialSteps: [...this.tutorialSteps],
      tutorialCompleteBanner: this.mode === 'tutorial' && this.tutorialSteps.every(Boolean),
      intermissionActive: this.intermissionActive,
      intermissionSec: Math.max(0, this.intermissionSec),
      intermissionNextStage: this.intermissionNextStage,
      lastTuneFeedback: this.lastTuneFeedback,
      hologramStars: calcCrisisStars(Array.from(this.modeCtrl.activeCrisis)),
      hologramBossIndex: this.modeCtrl.bossRushStage,
      hologramBossTotal: this.modeCtrl.bossRushQueue.length,
      hologramInterludeSec: Math.max(0, this.modeCtrl.bossRushInterlude),
      finaleStage: this.modeCtrl.finaleStage,
      finaleTotal: FINALE_RUSH_ORDER.length,
      finaleSupplyActive: this.modeCtrl.finaleSupplyActive,
      finaleSupplySec: Math.max(0, this.modeCtrl.finaleSupplyTimer),
      finaleAtkBonusPct: this.modeCtrl.finaleAtkBonusPct,
      finaleCoopPicked: inCoop ? { p1: this.modeCtrl.finaleP1Picked, p2: this.modeCtrl.finaleP2Picked, p3: this.modeCtrl.finaleP3Picked } : undefined,
      illusive: this.buildIllusiveHudState(),
      towerFloor: this.modeCtrl.towerFloor,
      towerTotalStars: this.modeCtrl.towerTotalStars,
      towerAffixName: this.modeCtrl.towerAffix.name,
      towerAffixDesc: this.modeCtrl.towerAffix.desc,
      towerFloorTimeSec: this.modeCtrl.towerFloorTimeSec,
      towerChoosingDoor: this.modeCtrl.towerChoosingDoor,
      towerIsBossFloor: this.modeCtrl.towerFloor % 3 === 0,
      trainingFlags: { ...this.modeCtrl.trainingFlags },
      effectiveResonanceChains: {
        phoebe: this.getEffectiveChain('phoebe'),
        phrolova: this.getEffectiveChain('phrolova'),
        zani: this.getEffectiveChain('zani'),
        shorekeeper: this.getEffectiveChain('shorekeeper'),
      },
      activeFivePcSonata: getActiveFivePieceSonata(this.equippedEchoes),
      sonataBuffText: (() => {
        const active5 = getActiveFivePieceSonata(this.equippedEchoes);
        if (!active5) return null;
        if (active5 === 'celestial_light' && this.sonataCelestialTimer > 0) return `✨ 浮星祛暗 5件 +30% (${this.sonataCelestialTimer.toFixed(0)}s)`;
        if (active5 === 'sun_sinking_eclipse' && this.sonataEclipseStacks > 0) return `🌺 沉日劫明 5件 ${this.sonataEclipseStacks}层 (+${this.sonataEclipseStacks * 8}%)`;
        if (active5 === 'moonlit_clouds' && this.sonataMoonlitCdTimer > 0) return `☁️ 轻云出月 5件 攻+25%/减CD (${this.sonataMoonlitCdTimer.toFixed(0)}s)`;
        if (active5 === 'freezing_frost') return `❄️ 凝夜白霜 5件 寒霜脉冲就绪`;
        return `${SONATA_CATALOG[active5].icon} ${SONATA_CATALOG[active5].name} 5件激活`;
      })(),
      equippedTitleId: this.metaSave.equippedTitleId,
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
      phoebeSkinId: me && me.char === 'phoebe' ? me.skinId : this.metaSave.equippedSkins.phoebe,
      phrolovaSkinId: me && me.char === 'phrolova' ? me.skinId : this.metaSave.equippedSkins.phrolova,
      phoebeEmote: this.banter.phoebeEmote,
      phrolovaEmote: this.banter.phrolovaEmote,
      squadEmotes: { ...this.banter.charEmotes },
      phoebeBanter: this.banter.phoebeBanter ? { ...this.banter.phoebeBanter } : null,
      phrolovaBanter: this.banter.phrolovaBanter ? { ...this.banter.phrolovaBanter } : null,
      activeBanter: this.banter.charBanters[curLeader] ? { ...this.banter.charBanters[curLeader]! } : null,
      concertoSplash: this.concertoSplash ? { ...this.concertoSplash } : null,
      echoToast: this.echoToast ? { ...this.echoToast } : null,
      activeBoss: bossRef ? {
        id: bossRef.echoId as BossId,
        name: BOSS_ECHO_META[bossRef.echoId as BossId]?.name ?? ECHO_DEFS[bossRef.echoId].name,
        hp: Math.max(0, Math.round(bossRef.hp)),
        maxHp: bossRef.maxHp,
        vibration: Math.round(bossRef.vibration),
        maxVibration: bossRef.maxVibration,
        staggered: bossRef.staggerTimer > 0,
        phase: bossRef.phase,
        statusBadge:
          bossRef.echoId === 'lorelei'
            ? (bossRef.loreleiNightMode ? '🌙 永夜海歌' : `☀️ 白昼护盾${Math.round(bossRef.loreleiShieldHp ?? 0)}`)
            : bossRef.echoId === 'crownless' && bossRef.comboStep > 0
              ? `⚔ 五连枪舞 余${bossRef.comboStep}`
              : bossRef.echoId === 'jue' && bossRef.laserActive
                ? '⚡ 天雷龙息横扫'
                : undefined,
      } : null,
      bossBanner: this.bossBanner ? { ...this.bossBanner } : null,
      biomeBanner: this.biomeBanner ? { ...this.biomeBanner } : null,
      radarDots: this.buildRadarDots(),
      arenaRingRatio: this.arenaRingActive ? clamp(this.arenaRingRadius / 1400, 0, 1) : 1,
      upgradeChoices: this.upgradeChoices,
      metaphors: Array.from(this.metaphors.entries()).map(([id, level]) => ({ id, level })),
      summary: this.summary,
      isEndless: this.isEndless,
      coopActive: inCoop,
      coopRole: inCoop ? this.coopRole : 'none',
      coopLocalSlot: inCoop ? localSlot : undefined,
      coopPlayerCount: inCoop ? (coopActors.length >= 3 ? 3 : 2) : undefined,
      coopRoomCode: inCoop ? this.coopNet.roomCode : undefined,
      coopRttMs: inCoop ? this.coopNet.rttMs : undefined,
      coopTransport: inCoop ? this.coopNet.transportMode : 'none',
      coopTeammate: inCoop && mate
        ? {
            slot: mate.slot.toUpperCase() as 'P1' | 'P2' | 'P3',
            char: mate.char,
            skinId: mate.skinId,
            hp: Math.max(0, Math.round(mate.hp)),
            maxHp: mate.maxHp,
            downedSec: mate.downedTimer,
          }
        : null,
      coopTeammates: inCoop
        ? mates.map((m) => ({
            slot: m.slot.toUpperCase() as 'P1' | 'P2' | 'P3',
            char: m.char,
            skinId: m.skinId,
            hp: Math.max(0, Math.round(m.hp)),
            maxHp: m.maxHp,
            downedSec: m.downedTimer,
          }))
        : undefined,
      coopIntermissionReady: inCoop
        ? (isClient ? this.coopClientIntermissionReady : { p1: this.coopIntermissionP1Ready, p2: this.coopIntermissionP2Ready, p3: this.coopP3 ? this.coopIntermissionP3Ready : undefined })
        : undefined,
      coopTowerVote: inCoop && this.mode === 'tower' && this.modeCtrl.towerChoosingDoor
        ? {
            p1: isClient ? (this.coopClientTowerVote?.p1 ?? null) : this.coopTowerVoteP1,
            p2: isClient ? (this.coopClientTowerVote?.p2 ?? null) : this.coopTowerVoteP2,
            p3: this.coopP3 ? (isClient ? (this.coopClientTowerVote?.p3 ?? null) : this.coopTowerVoteP3) : undefined,
            p1Char: this.coopP1!.char,
            p2Char: this.coopP2?.char ?? 'phrolova',
            p3Char: this.coopP3?.char,
            timerSec: Math.max(0, isClient ? (this.coopClientTowerVote?.sec ?? 0) : this.coopTowerVoteSec),
          }
        : null,
      coopTrainingDps: inCoop && this.mode === 'training'
        ? (() => {
            const p1D = isClient ? (this.coopClientDummyDps?.p1 ?? this.coopP1!.dps3s) : this.coopP1!.dps3s;
            const p1T = isClient ? (this.coopClientDummyDps?.p1Tot ?? this.coopP1!.damageDealt) : this.coopP1!.damageDealt;
            const p2D = this.coopP2 ? (isClient ? (this.coopClientDummyDps?.p2 ?? this.coopP2.dps3s) : this.coopP2.dps3s) : 0;
            const p2T = this.coopP2 ? (isClient ? (this.coopClientDummyDps?.p2Tot ?? this.coopP2.damageDealt) : this.coopP2.damageDealt) : 0;
            const p3D = this.coopP3 ? (isClient ? (this.coopClientDummyDps?.p3 ?? this.coopP3.dps3s) : this.coopP3.dps3s) : 0;
            const p3T = this.coopP3 ? (isClient ? (this.coopClientDummyDps?.p3Tot ?? this.coopP3.damageDealt) : this.coopP3.damageDealt) : 0;
            return {
              p1Dps3s: Math.round(p1D),
              p1Total: Math.round(p1T),
              p2Dps3s: Math.round(p2D),
              p2Total: Math.round(p2T),
              p3Dps3s: this.coopP3 ? Math.round(p3D) : undefined,
              p3Total: this.coopP3 ? Math.round(p3T) : undefined,
              teamDps3s: Math.round(p1D + p2D + p3D),
              teamTotal: Math.round(p1T + p2T + p3T),
            };
          })()
        : null,
      coopLevelUp: inCoop
        ? (isClient
            ? this.coopClientLevelUp
            : this.coopLevelUpActive
              ? {
                  level: this.level,
                  choices: this.upgradeChoices,
                  myPicked: this.coopLevelUpP1Done,
                  matePicked: (!this.coopP2 || this.coopLevelUpP2Done) && (!this.coopP3 || this.coopLevelUpP3Done),
                  timerSec: Math.max(0, this.coopLevelUpSec),
                }
              : null)
        : null,
      coopDownedSelf: inCoop && me && me.downedTimer > 0
        ? { timerSec: me.downedTimer, maxSec: 15, rescueProgress: me.rescueProgress }
        : null,
      coopDownedMate: (() => {
        if (!inCoop || !me) return null;
        const downed = mates.find((m) => m.downedTimer > 0);
        if (!downed) return null;
        return {
          slot: downed.slot.toUpperCase() as 'P1' | 'P2' | 'P3',
          timerSec: downed.downedTimer,
          maxSec: 15,
          rescueProgress: downed.rescueProgress,
          canRescueNow: me.downedTimer <= 0 && Math.hypot(me.entity.x - downed.entity.x, me.entity.y - downed.entity.y) <= 130,
        };
      })(),
      coopOverloadBanner: inCoop
        ? (() => {
            const init = isClient ? this.coopClientOverloadPrompt?.initiator ?? null : this.coopOverloadInitiator;
            const sec = isClient ? this.coopClientOverloadPrompt?.sec ?? 0 : this.coopOverloadWindowSec;
            if (!init || sec <= 0) return null;
            const needed = isClient ? (this.coopClientOverloadPrompt?.neededCount ?? coopActors.length) : coopActors.length;
            const pressed = isClient ? (this.coopClientOverloadPrompt?.pressedCount ?? 1) : this.coopOverloadPressed.size;
            return {
              initiatorSlot: init.toUpperCase() as 'P1' | 'P2' | 'P3',
              timerSec: sec,
              isInitiator: isClient ? init === localSlot : this.coopOverloadPressed.has(localSlot),
              pressedCount: pressed,
              neededCount: needed,
            };
          })()
        : null,
      coopDualChargeP1: inCoop ? Math.round(this.coopP1!.dualCharge) : undefined,
      coopDualChargeP2: inCoop && this.coopP2 ? Math.round(this.coopP2.dualCharge) : undefined,
      coopDualChargeP3: inCoop && this.coopP3 ? Math.round(this.coopP3.dualCharge) : undefined,
      pvpve: inCoop && this.mode === 'pvpve_race'
        ? (() => {
            const snap = isClient ? this.pvpveClientSnap : this.buildPvpveSnap();
            if (!snap || !this.coopP1 || !this.coopP2) return null;
            const amP1 = localSlot === 'p1';
            const opp = amP1 ? this.coopP2 : this.coopP1;
            const self = amP1 ? this.coopP1 : this.coopP2;
            return {
              myWave: amP1 ? snap.p1Wave : snap.p2Wave,
              totalWaves: snap.totalWaves,
              myScore: amP1 ? snap.p1Score : snap.p2Score,
              myPoints: amP1 ? snap.p1Pts : snap.p2Pts,
              myHp: Math.max(0, Math.round(self.hp)),
              myMaxHp: self.maxHp,
              oppWave: amP1 ? snap.p2Wave : snap.p1Wave,
              oppScore: amP1 ? snap.p2Score : snap.p1Score,
              oppHp: Math.max(0, Math.round(opp.hp)),
              oppMaxHp: opp.maxHp,
              oppChar: opp.char,
              smokeSec: amP1 ? snap.p1Smoke : snap.p2Smoke,
              chaosKind: amP1 ? snap.p1Chaos : snap.p2Chaos,
              chaosSec: amP1 ? snap.p1ChaosSec : snap.p2ChaosSec,
              myDisruptions: amP1 ? snap.p1Disrupts : snap.p2Disrupts,
              oppDisruptions: amP1 ? snap.p2Disrupts : snap.p1Disrupts,
              alertText: amP1 ? snap.p1Alert : snap.p2Alert,
            };
          })()
        : null,
      customStage: this.mode === 'custom_stage'
        ? (isClient
            ? this.coopClientCustomStage
            : this.workshopConfig
              ? { title: this.workshopConfig.title, wave: this.workshopWave, totalWaves: this.workshopConfig.waves, bossPhase: this.workshopBossPhase, code: this.workshopCode }
              : null)
        : null,
      beatSync: (() => {
        const bs = this.beatAnalyzer.getState();
        return bs.loaded
          ? { active: bs.playing, trackName: bs.trackName, bpm: bs.estimatedBpm, pulse: bs.beatPulse, inWindow: bs.inBeatWindow, perfectCount: this.beatPerfectCount }
          : null;
      })(),
      ghostRace: this.mode === 'hologram_rush' && this.activeGhost
        ? (() => {
            const totalQ = Math.max(1, this.modeCtrl.bossRushQueue.length);
            const curBossFrac = this.boss ? Math.max(0, 1 - this.boss.hp / Math.max(1, this.boss.maxHp)) : 1;
            const prog = clamp((this.modeCtrl.bossRushStage + curBossFrac) / totalQ, 0, 1);
            const pace = computeGhostPaceDelta(this.activeGhost, this.timeSec, prog);
            return {
              active: true,
              label: this.activeGhost.label,
              ghostTotalSec: this.activeGhost.totalTimeSec,
              deltaSec: pace.deltaSec,
              ahead: pace.ahead,
              ghostFinished: this.timeSec >= this.activeGhost.totalTimeSec,
            };
          })()
        : null,
      gamepadConnected: this.lastGamepadName,
      perf: this.settings.showPerfMonitor ? this.buildPerfTelemetry() : undefined,
    });
  }

  private buildPvpveSnap(): CoopPvpveSnap {
    return {
      p1Wave: this.pvpveP1Wave,
      p2Wave: this.pvpveP2Wave,
      totalWaves: this.pvpveTotalWaves,
      p1Score: this.pvpveP1Score,
      p2Score: this.pvpveP2Score,
      p1Pts: this.pvpveP1Pts,
      p2Pts: this.pvpveP2Pts,
      p1Smoke: Math.round(this.pvpveP1SmokeSec * 10) / 10,
      p2Smoke: Math.round(this.pvpveP2SmokeSec * 10) / 10,
      p1Chaos: this.pvpveP1Chaos,
      p1ChaosSec: Math.round(this.pvpveP1ChaosSec * 10) / 10,
      p2Chaos: this.pvpveP2Chaos,
      p2ChaosSec: Math.round(this.pvpveP2ChaosSec * 10) / 10,
      p1Disrupts: this.coopP1?.disruptionsSent ?? 0,
      p2Disrupts: this.coopP2?.disruptionsSent ?? 0,
      p1Alert: this.pvpveP1AlertSec > 0 ? this.pvpveP1Alert : null,
      p2Alert: this.pvpveP2AlertSec > 0 ? this.pvpveP2Alert : null,
    };
  }

  // =========================================================================
  // v3.2/v3.3: Host-Authoritative 3P Star-Topology Co-op & 60fps Client
  // =========================================================================

  private displayCoopEmote(slot: 'p1' | 'p2' | 'p3', char: CharacterId, idx: EmoteIndex): void {
    this.overheadBubbles = this.overheadBubbles.filter((b) => b.coopSlot !== slot);
    this.overheadBubbles.push({ character: char, emote: idx, life: 2.4, maxLife: 2.4, coopSlot: slot });
    const emMeta = EMOTE_CATALOG.find((e) => e.char === char && e.index === idx);
    this.banter.setEmote(char, idx, emMeta?.quote ?? '', 2.4, 0.7);
    this.audio.playEmote(char === 'phrolova' ? 'phrolova' : 'phoebe', idx);
  }

  private handleCoopPacket(pkt: CoopPacket, fromSlot: 'p1' | 'p2' | 'p3' = 'p2'): void {
    if (pkt.t === 'GUEST_LEFT') {
      if (this.coopActive && this.coopRole === 'client') {
        if (pkt.slot === 'p2') this.coopP2 = null;
        if (pkt.slot === 'p3') this.coopP3 = null;
        this.pushJudgment(`⚠ ${pkt.slot.toUpperCase()} 已离开房间，剩余队员继续战斗！`, '#fbbf24');
        this.emitHud();
      }
      this.coopObservers.onLobbyPacket?.(pkt, fromSlot);
      return;
    }
    if (pkt.t === 'INPUT') {
      if (this.coopActive && this.coopRole === 'host' && (fromSlot === 'p2' || fromSlot === 'p3')) {
        this.coopSync.receiveClientInput(pkt.data, fromSlot);
      }
      return;
    }
    if (pkt.t === 'SNAP') {
      if (this.coopActive && this.coopRole === 'client' && this.coopP1) {
        this.applyClientWorldSnapshot(pkt.data);
      }
      return;
    }
    if (pkt.t === 'VFX') {
      if (this.coopActive && this.coopRole === 'client') {
        this.replayCoopVfxOnClient(pkt.data);
      }
      return;
    }
    if (pkt.t === 'EMOTE_EVENT') {
      if (this.coopActive) {
        this.displayCoopEmote(pkt.slot, pkt.char, pkt.emote);
        if (this.coopRole === 'host') {
          // Relay emote to other guests in 3P!
          for (const gs of this.coopNet.getConnectedGuestSlots()) {
            if (gs !== fromSlot) this.coopNet.send(pkt, gs);
          }
        }
      }
      return;
    }
    if (pkt.t === 'REST_READY') {
      if (this.coopActive && this.coopRole === 'host' && this.intermissionActive) {
        if (fromSlot === 'p3' || pkt.slot === 'p3') this.coopIntermissionP3Ready = pkt.ready;
        else this.coopIntermissionP2Ready = pkt.ready;
        if (this.isAllCoopRestReady()) {
          this.skipIntermission();
        } else {
          this.emitHud();
        }
      }
      return;
    }
    if (pkt.t === 'TOWER_VOTE') {
      if (this.coopActive && this.coopRole === 'host' && this.mode === 'tower' && this.modeCtrl.towerChoosingDoor) {
        if (fromSlot === 'p3' || pkt.slot === 'p3') this.coopTowerVoteP3 = pkt.door;
        else this.coopTowerVoteP2 = pkt.door;
        const p2Same = !this.coopP2 || this.coopTowerVoteP2 === this.coopTowerVoteP1;
        const p3Same = !this.coopP3 || this.coopTowerVoteP3 === this.coopTowerVoteP1;
        if (this.coopTowerVoteP1 !== null && p2Same && p3Same) {
          this.resolveCoopTowerDoorVote();
        } else {
          this.emitHud();
        }
      }
      return;
    }
    if (pkt.t === 'FINALE_SUPPLY_PICK') {
      if (this.coopActive && this.coopRole === 'host' && this.mode === 'finale_rush' && this.modeCtrl.finaleSupplyActive) {
        const isP3 = fromSlot === 'p3' || pkt.slot === 'p3';
        if (isP3 && !this.modeCtrl.finaleP3Picked) {
          this.modeCtrl.finaleP3Picked = true;
          if (this.coopP3) this.applyFinaleSupplyEffect(pkt.choice, this.coopP3);
        } else if (!isP3 && !this.modeCtrl.finaleP2Picked) {
          this.modeCtrl.finaleP2Picked = true;
          if (this.coopP2) this.applyFinaleSupplyEffect(pkt.choice, this.coopP2);
        }
        const p2Done = !this.coopP2 || this.modeCtrl.finaleP2Picked;
        const p3Done = !this.coopP3 || this.modeCtrl.finaleP3Picked;
        if (this.modeCtrl.finaleP1Picked && p2Done && p3Done) {
          this.spawnFinaleRushWave(this.modeCtrl.finaleStage + 1);
        } else {
          this.emitHud();
        }
      }
      return;
    }
    if (pkt.t === 'ILLUSIVE_STATE') {
      if (this.coopActive && this.coopRole === 'client') {
        this.illusiveClientHud = pkt.state;
        this.emitHud();
      }
      return;
    }
    if (pkt.t === 'ILLUSIVE_VOTE') {
      if (this.coopActive && this.coopRole === 'host' && this.mode === 'illusive') {
        if (pkt.kind === 'node' && this.illusiveOverlay === 'map') {
          if (fromSlot === 'p3') this.illusiveVoteP3 = pkt.targetId;
          else this.illusiveVoteP2 = pkt.targetId;
          const p2Match = !this.coopP2 || this.illusiveVoteP2 === this.illusiveVoteP1;
          const p3Match = !this.coopP3 || this.illusiveVoteP3 === this.illusiveVoteP1;
          if (this.illusiveVoteP1 && p2Match && p3Match) {
            this.enterIllusiveNode(this.illusiveVoteP1);
          } else {
            this.broadcastIllusiveState();
          }
        } else if (pkt.kind === 'event' && this.illusiveOverlay === 'event' && !this.illusiveEventOutcome) {
          if (fromSlot === 'p3') this.illusiveVoteP3 = pkt.targetId;
          else this.illusiveVoteP2 = pkt.targetId;
          const p2Match = !this.coopP2 || this.illusiveVoteP2 === this.illusiveVoteP1;
          const p3Match = !this.coopP3 || this.illusiveVoteP3 === this.illusiveVoteP1;
          if (this.illusiveVoteP1 && p2Match && p3Match) {
            const ev = this.illusiveActiveEventId ? ILLUSIVE_EVENT_MAP[this.illusiveActiveEventId] : null;
            const ch = ev?.choices.find((c) => c.id === this.illusiveVoteP1);
            if (ch) this.resolveIllusiveEventChoice(ch);
          } else {
            this.broadcastIllusiveState();
          }
        }
      }
      return;
    }
    if (pkt.t === 'ILLUSIVE_ACTION') {
      if (this.coopActive && this.coopRole === 'host' && this.mode === 'illusive') {
        if (pkt.action === 'buy' && pkt.targetId) this.buyIllusiveMarketItem(pkt.targetId);
        else if (pkt.action === 'camp_heal') this.chooseIllusiveCampAction('heal');
        else if (pkt.action === 'camp_upgrade') this.chooseIllusiveCampAction('upgrade', pkt.targetId);
        else if (pkt.action === 'reward_pick' && pkt.targetId) this.pickIllusiveRewardRelic(pkt.targetId);
        else if (pkt.action === 'event_continue') this.continueAfterIllusiveEvent();
        else if (pkt.action === 'ready') {
          if (fromSlot === 'p3') this.illusiveReadyP3 = true;
          else this.illusiveReadyP2 = true;
          const p2Ok = !this.coopP2 || this.illusiveReadyP2;
          const p3Ok = !this.coopP3 || this.illusiveReadyP3;
          if (this.illusiveReadyP1 && p2Ok && p3Ok) {
            this.openIllusiveMapOverlay();
          } else {
            this.broadcastIllusiveState();
          }
        }
      }
      return;
    }
    if (pkt.t === 'LEVELUP_START') {
      if (this.coopActive && this.coopRole === 'client') {
        this.audio.playLevelUp();
        this.coopClientLevelUp = {
          level: pkt.level,
          choices: pkt.choices,
          myPicked: false,
          matePicked: false,
          timerSec: pkt.sec,
        };
        this.emitHud();
      }
      return;
    }
    if (pkt.t === 'LEVELUP_PICK') {
      if (this.coopActive && this.coopRole === 'host' && this.coopLevelUpActive) {
        if (fromSlot === 'p3' && !this.coopLevelUpP3Done) {
          this.metaphors.set(pkt.id, (this.metaphors.get(pkt.id) ?? 0) + 1);
          this.coopP3?.metaphors.set(pkt.id, (this.coopP3.metaphors.get(pkt.id) ?? 0) + 1);
          this.coopLevelUpP3Done = true;
        } else if (fromSlot !== 'p3' && !this.coopLevelUpP2Done) {
          this.metaphors.set(pkt.id, (this.metaphors.get(pkt.id) ?? 0) + 1);
          this.coopP2?.metaphors.set(pkt.id, (this.coopP2.metaphors.get(pkt.id) ?? 0) + 1);
          this.coopLevelUpP2Done = true;
        }
        if (this.isAllCoopLevelUpDone()) {
          this.finishCoopLevelUp();
        } else {
          this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
          this.emitHud();
        }
      }
      return;
    }
    if (pkt.t === 'MATCH_END') {
      if (this.coopActive && this.coopRole === 'client') {
        this.finishCoopClientRun(pkt);
      }
      return;
    }
    this.coopObservers.onLobbyPacket?.(pkt, fromSlot);
  }

  private getLivingCoopActors(): CoopCombatantState[] {
    const out: CoopCombatantState[] = [];
    for (const a of this.getAllCoopActors()) {
      if (a.downedTimer <= 0 && a.hp > 0) out.push(a);
    }
    if (out.length === 0 && this.coopP1) out.push(this.coopP1);
    return out;
  }

  private getNearestCoopTarget(x: number, y: number, preferAlternate = false): CoopCombatantState {
    const living = this.getLivingCoopActors();
    if (living.length <= 1) return living[0] ?? this.coopP1!;
    const prefIdx = preferAlternate ? Math.floor(this.timeSec / 4.5) % living.length : -1;
    let best = living[0];
    let bestScore = Infinity;
    for (let i = 0; i < living.length; i++) {
      const a = living[i];
      const d = Math.hypot(a.entity.x - x, a.entity.y - y) - (i === prefIdx ? 240 : 0);
      if (d < bestScore) { bestScore = d; best = a; }
    }
    return best;
  }

  private emitCoopVfx(ev: CoopVfxEvent): void {
    this.coopNet.send({ t: 'VFX', data: ev });
    const isTeammateOnHost = ev.actor === 'p2' || ev.actor === 'p3';
    this.coopSync.replayVfxEvent(
      ev,
      isTeammateOnHost,
      this.settings.teammateVfxOpacity,
      this.vfx,
      this.particles,
      this.camera,
      this.audio,
      this.shockwaves,
      this.settings.screenShake,
      this.settings.showDamageNumbers,
      (slot, idx) => {
        const actor = this.getCoopActor(slot);
        if (actor) {
          this.overheadBubbles = this.overheadBubbles.filter((b) => b.coopSlot !== slot);
          this.overheadBubbles.push({ character: actor.char, emote: idx, life: 2.2, maxLife: 2.2, coopSlot: slot });
          this.audio.playEmote(actor.char === 'phrolova' ? 'phrolova' : 'phoebe', idx);
        }
      },
      (text, color) => this.pushJudgment(text, color)
    );
  }

  private replayCoopVfxOnClient(ev: CoopVfxEvent): void {
    const isTeammateOnClient = ev.actor !== 'sys' && ev.actor !== this.coopLocalSlot;
    this.coopSync.replayVfxEvent(
      ev,
      isTeammateOnClient,
      this.settings.teammateVfxOpacity,
      this.vfx,
      this.particles,
      this.camera,
      this.audio,
      this.shockwaves,
      this.settings.screenShake,
      this.settings.showDamageNumbers,
      (slot, idx) => {
        const actor = this.getCoopActor(slot);
        if (actor) {
          this.overheadBubbles = this.overheadBubbles.filter((b) => b.coopSlot !== slot);
          this.overheadBubbles.push({ character: actor.char, emote: idx, life: 2.2, maxLife: 2.2, coopSlot: slot });
          this.audio.playEmote(actor.char === 'phrolova' ? 'phrolova' : 'phoebe', idx);
        }
      },
      (text, color) => this.pushJudgment(text, color)
    );
  }

  private damageCoopActor(actor: CoopCombatantState, raw: number): void {
    if (actor.downedTimer > 0 || actor.hp <= 0 || actor.entity.invulnTimer > 0) return;
    if (actor.char === 'zani' && actor.guardTimer > 0) {
      actor.guardTimer = 0;
      actor.guardCd = 1.6;
      actor.blaze = 100;
      actor.parries++;
      this.parryCount++;
      actor.entity.invulnTimer = 0.55;
      this.emitCoopVfx({ actor: actor.slot, kind: 'parry_impact', x: actor.entity.x, y: actor.entity.y - 22 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: actor.entity.x, y: actor.entity.y, radius: 245, color: '#f97316', width: 11 });
      for (const e of this.enemyHash.queryCircle(actor.entity.x, actor.entity.y, 245, this.queryBuf)) {
        this.dealCoopDamage(actor, e, 275, 'spectro', 165);
      }
      return;
    }
    if (actor.char === 'shorekeeper' && actor.skShieldTimer > 0) {
      actor.entity.invulnTimer = 0.45;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: actor.entity.x, y: actor.entity.y, radius: 185, color: '#38bdf8', width: 9 });
      for (const e of this.enemyHash.queryCircle(actor.entity.x, actor.entity.y, 185, this.queryBuf)) {
        this.dealCoopDamage(actor, e, 125, 'spectro', 48);
      }
      return;
    }
    if (actor.char === 'phoebe' && actor.shieldTimer > 0) {
      actor.prayer = Math.min(100, actor.prayer + 18);
      actor.entity.invulnTimer = 0.35;
      this.audio.playMirrorRing();
      this.emitCoopVfx({ actor: actor.slot, kind: 'feathers', x: actor.entity.x, y: actor.entity.y - 22, color: '#fde047' });
      return;
    }
    if (this.mode === 'training' && this.modeCtrl.trainingFlags.infiniteHp) return;
    if (this.mode === 'tutorial') return;

    const dmg = Math.max(4, Math.round(raw));
    actor.hp = Math.max(0, actor.hp - dmg);
    actor.entity.invulnTimer = 0.72;
    actor.entity.hitFlash = 0.25;
    actor.entity.hitStunTimer = 0.24;
    if (actor.slot === 'p1') {
      this.combo = 0;
      this.style.penalizeHit();
      if (this.settings.screenShake) this.camera.addShake(8);
    }
    this.audio.playPlayerHurt();
    this.emitCoopVfx({
      actor: 'sys',
      kind: 'dmg_num',
      x: Math.round(actor.entity.x),
      y: Math.round(actor.entity.y - 64),
      text: `-${dmg}`,
      crit: true,
      color: '#ff6b81',
    });

    if (actor.hp <= 0) {
      if (actor.reviveReady) {
        actor.reviveReady = false;
        actor.hp = Math.max(1, Math.round(actor.maxHp * 0.30));
        actor.entity.invulnTimer = 2.2;
        this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: actor.entity.x, y: actor.entity.y, radius: 320, color: '#38bdf8', width: 14 });
        this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: actor.entity.x, y: actor.entity.y, text: '🦋 终极星域免死保命! 回复30% HP!', color: '#7dd3fc' });
        return;
      }
      if (this.mode === 'pvpve_race') {
        const winnerSlot: 'p1' | 'p2' = actor.slot === 'p1' ? 'p2' : 'p1';
        this.pvpveWinner = { slot: winnerSlot, reason: `${actor.slot.toUpperCase()} 生命值归零！${winnerSlot.toUpperCase()} 获胜！` };
        this.finishRun(winnerSlot === 'p1');
        return;
      }
      actor.downedTimer = 15.0;
      actor.rescueProgress = 0;
      actor.downedEmoteTick = 0;
      actor.gliding = false;
      actor.grappleState = null;
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: actor.slot, char: actor.char, emote: 5 });
      this.displayCoopEmote(actor.slot, actor.char, 5);

      const allDown = this.getAllCoopActors().every((a) => a.downedTimer > 0 || a.hp <= 0);
      if (allDown) {
        this.finishRun(false);
      } else {
        const msg = `⚠ ${actor.slot.toUpperCase()} 濒死倒地（15s）！快靠近长按 [F] 救援！`;
        this.pushJudgment(msg, '#ef4444');
        this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'judgment', x: 0, y: 0, text: msg, color: '#ef4444' } });
      }
    }
  }

  private stepCoopHost(dt: number, localInput: InputSnapshot): void {
    const p1 = this.coopP1;
    const p2 = this.coopP2;
    const p3 = this.coopP3;
    const actors = this.getAllCoopActors();
    if (!p1 || actors.length < 1) return;

    this.lastGamepadName = localInput.gamepadName;
    if (this.beatAnalyzer.isActive()) this.beatAnalyzer.update(dt);

    const localEmote = localInput.emotePressed ?? (!this.coopLevelUpActive ? localInput.coopDigitEmote : null);
    if (localEmote !== null) {
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: 'p1', char: p1.char, emote: localEmote });
      this.displayCoopEmote('p1', p1.char, localEmote);
    }

    if (this.coopLevelUpActive) {
      this.coopLevelUpSec -= dt;
      if (this.coopLevelUpSec <= 0) {
        if (!this.coopLevelUpP1Done && this.upgradeChoices[0]) {
          const id = this.upgradeChoices[0].id;
          this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
          p1.metaphors.set(id, (p1.metaphors.get(id) ?? 0) + 1);
          this.coopLevelUpP1Done = true;
        }
        if (p2 && !this.coopLevelUpP2Done && this.coopLevelUpP2Choices[0]) {
          const id = this.coopLevelUpP2Choices[0].id;
          this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
          p2.metaphors.set(id, (p2.metaphors.get(id) ?? 0) + 1);
          this.coopLevelUpP2Done = true;
        }
        if (p3 && !this.coopLevelUpP3Done && this.coopLevelUpP3Choices[0]) {
          const id = this.coopLevelUpP3Choices[0].id;
          this.metaphors.set(id, (this.metaphors.get(id) ?? 0) + 1);
          p3.metaphors.set(id, (p3.metaphors.get(id) ?? 0) + 1);
          this.coopLevelUpP3Done = true;
        }
        this.finishCoopLevelUp();
        return;
      }
      if (this.coopSync.shouldBroadcastSnapshot(dt, this.coopNet.hasRelayGuest())) {
        this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
      }
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) { this.hudEmitTimer = 0; this.emitHud(); }
      return;
    }

    if (this.mode === 'illusive' && this.illusiveOverlay !== 'none') {
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.coopSync.consumeHostGuestInput('p2');
      this.coopSync.consumeHostGuestInput('p3');
      if ((this.illusiveOverlay === 'map' || (this.illusiveOverlay === 'event' && !this.illusiveEventOutcome)) && this.illusiveVoteTimer > 0) {
        this.illusiveVoteTimer -= dt;
        if (this.illusiveVoteTimer <= 0) {
          if (this.illusiveOverlay === 'map' && this.illusiveState) {
            const reach = getReachableNodeIds(this.illusiveState);
            const pick = this.illusiveVoteP1 ?? this.illusiveVoteP2 ?? this.illusiveVoteP3 ?? reach[0];
            if (pick) this.enterIllusiveNode(pick);
          } else if (this.illusiveOverlay === 'event' && this.illusiveActiveEventId) {
            const ev = ILLUSIVE_EVENT_MAP[this.illusiveActiveEventId];
            const pickId = this.illusiveVoteP1 ?? this.illusiveVoteP2 ?? this.illusiveVoteP3 ?? ev?.choices[0].id;
            const ch = ev?.choices.find((c) => c.id === pickId) ?? ev?.choices[0];
            if (ch) this.resolveIllusiveEventChoice(ch);
          }
        }
      }
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.12) {
        this.hudEmitTimer = 0;
        this.broadcastIllusiveState();
      }
      return;
    }

    if (this.intermissionActive) {
      this.intermissionSec -= dt;
      this.vfx.update(dt, false);
      this.camera.update(dt, false);
      this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);
      this.coopSync.consumeHostGuestInput('p2');
      this.coopSync.consumeHostGuestInput('p3');
      if (this.isAllCoopRestReady() || this.intermissionSec <= 0) {
        this.skipIntermission();
      }
      if (this.coopSync.shouldBroadcastSnapshot(dt, this.coopNet.hasRelayGuest())) {
        this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
      }
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.06) { this.hudEmitTimer = 0; this.emitHud(); }
      return;
    }

    this.vfx.update(dt, this.hecatePhantom !== null);
    if (this.camera.update(dt, this.settings.screenShake)) {
      return;
    }

    const enemyDt = this.timeFreezeTimer > 0 ? dt * 0.15 : this.liberationSlowTimer > 0 ? dt * 0.12 : dt;
    if (this.timeFreezeTimer > 0) this.timeFreezeTimer = Math.max(0, this.timeFreezeTimer - dt);
    if (this.liberationSlowTimer > 0) this.liberationSlowTimer = Math.max(0, this.liberationSlowTimer - dt);

    if (this.coopOverloadWindowSec > 0) {
      this.coopOverloadWindowSec = Math.max(0, this.coopOverloadWindowSec - dt);
      if (this.coopOverloadWindowSec <= 0 && this.coopOverloadInitiator !== null) {
        const pressedCount = this.coopOverloadPressed.size;
        this.coopOverloadInitiator = null;
        this.coopOverloadPressed.clear();
        this.executeCoopDualUltimate(pressedCount >= 2 ? pressedCount : 1);
      }
    }

    this.timeSec += dt;
    if (this.lastJudgment && (this.lastJudgment.ttl -= dt) <= 0) this.lastJudgment = null;
    if (this.bossBanner && (this.bossBanner.ttl -= dt) <= 0) this.bossBanner = null;
    if (this.biomeBanner && (this.biomeBanner.ttl -= dt) <= 0) this.biomeBanner = null;
    if (this.concertoSplash && (this.concertoSplash.ttl -= dt) <= 0) this.concertoSplash = null;
    if (this.echoToast && (this.echoToast.ttl -= dt) <= 0) this.echoToast = null;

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

    this.style.update(dt);
    this.audio.setIntensity(this.hecatePhantom ? 'overdrive' : this.boss || this.biomeStage === 3 ? 'boss' : 'calm');

    this.enemyHash.clear();
    for (const e of this.enemies) this.enemyHash.insert(e);
    if (this.boss) this.enemyHash.insert(this.boss);

    if (Math.hypot(localInput.moveX, localInput.moveY) > 0.15) {
      const ml = Math.hypot(localInput.moveX, localInput.moveY);
      this.lastMoveDirX = localInput.moveX / ml;
      this.lastMoveDirY = localInput.moveY / ml;
    }
    this.lockedTarget = this.resolveSmartSoftLock(p1.entity);
    let p1AimX = localInput.mouseScreenX + this.camX;
    let p1AimY = localInput.mouseScreenY + this.camY;
    if (localInput.gamepadAimActive) {
      p1AimX = p1.entity.x + Math.cos(localInput.gamepadAimAngle) * 280;
      p1AimY = p1.entity.y + Math.sin(localInput.gamepadAimAngle) * 280;
    } else if (this.touchMode) {
      if (this.lockedTarget) {
        p1AimX = this.lockedTarget.x;
        p1AimY = this.lockedTarget.y;
      } else {
        p1AimX = p1.entity.x + this.lastMoveDirX * 260;
        p1AimY = p1.entity.y + this.lastMoveDirY * 260;
      }
    }
    const p1AimAngle = Math.atan2(p1AimY - p1.entity.y, p1AimX - p1.entity.x);
    this.input.setVirtualAimAngle(p1AimAngle);
    const p1Bits = localInput.frame.buttonsBitmask;
    this.stepCoopCombatant(
      p1,
      dt,
      localInput.moveX,
      localInput.moveY,
      p1AimAngle,
      p1AimX,
      p1AimY,
      p1Bits & (INPUT_BIT.ATTACK | INPUT_BIT.GLIDE | INPUT_BIT.RESCUE_HOLD | INPUT_BIT.TACTICAL_HOLD),
      p1Bits,
      null
    );

    const p2In = this.coopSync.consumeHostGuestInput('p2');
    const p3In = this.coopSync.consumeHostGuestInput('p3');
    if (p2) {
      this.stepCoopCombatant(p2, dt, p2In.moveX, p2In.moveY, p2In.aimAngle, p2In.aimWorldX, p2In.aimWorldY, p2In.continuousBits, p2In.edgeBits, p2In.emote);
    }
    if (p3) {
      this.stepCoopCombatant(p3, dt, p3In.moveX, p3In.moveY, p3In.aimAngle, p3In.aimWorldX, p3In.aimWorldY, p3In.continuousBits, p3In.edgeBits, p3In.emote);
    }

    const rescueHoldBySlot: Record<'p1' | 'p2' | 'p3', boolean> = {
      p1: localInput.rescueHeld,
      p2: (p2In.continuousBits & INPUT_BIT.RESCUE_HOLD) !== 0,
      p3: (p3In.continuousBits & INPUT_BIT.RESCUE_HOLD) !== 0,
    };
    if (this.mode !== 'pvpve_race') {
      for (const downed of actors) {
        if (downed.downedTimer <= 0) continue;
        downed.downedEmoteTick += dt;
        if (downed.downedEmoteTick >= 3.2) {
          downed.downedEmoteTick = 0;
          this.coopNet.send({ t: 'EMOTE_EVENT', slot: downed.slot, char: downed.char, emote: 5 });
          this.displayCoopEmote(downed.slot, downed.char, 5);
        }
        const rescuer = actors.find(
          (cand) =>
            cand.slot !== downed.slot &&
            cand.downedTimer <= 0 &&
            cand.hp > 0 &&
            rescueHoldBySlot[cand.slot] &&
            Math.hypot(downed.entity.x - cand.entity.x, downed.entity.y - cand.entity.y) <= 130
        );
        if (rescuer) {
          downed.rescueProgress = clamp(downed.rescueProgress + dt / 2.5, 0, 1);
          if (downed.rescueProgress >= 1) {
            downed.downedTimer = 0;
            downed.rescueProgress = 0;
            downed.hp = Math.round(downed.maxHp * 0.5);
            downed.entity.invulnTimer = 2.0;
            rescuer.rescues++;
            this.metaSave = {
              ...this.metaSave,
              cumulativeStats: { ...this.metaSave.cumulativeStats, coopRescues: (this.metaSave.cumulativeStats.coopRescues ?? 0) + 1 },
            };
            this.syncLiveAchievements();
            this.audio.playTutorialChime();
            this.emitCoopVfx({ actor: downed.slot, kind: 'shockwave', x: downed.entity.x, y: downed.entity.y, radius: 195, color: '#4ade80', width: 10 });
            const msg = `✨ ${rescuer.slot.toUpperCase()} 成功救起 ${downed.slot.toUpperCase()}！恢复 50% HP + 2秒无敌！`;
            this.pushJudgment(msg, '#4ade80');
            this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'judgment', x: 0, y: 0, text: msg, color: '#4ade80' } });
          }
        } else {
          downed.rescueProgress = Math.max(0, downed.rescueProgress - dt * 0.45);
          downed.downedTimer -= dt;
          if (downed.downedTimer <= 0) {
            this.finishRun(false);
            return;
          }
        }
      }
    }

    const cutoff3s = this.timeSec - 3;
    for (const a of actors) {
      while (a.dpsLog.length > 0 && a.dpsLog[0].t < cutoff3s) a.dpsLog.shift();
      a.dps3s = a.dpsLog.reduce((acc, item) => acc + item.dmg, 0) / 3;
      a.peakDps = Math.max(a.peakDps, a.dps3s);
    }

    this.dualUltCharge = Math.min(...actors.map((a) => a.dualCharge));

    if (this.mode === 'training') {
      const f = this.modeCtrl.trainingFlags;
      if (f.infiniteHp) { for (const a of actors) { a.hp = a.maxHp; a.downedTimer = 0; } }
      if (f.infiniteEnergy) {
        for (const a of actors) {
          a.prayer = 100; a.fervor = 120; a.libCd = 0; a.tuned = true; a.shieldCd = 0; a.waltzCd = 0;
          a.dualCharge = 100;
          while (a.notes.length < 6) a.notes.push(a.notes.length % 2 === 0 ? 'string' : 'vocal');
        }
        this.dualUltCharge = 100;
      }
      if (f.fullConcerto) { for (const a of actors) a.dualCharge = 100; this.dualUltCharge = 100; this.concerto = 100; }
      if (f.zeroEchoCd) { for (const a of actors) a.echoCd = 0; }
      while (this.dummyDmgLog.length > 0 && this.dummyDmgLog[0].t < cutoff3s) this.dummyDmgLog.shift();
    }

    if ((this.mode === 'hologram_rush' || this.mode === 'custom_stage') && this.modeCtrl.hasCrisis('bleed_dot')) {
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 1.0;
        for (const a of actors) {
          if (a.downedTimer <= 0) a.hp = Math.max(1, a.hp - 2);
        }
      }
    }

    this.camX += (clamp(p1.entity.x - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW)) - this.camX) * Math.min(1, dt * 6.8);
    this.camY += (clamp(p1.entity.y - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH)) - this.camY) * Math.min(1, dt * 6.8);

    const bp = this.audio.getBeatPhase();
    for (const a of actors) {
      a.lastAnim = a.anim.update(dt, a.entity.vx, a.entity.vy, bp, a.entity.dodgeTimer > 0);
    }

    this.updateMirrorRing(dt);
    this.updateHecatePhantom(dt);
    this.updateLilyNodes(dt);
    if (this.stellarDomain) {
      this.stellarDomain.life -= dt;
      this.stellarDomain.tickCd -= dt;
      if (this.stellarDomain.tickCd <= 0) {
        this.stellarDomain.tickCd = 1.4;
        for (const a of this.getLivingCoopActors()) {
          a.hp = Math.min(a.maxHp, Math.round(a.hp + a.maxHp * 0.05));
        }
      }
      if (this.stellarDomain.life <= 0) this.stellarDomain = null;
    }
    for (const a of actors) {
      this.updateAirbornePhysics(a.entity, dt, a);
      this.updateBattlefieldInteractables(dt, a.entity, a);
    }

    const anchorActor = p1.downedTimer <= 0 ? p1 : (actors.find((a) => a.downedTimer <= 0) ?? p1);
    if (this.mode === 'pvpve_race') {
      if (this.pvpveP1SmokeSec > 0) this.pvpveP1SmokeSec = Math.max(0, this.pvpveP1SmokeSec - dt);
      if (this.pvpveP2SmokeSec > 0) this.pvpveP2SmokeSec = Math.max(0, this.pvpveP2SmokeSec - dt);
      if (this.pvpveP1AlertSec > 0) this.pvpveP1AlertSec = Math.max(0, this.pvpveP1AlertSec - dt);
      if (this.pvpveP2AlertSec > 0) this.pvpveP2AlertSec = Math.max(0, this.pvpveP2AlertSec - dt);
      if (this.pvpveP1ChaosSec > 0) {
        this.pvpveP1ChaosSec = Math.max(0, this.pvpveP1ChaosSec - dt);
        if (this.pvpveP1ChaosSec <= 0) this.pvpveP1Chaos = 'none';
      }
      if (this.pvpveP2ChaosSec > 0) {
        this.pvpveP2ChaosSec = Math.max(0, this.pvpveP2ChaosSec - dt);
        if (this.pvpveP2ChaosSec <= 0) this.pvpveP2Chaos = 'none';
      }
      this.pvpveChaosTickCd -= dt;
      if (this.pvpveChaosTickCd <= 0) {
        this.pvpveChaosTickCd = 1.0;
        if (this.pvpveP1Chaos === 'gravity' && this.pvpveP1ChaosSec > 0) {
          p1.entity.x += (760 - p1.entity.x) * 0.25;
          p1.entity.y += (WORLD_H / 2 - p1.entity.y) * 0.25;
        }
        if (this.pvpveP2Chaos === 'gravity' && this.pvpveP2ChaosSec > 0 && p2) {
          p2.entity.x += (2040 - p2.entity.x) * 0.25;
          p2.entity.y += (WORLD_H / 2 - p2.entity.y) * 0.25;
        }
      }
      const p1Remaining = this.enemies.some((e) => e.arenaZone === 0 && e.hp > 0);
      const p2Remaining = this.enemies.some((e) => e.arenaZone === 1 && e.hp > 0);
      if (!p1Remaining) {
        if (this.pvpveP1Wave >= this.pvpveTotalWaves) {
          this.pvpveWinner = { slot: 'p1', reason: 'P1 率先清完全部 5 波怪潮夺冠！' };
          this.finishRun(true);
          return;
        }
        this.pvpveP1Wave++;
        this.pvpveP1Pts = Math.min(150, this.pvpveP1Pts + 25);
        this.spawnPvpveLaneWave(0, this.pvpveP1Wave);
        this.pushJudgment(`⚡ P1 突入第 ${this.pvpveP1Wave}/${this.pvpveTotalWaves} 波！`, '#38bdf8');
      }
      if (!p2Remaining && p2) {
        if (this.pvpveP2Wave >= this.pvpveTotalWaves) {
          this.pvpveWinner = { slot: 'p2', reason: 'P2 率先清完全部 5 波怪潮夺冠！' };
          this.finishRun(false);
          return;
        }
        this.pvpveP2Wave++;
        this.pvpveP2Pts = Math.min(150, this.pvpveP2Pts + 25);
        this.spawnPvpveLaneWave(1, this.pvpveP2Wave);
        this.emitCoopVfx({ actor: 'p2', kind: 'judgment', x: p2.entity.x, y: p2.entity.y, text: `⚡ P2 突入第 ${this.pvpveP2Wave}/${this.pvpveTotalWaves} 波！`, color: '#f472b6' });
      }
    } else if (this.mode === 'custom_stage' && this.workshopConfig) {
      if (this.enemies.length === 0 && !this.boss) {
        if (!this.workshopBossPhase) {
          if (this.workshopWave < this.workshopConfig.waves) {
            this.spawnCustomWorkshopWave(this.workshopWave + 1);
          } else {
            this.spawnCustomWorkshopBosses();
          }
        } else {
          this.finishRun(true);
          return;
        }
      }
    } else if (this.mode === 'hologram_rush') {
      if (this.modeCtrl.bossRushInterlude > 0) {
        this.modeCtrl.bossRushInterlude -= dt;
        if (this.modeCtrl.bossRushInterlude <= 0) {
          this.spawnBossRushWave(this.modeCtrl.bossRushStage + 1);
          if (this.boss) this.scaleCoopEnemyHp(this.boss);
        }
      }
      if (this.modeCtrl.hasCrisis('prism_jammer')) {
        this.modeCtrl.prismJammerTimer -= dt;
        if (this.modeCtrl.prismJammerTimer <= 0) {
          this.modeCtrl.prismJammerTimer = 25;
          const pr = this.director.createEchoEnemy('prism', anchorActor.entity.x + 260, anchorActor.entity.y + 120, this.timeSec, 'hologram', this.rng);
          this.scaleCoopEnemyHp(pr);
          this.enemies.push(pr);
        }
      }
    } else if (this.mode === 'finale_rush') {
      if (this.modeCtrl.finaleSupplyActive) {
        this.modeCtrl.finaleSupplyTimer -= dt;
        if (this.modeCtrl.finaleSupplyTimer <= 0) {
          this.spawnFinaleRushWave(this.modeCtrl.finaleStage + 1);
        }
      }
    } else if (this.mode === 'tower') {
      if (this.modeCtrl.towerChoosingDoor) {
        this.coopTowerVoteSec -= dt;
        if (this.coopTowerVoteSec <= 0) {
          this.resolveCoopTowerDoorVote();
        }
      } else {
        this.modeCtrl.towerFloorTimeSec += dt;
        if (this.enemies.length === 0 && !this.boss) {
          const ft = this.modeCtrl.towerFloorTimeSec;
          const earned = ft <= 28 ? 3 : ft <= 48 ? 2 : 1;
          this.modeCtrl.towerTotalStars += earned;
          this.modeCtrl.towerChoosingDoor = true;
          this.coopTowerVoteP1 = null;
          this.coopTowerVoteP2 = null;
          this.coopTowerVoteSec = 10.0;
          this.audio.playLevelUp();
          const msg = `第 ${this.modeCtrl.towerFloor} 层清空 (+${earned}★)！双人投票选门 (10s)！`;
          this.pushJudgment(msg, '#fde047');
          this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'judgment', x: 0, y: 0, text: msg, color: '#fde047' } });
        }
      }
    } else if (this.mode === 'illusive') {
      if (this.illusiveOverlay === 'none' && this.enemies.length === 0 && !this.boss) {
        this.onIllusiveCombatRoomCleared();
        return;
      }
    } else if (this.mode !== 'training' && this.mode !== 'tutorial') {
      const ev = this.director.update(
        enemyDt,
        this.timeSec,
        this.biomeStage,
        this.difficulty,
        this.enemies.length,
        this.boss !== null,
        this.isEndless,
        anchorActor.entity.x,
        anchorActor.entity.y,
        1 + this.getMetaphorLv('shiny_luck'),
        this.rng
      );
      if (ev.enemies.length > 0) {
        for (const e of ev.enemies) this.scaleCoopEnemyHp(e);
        this.enemies.push(...ev.enemies);
      }
      if (ev.boss) {
        this.scaleCoopEnemyHp(ev.boss);
        this.boss = ev.boss;
        const bossActId = mapBossEchoToActionId(ev.boss.echoId);
        if (bossActId) void this.actionSprites.preloadBoss(bossActId);
        const meta = BOSS_ECHO_META[ev.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'];
        this.bossBanner = { bossId: ev.boss.echoId as 'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate', name: meta.name, subtitle: meta.subtitle, ttl: 4.5, maxTtl: 4.5 };
        if (ev.boss.echoId === 'nightmare_hecate') {
          this.arenaRingActive = true;
          this.arenaRingRadius = 1140;
        }
      }
    }

    this.updateStageHazards(enemyDt, anchorActor.entity);
    this.updateGroundZones(enemyDt, anchorActor.entity);
    this.updateProjectiles(dt, enemyDt, anchorActor.entity);
    this.updateEnemies(enemyDt, anchorActor.entity);
    this.updatePickups(dt, anchorActor.entity);
    this.updateEffects(dt);
    this.banter.update(dt, p1.hp / Math.max(1, p1.maxHp));
    this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);

    // Sync Host aggregate HP field for HUD compatibility
    this.hp = p1.hp;
    this.maxHp = p1.maxHp;

    // 25Hz (P2P) / 16Hz (Cloud Relay) Authoritative Snapshot Broadcast (strictly ZERO particles!)
    if (this.coopSync.shouldBroadcastSnapshot(dt, this.coopNet.transportMode === 'relay')) {
      this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private stepCoopCombatant(
    actor: CoopCombatantState,
    dt: number,
    moveX: number,
    moveY: number,
    aimAngle: number,
    aimX: number,
    aimY: number,
    continuousBits: number,
    edgeBits: number,
    emote: EmoteIndex | null
  ): void {
    const hero = actor.entity;
    if (emote !== null) {
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: actor.slot, char: actor.char, emote });
      this.displayCoopEmote(actor.slot, actor.char, emote);
    }
    if (actor.downedTimer > 0 || actor.hp <= 0) {
      // Downed 15s crawl state: very slow movement (28% speed), no skills/attacks!
      const crawlSpd = 278 * 0.28;
      hero.vx += (moveX * crawlSpd - hero.vx) * Math.min(1, dt * 10);
      hero.vy += (moveY * crawlSpd - hero.vy) * Math.min(1, dt * 10);
      hero.x = clamp(hero.x + hero.vx * dt, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      hero.y = clamp(hero.y + hero.vy * dt, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      this.resolvePillarCollisions(hero);
      actor.gliding = false;
      actor.pose = 'idle';
      return;
    }

    // Cooldowns & passive circuit regen
    const stats = this.getEchoStats();
    const oceanBoost = actor.weaponId === 'oceans_gift' ? 1.35 : 1;
    actor.prayer = clamp(actor.prayer + dt * 7.0 * stats.energyRegen * oceanBoost, 0, 100);
    actor.skillCd = Math.max(0, actor.skillCd - dt);
    actor.libCd = Math.max(0, actor.libCd - dt);
    actor.echoCd = Math.max(0, actor.echoCd - dt);
    actor.attackCd = Math.max(0, actor.attackCd - dt);
    actor.grappleCd = Math.max(0, actor.grappleCd - dt);
    actor.shieldCd = Math.max(0, actor.shieldCd - dt);
    actor.waltzCd = Math.max(0, actor.waltzCd - dt);
    actor.guardCd = Math.max(0, actor.guardCd - dt);
    actor.skShieldCd = Math.max(0, actor.skShieldCd - dt);
    if (actor.guardTimer > 0) actor.guardTimer = Math.max(0, actor.guardTimer - dt);
    if (actor.skShieldTimer > 0) actor.skShieldTimer = Math.max(0, actor.skShieldTimer - dt);
    if (actor.berserkSec > 0) actor.berserkSec = Math.max(0, actor.berserkSec - dt);
    else actor.blaze = clamp(actor.blaze + dt * 4, 0, 100);
    if (actor.dodgeCounterTimer > 0) actor.dodgeCounterTimer = Math.max(0, actor.dodgeCounterTimer - dt);
    if (actor.weaponSwing > 0) actor.weaponSwing = Math.max(0, actor.weaponSwing - dt * 3.8);
    if (actor.poseTimer > 0) {
      actor.poseTimer -= dt;
      if (actor.poseTimer <= 0) actor.pose = 'idle';
    }
    if (actor.shieldTimer > 0) {
      actor.shieldTimer -= dt;
      if (actor.shieldTimer <= 0) this.detonateCoopPhoebeShield(actor);
    }

    actor.aimAngle = aimAngle;

    // Grapple (`T`) start & flight
    if ((edgeBits & INPUT_BIT.GRAPPLE) !== 0 && !actor.grappleState && actor.grappleCd <= 0) {
      const gt = this.getSmartGrappleTarget(hero, aimX, aimY);
      if (gt) {
        actor.grappleState = { startX: hero.x, startY: hero.y, targetX: gt.x, targetY: gt.y, isBossPlunge: gt.isBossPlunge, speed: 1480 };
        actor.grappleCd = 2.0;
        hero.invulnTimer = Math.max(hero.invulnTimer, 0.55);
        this.audio.playDash();
      }
    }

    if (actor.grappleState) {
      actor.gliding = false;
      const gs = actor.grappleState;
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.25);
      const dx = gs.targetX - hero.x;
      const dy = gs.targetY - hero.y;
      const dist = Math.hypot(dx, dy);
      const step = gs.speed * dt;
      hero.afterimages.push({ x: hero.x, y: hero.y, life: 0.65, flipX: dx < 0, view: 'side' });
      if (dist <= step + 18) {
        hero.x = gs.targetX;
        hero.y = gs.targetY;
        actor.grappleState = null;
        if (gs.isBossPlunge) {
          if (actor.char === 'phoebe') {
            this.castCoopSwordRain(actor, hero.x, hero.y);
          } else {
            this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 280, color: '#fde047', width: 12 });
            this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: hero.x, y: hero.y, radius: 120, color: '#ff2a55', decalKind: 'boss_crater' });
            for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 280, this.queryBuf)) {
              this.dealCoopDamage(actor, e, 520, 'havoc', 140);
            }
          }
        }
      } else {
        hero.x += (dx / dist) * step;
        hero.y += (dy / dist) * step;
      }
    } else {
      // Standard movement, Shift Dodge & Phoebe Broom-Staff Glide
      if (hero.invulnTimer > 0) hero.invulnTimer -= dt;
      if (hero.hitFlash > 0) hero.hitFlash -= dt;
      if (hero.hitStunTimer > 0) hero.hitStunTimer = Math.max(0, hero.hitStunTimer - dt);
      if (hero.cancelBoostTimer > 0) hero.cancelBoostTimer = Math.max(0, hero.cancelBoostTimer - dt);
      if (hero.portalCd > 0) hero.portalCd = Math.max(0, hero.portalCd - dt);
      if (hero.dodgeCooldown > 0) hero.dodgeCooldown -= dt;
      for (let i = hero.afterimages.length - 1; i >= 0; i--) {
        hero.afterimages[i].life -= dt * 3.5;
        if (hero.afterimages[i].life <= 0) hero.afterimages.splice(i, 1);
      }
      const onPad = this.picnicPads.some((p) => Math.abs(hero.x - p.x) < p.w * 0.5 && Math.abs(hero.y - p.y) < p.h * 0.5);
      const inStasis =
        !actor.gliding &&
        this.groundZones.some((z) => z.owner === 'enemy' && (z.kind === 'time_stasis' || z.kind === 'ice_slow') && Math.hypot(hero.x - z.x, hero.y - z.y) < z.radius);
      const spd = 278 * (1 + this.metaSave.upgrades.moveSpeed * 0.05) * (onPad ? 1.25 : 1) * (hero.cancelBoostTimer > 0 ? 1.22 : 1) * (inStasis ? 0.52 : 1);
      const canGlide = (actor.char === 'phoebe' || actor.char === 'shorekeeper') && (continuousBits & INPUT_BIT.GLIDE) !== 0 && actor.stamina > 2;
      actor.gliding = canGlide;
      if (canGlide) actor.stamina = Math.max(0, actor.stamina - dt * 30);
      else actor.stamina = Math.min(100, actor.stamina + dt * 26);

      if ((edgeBits & INPUT_BIT.DODGE) !== 0 && hero.dodgeCooldown <= 0) {
        actor.attackCd = 0;
        hero.hitStunTimer = 0;
        hero.cancelBoostTimer = 0.24;
        hero.dodgeTimer = 0.2;
        hero.dodgeCooldown = 0.65;
        hero.invulnTimer = Math.max(hero.invulnTimer, 0.28);
        hero.dodgeDirX = moveX !== 0 || moveY !== 0 ? moveX : 1;
        hero.dodgeDirY = moveX !== 0 || moveY !== 0 ? moveY : 0;
        this.audio.playDash();
        if (this.isInLowGravZone(hero.x, hero.y) && hero.airHeight < 18) {
          hero.airHeight = 26;
          hero.airVelZ = 430;
        }
        const threatNear =
          this.projectiles.some((p) => p.owner === 'enemy' && Math.hypot(p.x - hero.x, p.y - hero.y) < 92) ||
          this.allLivingTargets().some((e) => e.parryWindowTimer > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) < 185);
        if (threatNear) {
          this.perfectDodges++;
          actor.perfectDodges++;
          actor.dualCharge = clamp(actor.dualCharge + 18, 0, 100);
          actor.dodgeCounterTimer = 1.5;
          if (actor.char === 'phrolova') {
            actor.reincarnation = true;
            this.setCoopPose(actor, 'dodge', 0.42);
          }
          this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 185, color: '#7dd3fc', width: 8 });
          this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: hero.x, y: hero.y, text: '极限闪避! 反击就绪!', color: '#7dd3fc' });
        }
      }

      if (hero.dodgeTimer > 0) {
        hero.dodgeTimer -= dt;
        hero.vx = hero.dodgeDirX * spd * 2.5;
        hero.vy = hero.dodgeDirY * spd * 2.5;
        hero.afterimages.push({ x: hero.x, y: hero.y, life: 0.72, flipX: hero.dodgeDirX < 0, view: 'side' });
      } else if (actor.gliding) {
        const gx = moveX !== 0 || moveY !== 0 ? moveX : hero.dodgeDirX;
        const gy = moveX !== 0 || moveY !== 0 ? moveY : hero.dodgeDirY;
        hero.vx += (gx * spd * 1.65 - hero.vx) * Math.min(1, dt * 11);
        hero.vy += (gy * spd * 1.65 - hero.vy) * Math.min(1, dt * 11);
      } else {
        hero.vx += (moveX * spd - hero.vx) * Math.min(1, dt * 14);
        hero.vy += (moveY * spd - hero.vy) * Math.min(1, dt * 14);
      }
      const laneCenterX = this.mode === 'pvpve_race' ? (actor.slot === 'p2' ? 2040 : 760) : WORLD_W / 2;
      hero.x = clamp(hero.x + hero.vx * dt, laneCenterX - this.arenaHalfW, laneCenterX + this.arenaHalfW);
      hero.y = clamp(hero.y + hero.vy * dt, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      this.resolvePillarCollisions(hero);
    }

    if (this.mode === 'pvpve_race') {
      if ((edgeBits & INPUT_BIT.DISRUPT_RED) !== 0) this.executePvpveDisruption(actor, 'red_mob');
      if ((edgeBits & INPUT_BIT.DISRUPT_SMOKE) !== 0) this.executePvpveDisruption(actor, 'smoke');
      if ((edgeBits & INPUT_BIT.DISRUPT_CHAOS) !== 0) this.executePvpveDisruption(actor, 'chaos');
    }

    // Combat Skills & Attacks
    if ((edgeBits & INPUT_BIT.ABSORB) !== 0) this.tryCoopAbsorbEcho(actor);
    if ((edgeBits & INPUT_BIT.PARRY) !== 0) this.tryCoopReverseCounter(actor, false);
    if ((edgeBits & INPUT_BIT.DUAL_ULT) !== 0) this.triggerCoopDualUltimate(actor);
    if ((edgeBits & INPUT_BIT.TACTICAL) !== 0) this.castCoopTactical(actor, aimX, aimY);
    if ((edgeBits & INPUT_BIT.ECHO) !== 0) this.castCoopEcho(actor, aimX, aimY);
    if ((edgeBits & INPUT_BIT.LIBERATION) !== 0) this.castCoopLiberation(actor);
    if ((edgeBits & INPUT_BIT.SKILL_HOLD) !== 0) this.castCoopSkillHold(actor);
    if ((edgeBits & INPUT_BIT.SKILL_TAP) !== 0) this.castCoopSkillTap(actor, aimX, aimY);
    if ((edgeBits & INPUT_BIT.HEAVY) !== 0) this.castCoopHeavy(actor, aimX, aimY);
    if ((continuousBits & INPUT_BIT.ATTACK) !== 0 && actor.attackCd <= 0) {
      this.castCoopNormalAttack(actor, aimX, aimY);
    }

    // Update facing & sustained pose
    if (Math.abs(hero.vx) > 20) actor.facingLeft = hero.vx < 0;
    else actor.facingLeft = Math.cos(aimAngle) < 0;

    if (actor.poseTimer <= 0) {
      if (actor.char === 'phoebe') {
        if (actor.shieldTimer > 0) actor.pose = 'shield';
        else if (actor.gliding) actor.pose = 'glide';
        else if (actor.grappleState) actor.pose = 'dash';
        else actor.pose = 'idle';
      } else if (actor.char === 'zani') {
        if (actor.guardTimer > 0) actor.pose = 'guard_parry';
        else actor.pose = 'idle';
      } else if (actor.char === 'shorekeeper') {
        if (actor.gliding) actor.pose = 'butterfly_glide';
        else actor.pose = 'idle';
      } else {
        if (this.hecatePhantom !== null) actor.pose = 'ultimate';
        else if (actor.grappleState) actor.pose = 'dodge';
        else actor.pose = 'idle';
      }
    }
  }

  private setCoopPose(actor: CoopCombatantState, pose: CoopCombatantState['pose'], dur: number): void {
    actor.pose = pose;
    actor.poseTimer = Math.max(actor.poseTimer, dur);
  }

  private dealCoopDamage(
    actor: CoopCombatantState,
    e: EchoEnemyEntity,
    raw: number,
    el: ElementType | 'none',
    vibDmg = 0
  ): void {
    const isDummy = this.dummyId !== null && e.id === this.dummyId;
    const before = e.hp;
    const prevDummyTotal = this.dummyTotalDmg;
    this.dealDamage(e, raw, el, actor.char, vibDmg);
    const dealt = isDummy ? Math.max(0, this.dummyTotalDmg - prevDummyTotal) : Math.max(0, before - e.hp);
    if (dealt > 0) {
      actor.damageDealt += dealt;
      actor.dpsLog.push({ t: this.timeSec, dmg: dealt });
      actor.dualCharge = clamp(actor.dualCharge + 0.85, 0, 100);
    }
  }

  private castCoopNormalAttack(actor: CoopCombatantState, mx: number, my: number): void {
    const hero = actor.entity;
    if (hero.airHeight > 22 && !hero.plunging) {
      this.startPlungeSlam(hero, actor);
      return;
    }
    const ang = Math.atan2(my - hero.y, mx - hero.x);
    const dodgeMult = actor.dodgeCounterTimer > 0 ? 1.8 : 1.0;
    actor.dodgeCounterTimer = 0;
    actor.weaponSwing = 0.9;

    if (actor.char === 'zani') {
      const berserk = actor.berserkSec > 0;
      actor.attackCd = berserk ? 0.25 : 0.27;
      actor.combo = (actor.combo + 1) % 3;
      actor.blaze = clamp(actor.blaze + 14, 0, 100);
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#f97316';
      this.setCoopPose(actor, berserk || actor.combo >= 1 ? 'greatsword_slash' : 'guard_parry', 0.34);
      this.emitCoopVfx({ actor: actor.slot, kind: 'slash_ribbon', x: hero.x, y: hero.y - 16, angle: ang, arcSpan: berserk ? 2.8 : 1.5, radius: berserk ? 128 : 84, color: '#7c2d12', color2: col, width: berserk ? 32 : 20 });
      const hx = hero.x + Math.cos(ang) * 70;
      const hy = hero.y + Math.sin(ang) * 70;
      for (const e of this.enemyHash.queryCircle(hx, hy, berserk ? 195 : 135, this.queryBuf)) {
        this.dealCoopDamage(actor, e, (berserk ? 195 : 88) * dodgeMult, 'spectro', berserk ? 60 : 32);
      }
      if (berserk) {
        this.spawnProjectile({ owner: 'zani', coopActor: actor.slot, kind: 'zani_blaze_wave', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(ang) * 680, vy: Math.sin(ang) * 680, radius: 26, damage: 130, vibDamage: 44, critChance: this.getEchoStats().critRate, pierce: 4, bouncesLeft: 0, life: 0.65, maxLife: 0.65, rot: ang, rotSpeed: 0, color: col });
      }
      this.tryCoopReverseCounter(actor, true);
      return;
    }
    if (actor.char === 'shorekeeper') {
      actor.attackCd = 0.22;
      actor.combo = (actor.combo + 1) % 3;
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#38bdf8';
      this.setCoopPose(actor, 'stellar_wave', 0.32);
      this.spawnProjectile({ owner: 'shorekeeper', coopActor: actor.slot, kind: actor.combo === 2 ? 'star_butterfly' : 'star_wave', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, radius: 15, damage: 58 * dodgeMult, vibDamage: 22, critChance: this.getEchoStats().critRate, pierce: 2, bouncesLeft: 0, life: 1.35, maxLife: 1.35, rot: ang, rotSpeed: 0, color: col, homing: true });
      this.tryCoopReverseCounter(actor, true);
      return;
    }
    if (actor.char === 'phoebe') {
      const inMirror = this.mirrorRings.some((mr) => Math.hypot(hero.x - mr.x, hero.y - mr.y) <= mr.radius);
      actor.attackCd = inMirror ? 0.16 : 0.24;
      if (inMirror) {
        actor.mirrorCombo++;
        if (actor.mirrorCombo >= 4) {
          actor.mirrorCombo = 0;
          this.castCoopSwordRain(actor, mx, my);
        }
      } else {
        actor.mirrorCombo = 0;
      }
      const bolts = inMirror ? 2 : 1;
      for (let k = 0; k < bolts; k++) {
        const a = ang + (bolts === 2 ? (k === 0 ? -0.1 : 0.1) : 0);
        this.spawnProjectile({
          owner: 'phoebe',
          coopActor: actor.slot,
          kind: inMirror ? 'shamir_star' : 'spectro_bolt',
          element: 'spectro',
          x: hero.x,
          y: hero.y - 16,
          vx: Math.cos(a) * (inMirror ? 760 : 620),
          vy: Math.sin(a) * (inMirror ? 760 : 620),
          radius: inMirror ? 13 : 11,
          damage: (inMirror ? 46 : 34) * dodgeMult,
          vibDamage: inMirror ? 20 : 14,
          critChance: this.getEchoStats().critRate,
          pierce: 1,
          bouncesLeft: 0,
          life: 1.0,
          maxLife: 1.0,
          rot: a,
          rotSpeed: 0,
          color: actor.weaponId === 'luminous_hymn' ? '#e879f9' : inMirror ? '#fde047' : '#fef08a',
        });
      }
    } else {
      actor.attackCd = 0.22;
      this.setCoopPose(actor, 'music_slash', 0.34);
      actor.combo = (actor.combo + 1) % 3;
      if (actor.reincarnation) {
        actor.reincarnation = false;
        if (actor.notes.length < 6) actor.notes.push('string');
        actor.aftersound++;
        this.emitCoopVfx({ actor: actor.slot, kind: 'slash_ribbon', x: hero.x, y: hero.y - 14, angle: ang, arcSpan: Math.PI * 0.92, radius: 92, color: '#180010', color2: '#ff2a55', width: 26 });
        this.emitCoopVfx({ actor: actor.slot, kind: 'spider_lily', x: hero.x + Math.cos(ang) * 76, y: hero.y + Math.sin(ang) * 76, radius: 86, color: '#fb7185' });
        this.addLilyNode(hero.x + Math.cos(ang) * 76, hero.y + Math.sin(ang) * 76, 7.0);
        this.spawnProjectile({
          owner: 'phrolova',
          coopActor: actor.slot,
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 650,
          vy: Math.sin(ang) * 650,
          radius: 26,
          damage: (118 + actor.aftersound * 10) * dodgeMult,
          vibDamage: 42,
          critChance: this.getEchoStats().critRate,
          pierce: 4,
          bouncesLeft: 0,
          life: 0.52,
          maxLife: 0.52,
          rot: ang,
          rotSpeed: 0,
          color: '#ff2a55',
        });
      } else {
        if (actor.combo === 2) actor.reincarnation = true;
        this.emitCoopVfx({ actor: actor.slot, kind: 'slash_ribbon', x: hero.x, y: hero.y - 14, angle: ang, arcSpan: 1.35, radius: 62, color: '#2e1065', color2: '#c084fc', width: 16 });
        this.spawnProjectile({
          owner: 'phrolova',
          coopActor: actor.slot,
          kind: 'havoc_slash',
          element: 'havoc',
          x: hero.x,
          y: hero.y - 14,
          vx: Math.cos(ang) * 620,
          vy: Math.sin(ang) * 620,
          radius: 16,
          damage: 38 * dodgeMult,
          vibDamage: 16,
          critChance: this.getEchoStats().critRate,
          pierce: 2,
          bouncesLeft: 0,
          life: 0.5,
          maxLife: 0.5,
          rot: ang,
          rotSpeed: 0,
          color: '#c084fc',
        });
      }
    }
    this.tryCoopReverseCounter(actor, true);
  }

  private castCoopHeavy(actor: CoopCombatantState, mx: number, my: number): void {
    const hero = actor.entity;
    if (actor.char === 'phoebe') {
      if (actor.prayer >= 100 && actor.stance !== 'absolution') {
        actor.prayer = 0;
        actor.fervor = 120;
        actor.stance = 'absolution';
        this.emitCoopVfx({ actor: actor.slot, kind: 'feathers', x: hero.x, y: hero.y, color: '#fde047' });
      }
      const cost = actor.stance === 'absolution' ? 15 : 30;
      if (actor.fervor < cost) return;
      actor.fervor -= cost;
      this.setCoopPose(actor, 'heavy_cast', 0.48);
      actor.weaponSwing = 1.0;
      const isConf = actor.stance === 'confession';
      const r = 142;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: mx, y: my, radius: r, color: isConf ? '#38bdf8' : '#fde047', width: 10 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'feathers', x: mx, y: my, color: isConf ? '#38bdf8' : '#fde047' });
      if (actor.weaponId === 'radiant_bbq_skewer') {
        for (let k = -1; k <= 1; k++) {
          this.spawnProjectile({
            owner: 'phoebe',
            coopActor: actor.slot,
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
          });
        }
      }
      for (const e of this.enemyHash.queryCircle(mx, my, r, this.queryBuf)) {
        if (isConf) {
          this.applyFrazzle(e, 5);
          this.dealCoopDamage(actor, e, 118, 'spectro', 42);
        } else {
          const fm = e.frazzleStacks > 0 ? 2.8 : 1.0;
          this.dealCoopDamage(actor, e, 190 * fm, 'spectro', 56);
        }
      }
      this.dualUltCharge = clamp(this.dualUltCharge + 10, 0, 100);
    } else {
      if (actor.notes.length < 6) return;
      actor.tuned = true;
      this.setCoopPose(actor, 'music_slash', 0.55);
      actor.weaponSwing = 1.0;
      this.emitCoopVfx({ actor: actor.slot, kind: 'spiral_finale', x: hero.x, y: hero.y });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 320, color: '#e11d48', width: 12 });
      const dmg = 340 + actor.aftersound * 28;
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 320, this.queryBuf)) {
        e.x += (hero.x - e.x) * 0.48;
        e.y += (hero.y - e.y) * 0.48;
        e.freezeTimer = Math.max(e.freezeTimer, 1.5);
        this.dealCoopDamage(actor, e, dmg, 'havoc', 110);
      }
      this.dualUltCharge = clamp(this.dualUltCharge + 18, 0, 100);
      this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: hero.x, y: hero.y, text: '谱曲终末! 已进入【定音】!', color: '#ff2a55' });
    }
  }

  private castCoopSkillHold(actor: CoopCombatantState): void {
    if (actor.char === 'phoebe' && actor.prayer >= 100) {
      actor.prayer = 0;
      actor.fervor = 120;
      actor.stance = 'confession';
      this.emitCoopVfx({ actor: actor.slot, kind: 'feathers', x: actor.entity.x, y: actor.entity.y, color: '#38bdf8' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: actor.entity.x, y: actor.entity.y, radius: 170, color: '#38bdf8', width: 8 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: actor.entity.x, y: actor.entity.y, text: '切换【告解形态】(+5光噪)', color: '#38bdf8' });
    }
  }

  private castCoopSkillTap(actor: CoopCombatantState, mx: number, my: number): void {
    const hero = actor.entity;
    if (actor.char === 'zani') {
      if (actor.skillCd > 0) return;
      actor.skillCd = 5.5;
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#f97316';
      this.setCoopPose(actor, 'plunge_slam', 0.52);
      actor.weaponSwing = 1.0;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: mx, y: my, radius: 240, color: col, width: 12 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: mx, y: my, radius: 145, color: col, decalKind: 'boss_crater' });
      for (const e of this.enemyHash.queryCircle(mx, my, 240, this.queryBuf)) {
        const stacks = e.frazzleStacks;
        if (stacks > 0) {
          e.frazzleStacks = 0;
          this.dealCoopDamage(actor, e, (190 + stacks * 120) * 2.0, 'spectro', 120);
          actor.blaze = clamp(actor.blaze + 35, 0, 100);
        } else {
          this.dealCoopDamage(actor, e, 195, 'spectro', 72);
        }
      }
      return;
    }
    if (actor.char === 'shorekeeper') {
      if (actor.skillCd > 0) return;
      actor.skillCd = 7.5;
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#38bdf8';
      this.setCoopPose(actor, 'stellar_wave', 0.5);
      actor.weaponSwing = 1.0;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 210, color: col, width: 9 });
      for (const a of this.getLivingCoopActors()) {
        a.hp = Math.min(a.maxHp, Math.round(a.hp + a.maxHp * 0.24));
      }
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + this.timeSec;
        this.spawnProjectile({ owner: 'shorekeeper', coopActor: actor.slot, kind: 'star_butterfly', element: 'spectro', x: hero.x, y: hero.y - 18, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, radius: 13, damage: 118, vibDamage: 26, critChance: this.getEchoStats().critRate, pierce: 1, bouncesLeft: 0, life: 2.2, maxLife: 2.2, rot: a, rotSpeed: 0, color: col, homing: true });
      }
      return;
    }
    if (actor.char === 'phoebe') {
      if (this.mirrorRings.length > 0 && actor.skillCd <= 0.1) {
        const mr = this.mirrorRings.pop()!;
        hero.x = mr.x;
        hero.y = mr.y;
        hero.invulnTimer = 0.4;
        actor.skillCd = 3.8;
        this.audio.playMirrorRing();
        this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: mr.x, y: mr.y, radius: mr.radius, color: '#fde047', width: 10 });
        for (const e of this.enemyHash.queryCircle(mr.x, mr.y, mr.radius, this.queryBuf)) {
          this.dealCoopDamage(actor, e, 150, 'spectro', 48);
        }
      } else if (actor.skillCd <= 0) {
        actor.skillCd = 0.65;
        const r = MIRROR_RING_RADIUS;
        if (this.mirrorRings.length >= 2) this.mirrorRings.shift();
        this.mirrorRings.push({ id: this.nextEntityId++, x: mx, y: my, radius: r, life: 22, maxLife: 22, freezeDone: false, pulseCd: 0.9 });
        this.audio.playMirrorRing();
        this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: mx, y: my, radius: r, color: '#fde047', width: 8 });
        for (const e of this.enemyHash.queryCircle(mx, my, r, this.queryBuf)) {
          e.freezeTimer = Math.max(e.freezeTimer, 2.0);
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          this.dealCoopDamage(actor, e, 78, 'spectro', 28);
        }
      }
    } else {
      if (this.hecatePhantom && !actor.requiemUsed) {
        actor.requiemUsed = true;
        this.setCoopPose(actor, 'music_slash', 0.65);
        actor.weaponSwing = 1.0;
        const cx = this.hecatePhantom.x;
        const cy = this.hecatePhantom.y;
        this.emitCoopVfx({ actor: actor.slot, kind: 'requiem_cross', x: cx, y: cy });
        this.emitCoopVfx({ actor: actor.slot, kind: 'spider_lily', x: cx, y: cy, radius: 340, color: '#ff2a55' });
        for (const e of this.allLivingTargets()) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 620) {
            e.x += (cx - e.x) * 0.52;
            e.y += (cy - e.y) * 0.52;
            this.dealCoopDamage(actor, e, 480 + actor.aftersound * 26, 'havoc', 260);
          }
        }
        this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: cx, y: cy, text: '终章 · 安魂交叉斩!!', color: '#ff2a55' });
        return;
      }
      if (actor.skillCd > 0) return;
      actor.skillCd = 3.2;
      this.setCoopPose(actor, 'music_slash', 0.42);
      actor.weaponSwing = 1.0;
      if (actor.reincarnation) {
        actor.reincarnation = false;
        if (actor.notes.length < 6) actor.notes.push('vocal');
        actor.aftersound++;
        this.addLilyNode(hero.x, hero.y, 7.5);
        this.emitCoopVfx({ actor: actor.slot, kind: 'spider_lily', x: hero.x, y: hero.y, radius: 215, color: '#ff2a55' });
        this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 215, color: '#e11d48', width: 8 });
        for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 215, this.queryBuf)) {
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          this.dealCoopDamage(actor, e, 155 + actor.aftersound * 12, 'havoc', 45);
        }
      } else {
        actor.reincarnation = true;
      }
    }
  }

  private castCoopTactical(actor: CoopCombatantState, mx: number, my: number): void {
    const hero = actor.entity;
    if (actor.char === 'zani') {
      if (actor.guardCd > 0) return;
      actor.guardTimer = 2.4;
      actor.guardCd = 4.2;
      this.setCoopPose(actor, 'guard_parry', 0.6);
      actor.weaponSwing = 0.9;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y - 20, radius: 120, color: '#f97316', width: 8 });
      return;
    }
    if (actor.char === 'shorekeeper') {
      if (actor.skShieldCd > 0) return;
      actor.skShieldTimer = 4.5;
      actor.skShieldCd = 9.0;
      this.setCoopPose(actor, 'dodge_counter', 0.52);
      actor.weaponSwing = 1.0;
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y - 18, radius: 210, color: '#38bdf8', width: 10 });
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 210, this.queryBuf)) {
        this.dealCoopDamage(actor, e, 145, 'spectro', 55);
      }
      return;
    }
    if (actor.char === 'phoebe') {
      if (actor.shieldTimer > 0) {
        this.detonateCoopPhoebeShield(actor);
        return;
      }
      if (actor.shieldCd > 0) return;
      actor.shieldTimer = 4.0;
      actor.shieldCd = 10.0;
      this.setCoopPose(actor, 'shield', 0.65);
      actor.weaponSwing = 1.0;
      this.audio.playMirrorRing();
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y - 22, radius: 115, color: '#fde047', width: 8 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'feathers', x: hero.x, y: hero.y - 20, color: '#fde047' });
    } else {
      if (actor.waltzCd > 0) return;
      actor.waltzCd = 7.0;
      const ang = Math.atan2(my - hero.y, mx - hero.x);
      actor.aimAngle = ang;
      actor.weaponSwing = 1.0;
      actor.facingLeft = Math.cos(ang) < 0;
      this.setCoopPose(actor, 'pierce_dash', 0.5);
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.42);
      const sx = hero.x;
      const sy = hero.y;
      const tx = clamp(sx + Math.cos(ang) * 310, WORLD_W / 2 - this.arenaHalfW, WORLD_W / 2 + this.arenaHalfW);
      const ty = clamp(sy + Math.sin(ang) * 310, WORLD_H / 2 - this.arenaHalfH, WORLD_H / 2 + this.arenaHalfH);
      for (let step = 0; step < 3; step++) {
        const f = (step + 1) / 3;
        const bx = sx + (tx - sx) * f;
        const by = sy + (ty - sy) * f;
        hero.afterimages.push({ x: bx, y: by, life: 0.72, flipX: actor.facingLeft, view: 'side' });
        this.groundZones.push({ id: this.nextEntityId++, kind: 'music_bud', x: bx, y: by, radius: 108, life: 1.2, maxLife: 1.2, damage: 155, tickCd: 9, owner: 'friendly' });
      }
      this.emitCoopVfx({ actor: actor.slot, kind: 'slash_ribbon', x: (sx + tx) * 0.5, y: (sy + ty) * 0.5 - 16, angle: ang, arcSpan: 1.1, radius: 145, color: '#19000d', color2: '#ff2a55', width: 28 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: tx, y: ty, radius: 78, color: '#ff2a55', decalKind: 'lily_petals' });
      for (const e of this.allLivingTargets()) {
        if (distToSegSq(e.x, e.y, sx, sy, tx, ty) <= (46 + e.radius) ** 2) {
          this.dealCoopDamage(actor, e, 145 + actor.aftersound * 12, 'havoc', 38);
          if (actor.notes.length < 6) actor.notes.push(actor.notes.length % 2 === 0 ? 'string' : 'vocal');
        }
      }
      hero.x = tx;
      hero.y = ty;
      this.audio.playHecateSlash();
    }
  }

  private detonateCoopPhoebeShield(actor: CoopCombatantState): void {
    actor.shieldTimer = 0;
    this.setCoopPose(actor, 'heavy_cast', 0.4);
    this.audio.playMirrorRing();
    this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: actor.entity.x, y: actor.entity.y, radius: 92, color: '#fde047', decalKind: 'glass_crack' });
    this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: actor.entity.x, y: actor.entity.y - 20, radius: 185, color: '#fde047', width: 9 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnProjectile({
        owner: 'phoebe',
        coopActor: actor.slot,
        kind: 'starflare_heavy',
        element: 'spectro',
        x: actor.entity.x,
        y: actor.entity.y - 20,
        vx: Math.cos(a) * 460,
        vy: Math.sin(a) * 460,
        radius: 14,
        damage: 130,
        vibDamage: 32,
        critChance: this.getEchoStats().critRate,
        pierce: 1,
        bouncesLeft: 0,
        life: 1.8,
        maxLife: 1.8,
        rot: a,
        rotSpeed: 6,
        color: '#fde047',
        homing: true,
        frazzleAdd: 2,
      });
    }
  }

  private castCoopSwordRain(actor: CoopCombatantState, cx: number, cy: number): void {
    this.setCoopPose(actor, 'heavy_cast', 0.62);
    actor.weaponSwing = 1.0;
    this.emitCoopVfx({ actor: actor.slot, kind: 'sword_rain', x: cx, y: cy });
    this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: cx, y: cy, radius: 245, color: '#fde047', width: 11 });
    for (const e of this.enemyHash.queryCircle(cx, cy, 245, this.queryBuf)) {
      e.x += (cx - e.x) * 0.48;
      e.y += (cy - e.y) * 0.48;
      const bonus = e.frazzleStacks > 0 ? e.frazzleStacks * 65 : 0;
      e.frazzleStacks = 0;
      this.dealCoopDamage(actor, e, 245 + bonus, 'spectro', 82);
    }
  }

  private castCoopLiberation(actor: CoopCombatantState): void {
    const hero = actor.entity;
    if (actor.char === 'zani') {
      if (actor.libCd > 0) return;
      actor.libCd = 18;
      actor.berserkSec = 12;
      actor.blaze = 100;
      actor.dualCharge = clamp(actor.dualCharge + 32, 0, 100);
      this.setCoopPose(actor, 'ultimate', 1.15);
      this.pendingDpsMarker = 'lib';
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#f97316';
      this.emitCoopVfx({ actor: actor.slot, kind: 'domain_dim', x: hero.x, y: hero.y, color: '46, 16, 4', radius: 1.35 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'cutin_single', x: hero.x, y: hero.y, char: 'zani', skinId: actor.skinId, text: '终末加班 · 烈焰大剑狂暴', subtext: 'OVERTIME · BLAZING GREATSWORD' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: hero.x, y: hero.y, radius: 195, color: col, decalKind: 'boss_crater' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 560, color: col, width: 16 });
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 580) {
          this.dealCoopDamage(actor, e, 560, 'spectro', 165);
        }
      }
      return;
    }
    if (actor.char === 'shorekeeper') {
      if (actor.libCd > 0) return;
      actor.libCd = 20;
      actor.dualCharge = clamp(actor.dualCharge + 32, 0, 100);
      this.setCoopPose(actor, 'ultimate', 1.15);
      this.pendingDpsMarker = 'lib';
      const col = SKIN_DEFS[actor.skinId]?.haloColor ?? '#38bdf8';
      const nextStage: 1 | 2 | 3 = this.stellarDomain ? (Math.min(3, this.stellarDomain.stage + 1) as 1 | 2 | 3) : 1;
      this.stellarDomain = { x: hero.x, y: hero.y, radius: 440, stage: nextStage, life: 18, maxLife: 18, tickCd: 1.0 };
      if (this.coopP1) this.coopP1.reviveReady = true;
      if (this.coopP2) this.coopP2.reviveReady = true;
      if (this.coopP3) this.coopP3.reviveReady = true;
      this.emitCoopVfx({ actor: actor.slot, kind: 'domain_dim', x: hero.x, y: hero.y, color: '10, 26, 58', radius: 1.35 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'cutin_single', x: hero.x, y: hero.y, char: 'shorekeeper', skinId: actor.skinId, text: '终极星域 · 星海绽放', subtext: 'STELLAR DOMAIN · TEAM REVIVE ARMED' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 460, color: col, width: 14 });
      for (const a of this.getLivingCoopActors()) a.hp = Math.min(a.maxHp, Math.round(a.hp + a.maxHp * 0.25));
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 460, this.queryBuf)) {
        this.dealCoopDamage(actor, e, 320, 'spectro', 105);
      }
      return;
    }
    if (actor.char === 'phoebe') {
      if (actor.libCd > 0) return;
      actor.libCd = 16;
      actor.dualCharge = clamp(actor.dualCharge + 32, 0, 100);
      this.setCoopPose(actor, 'ultimate', 1.15);
      this.pendingDpsMarker = 'lib';
      this.emitCoopVfx({ actor: actor.slot, kind: 'domain_dim', x: hero.x, y: hero.y, color: '30, 27, 75', radius: 1.25 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'cutin_single', x: hero.x, y: hero.y, char: 'phoebe', skinId: actor.skinId, text: '启明之誓愿', subtext: 'ENLIGHTENMENT · RADIANT SHATTER' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'stained_barrage', x: hero.x, y: hero.y });
      this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: hero.x, y: hero.y, radius: 175, color: '#fde047', decalKind: 'glass_crack' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 680, color: '#fde047', width: 16 });
      const isConf = actor.stance === 'confession';
      for (const e of this.allLivingTargets()) {
        if (Math.hypot(e.x - hero.x, e.y - hero.y) <= 720) {
          if (isConf) this.applyFrazzle(e, 8);
          this.dealCoopDamage(actor, e, isConf ? 260 : 520 * (e.frazzleStacks > 0 ? 1.8 : 1), 'spectro', 120);
        }
      }
    } else {
      if (this.hecatePhantom) {
        const hx = this.hecatePhantom.x;
        const hy = this.hecatePhantom.y;
        this.hecatePhantom = null;
        this.emitCoopVfx({ actor: actor.slot, kind: 'spider_lily', x: hx, y: hy, radius: 460, color: '#ff2a55' });
        this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hx, y: hy, radius: 560, color: '#ff2a55', width: 14 });
        for (const e of this.allLivingTargets()) {
          if (Math.hypot(e.x - hx, e.y - hy) <= 580) {
            this.dealCoopDamage(actor, e, 460 + actor.aftersound * 30, 'havoc', 130);
          }
        }
        return;
      }
      if (!actor.tuned && actor.libCd > 0) return;
      actor.tuned = false;
      actor.libCd = 22;
      actor.requiemUsed = false;
      this.style.addAction('liberation', 80);
      actor.dualCharge = clamp(actor.dualCharge + 32, 0, 100);
      this.setCoopPose(actor, 'ultimate', 1.2);
      this.pendingDpsMarker = 'lib';
      this.hecatePhantom = {
        x: hero.x + 65,
        y: hero.y - 10,
        life: 20,
        maxLife: 20,
        notes: actor.notes.length > 0 ? [...actor.notes] : ['string', 'vocal', 'string', 'vocal', 'string', 'vocal'],
        noteIndex: 0,
        actCd: 0.6,
        slashAnim: 0,
        slashAngle: 0,
      };
      actor.notes = [];
      this.emitCoopVfx({ actor: actor.slot, kind: 'domain_dim', x: hero.x, y: hero.y, color: '42, 3, 18', radius: 1.4 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'cutin_single', x: hero.x, y: hero.y, char: 'phrolova', skinId: actor.skinId, text: '指挥状态 · 赫卡忒降临', subtext: 'MAESTRO · SCARLET OVERTURE' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'spider_lily', x: hero.x, y: hero.y, radius: 320, color: '#ff2a55' });
      this.emitCoopVfx({ actor: actor.slot, kind: 'decal', x: hero.x, y: hero.y, radius: 170, color: '#ff2a55', decalKind: 'burnt_staff' });
    }
  }

  private castCoopEcho(actor: CoopCombatantState, mx: number, my: number): void {
    if (actor.echoCd > 0) return;
    const def = ECHO_DEFS[actor.mainEchoId];
    actor.echoCd = actor.echoMaxCd;
    this.echoCasts++;
    const hero = actor.entity;
    const ang = Math.atan2(my - hero.y, mx - hero.x);
    this.emitCoopVfx({ actor: actor.slot, kind: 'echo_proj', x: hero.x, y: hero.y, echoId: actor.mainEchoId, color: def.accent });
    this.emitCoopVfx({ actor: actor.slot, kind: 'shockwave', x: hero.x, y: hero.y, radius: 240, color: def.accent, width: 10 });
    if (this.hecatePhantom) this.triggerHecateConcertoSlash();

    if (actor.mainEchoId === 'diurnus_knight') {
      for (let i = -1; i <= 1; i++) {
        const a = ang + i * 0.28;
        this.spawnProjectile({ owner: actor.char, coopActor: actor.slot, kind: 'echo_sword', element: 'spectro', x: hero.x, y: hero.y - 16, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, radius: 26, damage: 175, vibDamage: 65, critChance: this.getEchoStats().critRate, pierce: 5, bouncesLeft: 0, life: 0.9, maxLife: 0.9, rot: a, rotSpeed: 0, color: '#fbbf24', frazzleAdd: 2 });
      }
    } else if (actor.mainEchoId === 'lorelei') {
      this.groundZones.push({ id: this.nextEntityId++, kind: 'tidal_vortex', x: mx, y: my, radius: 245, life: 5.5, maxLife: 5.5, damage: 72, tickCd: 0.18, owner: 'friendly' });
      for (const e of this.enemyHash.queryCircle(mx, my, 245, this.queryBuf)) {
        e.slowTimer = Math.max(e.slowTimer, 4.5);
        this.dealCoopDamage(actor, e, 190, 'spectro', 95);
      }
    } else if (actor.mainEchoId === 'crownless') {
      for (let step = 0; step < 3; step++) {
        const px = hero.x + Math.cos(ang) * (85 + step * 82);
        const py = hero.y + Math.sin(ang) * (85 + step * 82);
        this.lasers.push({ x1: hero.x, y1: hero.y - 16, x2: px, y2: py - 16, color: step === 2 ? '#ff2a55' : '#a855f7', width: 16, life: 0.24 + step * 0.06, maxLife: 0.24 + step * 0.06, owner: 'friendly' });
        for (const e of this.enemyHash.queryCircle(px, py, 130, this.queryBuf)) {
          this.dealCoopDamage(actor, e, 155, 'havoc', 115);
        }
      }
    } else if (actor.mainEchoId === 'jue') {
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 440, this.queryBuf)) {
        if (!e.isBoss) e.freezeTimer = Math.max(e.freezeTimer, 2.5);
        this.dealCoopDamage(actor, e, 110, 'spectro', 55);
      }
      const targets = this.allLivingTargets().slice().sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
      for (let k = 0; k < 5; k++) {
        const tgt = targets[k % Math.max(1, targets.length)];
        this.groundZones.push({
          id: this.nextEntityId++,
          kind: 'jue_lightning_pillar',
          x: tgt ? tgt.x : mx + Math.cos(k * 1.25) * 100,
          y: tgt ? tgt.y : my + Math.sin(k * 1.25) * 100,
          radius: 92,
          life: 0.48 + k * 0.12,
          maxLife: 0.48 + k * 0.12,
          damage: 210,
          tickCd: 0,
          owner: 'friendly',
        });
      }
    } else {
      for (const e of this.enemyHash.queryCircle(hero.x, hero.y, 260, this.queryBuf)) {
        if (actor.mainEchoId === 'sentry_construct') e.freezeTimer = Math.max(e.freezeTimer, 2.5);
        this.dealCoopDamage(actor, e, 240, actor.char === 'phoebe' ? 'spectro' : 'havoc', 120);
      }
    }
  }

  private tryCoopAbsorbEcho(actor: CoopCombatantState): void {
    const hero = actor.entity;
    const flag: 'pickedByP1' | 'pickedByP2' | 'pickedByP3' =
      actor.slot === 'p1' ? 'pickedByP1' : actor.slot === 'p2' ? 'pickedByP2' : 'pickedByP3';
    let bestIdx = -1;
    let bestD = 135;
    for (let i = 0; i < this.echoDrops.length; i++) {
      if (this.echoDrops[i][flag]) continue;
      const d = Math.hypot(this.echoDrops[i].x - hero.x, this.echoDrops[i].y - hero.y);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx < 0) return;
    const drop = this.echoDrops[bestIdx];
    drop[flag] = true;
    const allAbsorbed =
      Boolean(drop.pickedByP1) &&
      (!this.coopP2 || Boolean(drop.pickedByP2)) &&
      (!this.coopP3 || Boolean(drop.pickedByP3));
    if (allAbsorbed) {
      this.echoDrops.splice(bestIdx, 1);
    }
    if (actor.slot === 'p1') this.echoInventory.unshift({ ...drop.echo });
    actor.mainEchoId = drop.echo.id;
    actor.echoMaxCd = ECHO_DEFS[drop.echo.id].cooldown;
    this.echoesAbsorbed++;
    if (drop.echo.shiny) this.shinyAbsorbed++;
    this.audio.playEchoAbsorb(drop.echo.shiny);
    this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: hero.x, y: hero.y, text: `独立吸收 ${ECHO_DEFS[drop.echo.id].name}!`, color: '#fde047' });
  }

  private tryCoopReverseCounter(actor: CoopCombatantState, silentIfNone: boolean): void {
    const hero = actor.entity;
    if (!silentIfNone) this.parryAttempts++;
    const extraWin = actor.weaponId === 'augment' ? 0.05 : 0;
    let countered = 0;

    for (const e of this.allLivingTargets()) {
      if (e.parryWindowTimer > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) <= 215 + e.radius) {
        if (e.parryWindowTimer <= PARRY_WINDOW_SEC + extraWin) {
          e.parryWindowTimer = 0;
          e.aiState = 'idle';
          e.attackCd = (e.echoId === 'crownless' || e.echoId === 'nightmare_hecate') && e.comboStep > 0 ? 0.56 : 1.6;
          if (e.echoId === 'hoartoise') e.tortoiseFlipped = true;
          this.damageVibration(e, e.maxVibration * (e.echoId === 'crownless' ? 0.28 : 0.36));
          this.dealCoopDamage(actor, e, 170, actor.char === 'phoebe' ? 'spectro' : 'havoc', 0);
          countered++;
        }
      }
    }

    for (const pr of this.projectiles) {
      if (pr.owner === 'enemy' && pr.parryable && Math.hypot(pr.x - hero.x, pr.y - hero.y) <= 140) {
        pr.owner = actor.char;
        pr.coopActor = actor.slot;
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
      actor.parries += countered;
      this.combo += countered;
      actor.dualCharge = clamp(actor.dualCharge + 22, 0, 100);
      if (actor.char === 'phrolova') {
        this.setCoopPose(actor, 'parry', 0.48);
        if (actor.notes.length < 6) actor.notes.push('string');
      } else {
        actor.prayer = Math.min(100, actor.prayer + 20);
      }
      if (this.modeCtrl.hecateDrillActive) this.modeCtrl.drillParryStreak += countered;
      this.emitCoopVfx({ actor: actor.slot, kind: 'parry_impact', x: hero.x, y: hero.y - 24 });
      this.emitCoopVfx({ actor: actor.slot, kind: 'judgment', x: hero.x, y: hero.y, text: `逆势回击 ×${countered}! 铛——!`, color: '#fde047' });
    } else if (!silentIfNone && actor.slot === 'p1') {
      this.pushJudgment('空振~ 等黄白双圈重合!', '#fda4af');
    }
  }

  private triggerCoopDualUltimate(actor: CoopCombatantState): void {
    const actors = this.getAllCoopActors();
    if (actors.length < 2) return;

    if (this.coopOverloadWindowSec > 0 && this.coopOverloadInitiator !== null) {
      if (this.coopOverloadPressed.has(actor.slot)) return;
      this.coopOverloadPressed.add(actor.slot);
      if (this.coopOverloadPressed.size >= actors.length) {
        const count = this.coopOverloadPressed.size;
        this.coopOverloadWindowSec = 0;
        this.coopOverloadInitiator = null;
        this.coopOverloadPressed.clear();
        this.executeCoopDualUltimate(count);
      } else {
        this.audio.playTutorialChime();
        this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
        this.emitHud();
      }
      return;
    }

    if (actors.some((a) => a.dualCharge < 100)) {
      const chargeStr = actors.map((a) => `${a.slot.toUpperCase()}:${Math.round(a.dualCharge)}%`).join(' / ');
      this.emitCoopVfx({
        actor: actor.slot,
        kind: 'judgment',
        x: actor.entity.x,
        y: actor.entity.y,
        text: `合体充能 ${chargeStr}`,
        color: '#fda4af',
      });
      return;
    }

    for (const a of actors) a.dualCharge = 0;
    this.dualUltCharge = 0;
    this.coopOverloadWindowSec = actors.length >= 3 ? 2.5 : 2.0;
    this.coopOverloadInitiator = actor.slot;
    this.coopOverloadPressed.clear();
    this.coopOverloadPressed.add(actor.slot);
    this.audio.playTutorialChime();
    this.coopNet.send({ t: 'SNAP', data: this.buildCoopWorldSnapshot() });
    this.emitHud();
  }

  private executeCoopDualUltimate(pressedCount: number): void {
    const actors = this.getAllCoopActors();
    if (actors.length < 2) return;
    const isTriple = pressedCount >= 3;
    const isCoopOverload = pressedCount >= 2;

    if (isCoopOverload) {
      this.coopOverloadCount++;
      this.metaSave = {
        ...this.metaSave,
        cumulativeStats: { ...this.metaSave.cumulativeStats, coopOverloads: (this.metaSave.cumulativeStats.coopOverloads ?? 0) + 1 },
      };
      this.syncLiveAchievements();
    }
    this.input.rumble('overload', this.settings.gamepadVibration !== false);
    const mult = isTriple ? 2.5 : isCoopOverload ? 2.0 : 1.0;
    for (const a of actors) this.setCoopPose(a, 'ultimate', 1.45);
    const cx = actors.reduce((s, a) => s + a.entity.x, 0) / actors.length;
    const cy = actors.reduce((s, a) => s + a.entity.y, 0) / actors.length;

    this.emitCoopVfx({ actor: 'sys', kind: 'domain_dim', x: cx, y: cy, color: '26, 6, 36', radius: 1.6 });
    this.emitCoopVfx({
      actor: 'sys',
      kind: 'cutin_dual',
      x: cx,
      y: cy,
      skinId: actors[0].skinId,
      skinId2: actors[1].skinId,
      overload: isCoopOverload,
    });
    this.emitCoopVfx({ actor: 'sys', kind: 'stained_barrage', x: cx, y: cy });
    this.emitCoopVfx({ actor: 'sys', kind: 'spider_lily', x: cx, y: cy, radius: 480, color: '#ff2a55' });
    this.emitCoopVfx({ actor: 'sys', kind: 'shockwave', x: cx, y: cy, radius: 780 * mult, color: '#fde047', width: 16 });
    this.vfx.curtainOpen = 1;
    for (const e of this.allLivingTargets()) {
      this.applyFrazzle(e, isTriple ? 10 : isCoopOverload ? 8 : 6);
      for (const a of actors) {
        this.dealCoopDamage(a, e, 540 * mult, a.char === 'phrolova' ? 'havoc' : 'spectro', 110 * mult);
      }
    }
    const msg = isTriple
      ? '⚡👑 三重合奏 · 终极超载 (×250% 圣光终末核爆)!!'
      : isCoopOverload
        ? '⚡ 双人同按超载!! 圣光与终末 ×200% 交响核爆!!'
        : '✦ 圣光与终末 · 协奏交响核爆!!';
    this.pushJudgment(msg, '#fde047');
    this.coopNet.send({ t: 'VFX', data: { actor: 'sys', kind: 'judgment', x: cx, y: cy, text: msg, color: '#fde047' } });
  }

  private packHeroSnap(a: CoopCombatantState): CoopWorldSnapshot['p1'] {
    return {
      x: Math.round(a.entity.x * 10) / 10,
      y: Math.round(a.entity.y * 10) / 10,
      vx: Math.round(a.entity.vx),
      vy: Math.round(a.entity.vy),
      hp: Math.max(0, Math.round(a.hp)),
      maxHp: a.maxHp,
      char: a.char,
      skinId: a.skinId,
      weaponId: a.weaponId,
      pose: a.pose,
      facingLeft: a.facingLeft,
      weaponSwing: Math.round(a.weaponSwing * 100) / 100,
      aimAngle: Math.round(a.aimAngle * 100) / 100,
      stance: a.stance,
      prayer: Math.round(a.prayer),
      fervor: Math.round(a.fervor),
      mirrorCombo: a.mirrorCombo,
      notes: [...a.notes],
      aftersound: a.aftersound,
      reincarnation: a.reincarnation,
      tuned: a.tuned,
      requiemReady: this.hecatePhantom !== null && !a.requiemUsed,
      gliding: a.gliding,
      stamina: Math.round(a.stamina),
      shieldActive: a.shieldTimer > 0 || a.guardTimer > 0 || a.skShieldTimer > 0,
      invuln: Math.round(a.entity.invulnTimer * 100) / 100,
      skillCd: Math.round(a.skillCd * 10) / 10,
      libCd: Math.round(a.libCd * 10) / 10,
      tacticalCd: Math.round((a.char === 'phoebe' ? a.shieldCd : a.char === 'zani' ? a.guardCd : a.char === 'shorekeeper' ? a.skShieldCd : a.waltzCd) * 10) / 10,
      echoCd: Math.round(a.echoCd * 10) / 10,
      echoMaxCd: a.echoMaxCd,
      mainEchoId: a.mainEchoId,
      dodgeCd: Math.round(a.entity.dodgeCooldown * 100) / 100,
      grappleCd: Math.round(a.grappleCd * 10) / 10,
      dualCharge: Math.round(a.dualCharge),
      downedSec: Math.round(a.downedTimer * 10) / 10,
      rescueProg: Math.round(a.rescueProgress * 100) / 100,
      parries: a.parries,
      dodges: a.perfectDodges,
      rescues: a.rescues,
      dmg: Math.round(a.damageDealt),
      dps3s: Math.round(a.dps3s),
      peakDps: Math.round(a.peakDps),
      airH: Math.round(a.entity.airHeight),
      hitStun: Math.round(a.entity.hitStunTimer * 100) / 100,
      zaniBlaze: Math.round(a.blaze),
      zaniBerserk: Math.round(a.berserkSec * 10) / 10,
      skReviveReady: a.reviveReady,
      activeSonata5: a.activeSonata5 ?? null,
      titleId: a.titleId ?? null,
      resonanceChain: a.resonanceChain,
    };
  }

  private buildCoopWorldSnapshot(): CoopWorldSnapshot {
    const actors = this.getAllCoopActors();
    const prioritizedEnemies = [...this.allLivingTargets()]
      .sort((a, b) => {
        const tierA = a.isBoss ? 100000 : a.isRed120 ? 50000 : a.isShiny ? 30000 : a.isElite ? 15000 : 0;
        const tierB = b.isBoss ? 100000 : b.isRed120 ? 50000 : b.isShiny ? 30000 : b.isElite ? 15000 : 0;
        if (tierA !== tierB) return tierB - tierA;
        let dA = Infinity;
        let dB = Infinity;
        for (const p of actors) {
          dA = Math.min(dA, Math.hypot(a.x - p.entity.x, a.y - p.entity.y));
          dB = Math.min(dB, Math.hypot(b.x - p.entity.x, b.y - p.entity.y));
        }
        return dA - dB;
      })
      .slice(0, 28);

    const prioritizedProjs = [...this.projectiles]
      .sort((a, b) => (b.parryable ? 1 : 0) - (a.parryable ? 1 : 0))
      .slice(-24);

    return {
      seq: this.coopSync.getNextSnapSeq(),
      timeSec: Math.round(this.timeSec * 100) / 100,
      biomeStage: this.biomeStage,
      intermissionActive: this.intermissionActive,
      intermissionSec: Math.round(this.intermissionSec * 10) / 10,
      towerFloor: this.modeCtrl.towerFloor,
      towerTotalStars: this.modeCtrl.towerTotalStars,
      towerAffixName: this.modeCtrl.towerAffix.name,
      towerChoosingDoor: this.modeCtrl.towerChoosingDoor,
      hologramBossIndex: this.modeCtrl.bossRushStage,
      hologramInterludeSec: Math.round(this.modeCtrl.bossRushInterlude * 10) / 10,
      finaleStage: this.mode === 'finale_rush' ? this.modeCtrl.finaleStage : undefined,
      finaleSupplyActive: this.mode === 'finale_rush' ? this.modeCtrl.finaleSupplyActive : undefined,
      finaleSupplySec: this.mode === 'finale_rush' ? Math.round(this.modeCtrl.finaleSupplyTimer * 10) / 10 : undefined,
      finaleP1Picked: this.mode === 'finale_rush' ? this.modeCtrl.finaleP1Picked : undefined,
      finaleP2Picked: this.mode === 'finale_rush' ? this.modeCtrl.finaleP2Picked : undefined,
      finaleP3Picked: this.mode === 'finale_rush' && this.coopP3 ? this.modeCtrl.finaleP3Picked : undefined,
      selectedMapId: this.selectedMapId,
      arenaRingActive: this.arenaRingActive,
      arenaRingRadius: Math.round(this.arenaRingRadius),
      arenaHalfW: this.arenaHalfW,
      arenaHalfH: this.arenaHalfH,
      kills: this.kills,
      level: this.level,
      xp: Math.round(this.xp),
      xpNext: this.xpNext,
      tickets: this.runTickets,
      concerto: Math.round(this.concerto),
      dualUltCharge: Math.round(this.dualUltCharge),
      parryCount: this.parryCount,
      staggerCount: this.staggerCount,
      perfectDodges: this.perfectDodges,
      p1: this.packHeroSnap(this.coopP1!),
      p2: this.coopP2 ? this.packHeroSnap(this.coopP2) : undefined,
      p3: this.coopP3 ? this.packHeroSnap(this.coopP3) : undefined,
      enemies: prioritizedEnemies.map((e) => ({
        id: e.id,
        echoId: e.echoId,
        x: Math.round(e.x),
        y: Math.round(e.y),
        vx: Math.round(e.vx),
        vy: Math.round(e.vy),
        r: e.radius,
        hp: Math.max(0, Math.round(e.hp)),
        maxHp: e.maxHp,
        vib: Math.round(e.vibration),
        maxVib: e.maxVibration,
        stagger: Math.round(e.staggerTimer * 10) / 10,
        isBoss: e.isBoss,
        isElite: e.isElite,
        isShiny: e.isShiny,
        isRed120: e.isRed120,
        shinyLife: Math.round(e.shinyLifeSec),
        prismEl: e.prismElement,
        mimic: e.mimicDisguised,
        flipped: e.tortoiseFlipped,
        frazzle: e.frazzleStacks,
        freeze: Math.round(e.freezeTimer * 10) / 10,
        parryT: Math.round(e.parryWindowTimer * 100) / 100,
        parryMax: e.parryWindowMax,
        laser: e.laserActive,
        laserAng: Math.round(e.laserAngle * 100) / 100,
        phase: e.phase,
        aiState: e.aiState,
        loreleiNight: e.loreleiNightMode,
        loreleiShield: e.loreleiShieldHp ? Math.round(e.loreleiShieldHp) : undefined,
        arenaZone: e.arenaZone,
      })),
      projs: prioritizedProjs.map((p) => ({
        id: p.id,
        actor: p.coopActor ?? (p.owner === 'enemy' ? 'enemy' : 'p1'),
        kind: p.kind,
        x: Math.round(p.x),
        y: Math.round(p.y),
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        r: p.radius,
        rot: Math.round(p.rot * 100) / 100,
        color: p.color,
        parryable: p.parryable,
      })),
      rings: this.mirrorRings.map((r) => ({ id: r.id, x: Math.round(r.x), y: Math.round(r.y), r: r.radius })),
      lilies: this.lilyNodes.map((l) => ({ x: Math.round(l.x), y: Math.round(l.y) })),
      zones: this.groundZones.slice(-14).map((z) => ({
        id: z.id,
        kind: z.kind,
        x: Math.round(z.x),
        y: Math.round(z.y),
        r: z.radius,
        life: Math.round(z.life * 10) / 10,
        maxLife: z.maxLife,
        owner: z.owner,
      })),
      drops: this.echoDrops.slice(-12).map((d) => ({
        id: d.id,
        echoId: d.echo.id,
        cost: d.echo.cost,
        rarity: d.echo.rarity,
        shiny: d.echo.shiny,
        x: Math.round(d.x),
        y: Math.round(d.y),
        p1: d.pickedByP1 ? 1 : undefined,
        p2: d.pickedByP2 ? 1 : undefined,
        p3: d.pickedByP3 ? 1 : undefined,
      })),
      pickups: this.pickups.slice(-18).map((pk) => ({
        id: pk.id,
        kind: pk.kind,
        x: Math.round(pk.x),
        y: Math.round(pk.y),
        p1: pk.pickedByP1 ? 1 : undefined,
        p2: pk.pickedByP2 ? 1 : undefined,
        p3: pk.pickedByP3 ? 1 : undefined,
      })),
      hecate: this.hecatePhantom
        ? {
            x: Math.round(this.hecatePhantom.x),
            y: Math.round(this.hecatePhantom.y),
            life: Math.round(this.hecatePhantom.life * 10) / 10,
            slashAnim: Math.round(this.hecatePhantom.slashAnim * 100) / 100,
            slashAng: Math.round(this.hecatePhantom.slashAngle * 100) / 100,
          }
        : null,
      stellarDomain: this.stellarDomain
        ? {
            x: Math.round(this.stellarDomain.x),
            y: Math.round(this.stellarDomain.y),
            r: this.stellarDomain.radius,
            stage: this.stellarDomain.stage,
            life: Math.round(this.stellarDomain.life * 10) / 10,
          }
        : null,
      lasers: this.lasers.slice(-10).map((l) => ({
        x1: Math.round(l.x1),
        y1: Math.round(l.y1),
        x2: Math.round(l.x2),
        y2: Math.round(l.y2),
        color: l.color,
        w: l.width,
        life: Math.round(l.life * 100) / 100,
        maxLife: l.maxLife,
        owner: l.owner,
      })),
      intermissionP1Ready: this.intermissionActive ? this.coopIntermissionP1Ready : undefined,
      intermissionP2Ready: this.intermissionActive ? this.coopIntermissionP2Ready : undefined,
      intermissionP3Ready: this.intermissionActive && this.coopP3 ? this.coopIntermissionP3Ready : undefined,
      towerVote:
        this.mode === 'tower' && this.modeCtrl.towerChoosingDoor
          ? { p1: this.coopTowerVoteP1, p2: this.coopTowerVoteP2, p3: this.coopP3 ? this.coopTowerVoteP3 : undefined, sec: Math.round(this.coopTowerVoteSec * 10) / 10 }
          : null,
      trainingFlags: this.mode === 'training' ? { ...this.modeCtrl.trainingFlags } : undefined,
      dummyDps:
        this.mode === 'training' && this.coopP1
          ? {
              p1: Math.round(this.coopP1.dps3s),
              p1Tot: Math.round(this.coopP1.damageDealt),
              p2: Math.round(this.coopP2?.dps3s ?? 0),
              p2Tot: Math.round(this.coopP2?.damageDealt ?? 0),
              p3: this.coopP3 ? Math.round(this.coopP3.dps3s) : undefined,
              p3Tot: this.coopP3 ? Math.round(this.coopP3.damageDealt) : undefined,
            }
          : undefined,
      overloadPrompt:
        this.coopOverloadWindowSec > 0 && this.coopOverloadInitiator
          ? {
              initiator: this.coopOverloadInitiator,
              sec: Math.round(this.coopOverloadWindowSec * 10) / 10,
              pressedCount: this.coopOverloadPressed.size,
              neededCount: actors.length,
            }
          : null,
      levelUpSync: this.coopLevelUpActive
        ? {
            active: true,
            level: this.level,
            p1Done: this.coopLevelUpP1Done,
            p2Done: this.coopLevelUpP2Done,
            p3Done: this.coopP3 ? this.coopLevelUpP3Done : undefined,
            sec: Math.round(this.coopLevelUpSec * 10) / 10,
          }
        : null,
      brokenObstacleIds: this.obstacles.filter((o) => o.broken).map((o) => o.id),
      pvpve: this.mode === 'pvpve_race' ? this.buildPvpveSnap() : null,
      customStage:
        this.mode === 'custom_stage' && this.workshopConfig
          ? { title: this.workshopConfig.title, wave: this.workshopWave, totalWaves: this.workshopConfig.waves, bossPhase: this.workshopBossPhase, code: this.workshopCode }
          : null,
    };
  }

  private applyClientWorldSnapshot(snap: CoopWorldSnapshot): void {
    if (!this.coopP1) return;
    const states: Partial<Record<'p1' | 'p2' | 'p3', CoopCombatantState>> = {
      p1: this.coopP1,
      p2: this.coopP2 ?? undefined,
      p3: this.coopP3 ?? undefined,
    };
    this.coopSync.receiveWorldSnapshot(snap, states, this.coopLocalSlot, this.actionSprites);
    this.timeSec = snap.timeSec;
    this.biomeStage = snap.biomeStage;
    this.intermissionActive = snap.intermissionActive;
    this.intermissionSec = snap.intermissionSec;
    this.modeCtrl.towerFloor = snap.towerFloor;
    this.modeCtrl.towerTotalStars = snap.towerTotalStars;
    this.modeCtrl.towerChoosingDoor = snap.towerChoosingDoor;
    this.modeCtrl.bossRushStage = snap.hologramBossIndex;
    this.modeCtrl.bossRushInterlude = snap.hologramInterludeSec;
    if (snap.finaleStage !== undefined) this.modeCtrl.finaleStage = snap.finaleStage;
    if (snap.finaleSupplyActive !== undefined) this.modeCtrl.finaleSupplyActive = snap.finaleSupplyActive;
    if (snap.finaleSupplySec !== undefined) this.modeCtrl.finaleSupplyTimer = snap.finaleSupplySec;
    if (snap.finaleP1Picked !== undefined) this.modeCtrl.finaleP1Picked = snap.finaleP1Picked;
    if (snap.finaleP2Picked !== undefined) this.modeCtrl.finaleP2Picked = snap.finaleP2Picked;
    if (snap.finaleP3Picked !== undefined) this.modeCtrl.finaleP3Picked = snap.finaleP3Picked;
    if (snap.selectedMapId && snap.selectedMapId !== this.selectedMapId) {
      this.selectedMapId = snap.selectedMapId;
      this.rebuildArena();
    }
    this.arenaRingActive = snap.arenaRingActive;
    this.arenaRingRadius = snap.arenaRingRadius;
    this.arenaHalfW = snap.arenaHalfW;
    this.arenaHalfH = snap.arenaHalfH;
    this.kills = snap.kills;
    this.level = snap.level;
    this.xp = snap.xp;
    this.xpNext = snap.xpNext;
    this.runTickets = snap.tickets;
    this.concerto = snap.concerto;
    this.dualUltCharge = snap.dualUltCharge;
    this.parryCount = snap.parryCount;
    this.staggerCount = snap.staggerCount;
    this.perfectDodges = snap.perfectDodges;
    if (snap.pvpve !== undefined) this.pvpveClientSnap = snap.pvpve;
    if (snap.customStage !== undefined) this.coopClientCustomStage = snap.customStage;

    if (snap.brokenObstacleIds) {
      const brokenSet = new Set(snap.brokenObstacleIds);
      for (const ob of this.obstacles) {
        ob.broken = brokenSet.has(ob.id);
      }
    }

    if (snap.intermissionActive) {
      this.coopClientIntermissionReady = {
        p1: Boolean(snap.intermissionP1Ready),
        p2: Boolean(snap.intermissionP2Ready),
        p3: snap.intermissionP3Ready,
      };
    } else {
      this.coopClientIntermissionReady = { p1: false, p2: false };
    }
    this.coopClientTowerVote = snap.towerVote ?? null;
    if (snap.trainingFlags) {
      this.modeCtrl.trainingFlags = {
        ...this.modeCtrl.trainingFlags,
        ...snap.trainingFlags,
        maxResonanceS6: Boolean(snap.trainingFlags.maxResonanceS6),
      };
    }
    this.coopClientDummyDps = snap.dummyDps ?? null;
    this.coopClientOverloadPrompt = snap.overloadPrompt ?? null;

    if (snap.levelUpSync?.active) {
      if (this.coopClientLevelUp) {
        const myDone = this.coopLocalSlot === 'p3' ? Boolean(snap.levelUpSync.p3Done) : snap.levelUpSync.p2Done;
        this.coopClientLevelUp = {
          ...this.coopClientLevelUp,
          matePicked: snap.levelUpSync.p1Done,
          myPicked: this.coopClientLevelUp.myPicked || myDone,
          timerSec: snap.levelUpSync.sec,
        };
      }
    } else if (this.coopClientLevelUp) {
      this.coopClientLevelUp = null;
      this.loop?.resetClock();
    }
  }

  private stepCoopClient(dt: number, localInput: InputSnapshot): void {
    const me = this.getLocalCoopActor();
    if (!this.coopP1 || !me) return;

    this.lastGamepadName = localInput.gamepadName;
    if (this.beatAnalyzer.isActive()) this.beatAnalyzer.update(dt);

    const localEmote = localInput.emotePressed ?? (!this.coopClientLevelUp ? localInput.coopDigitEmote : null);
    if (localEmote !== null) {
      this.coopNet.send({ t: 'EMOTE_EVENT', slot: this.coopLocalSlot, char: me.char, emote: localEmote });
      this.displayCoopEmote(this.coopLocalSlot, me.char, localEmote);
    }

    if (this.coopClientLevelUp) {
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) { this.hudEmitTimer = 0; this.emitHud(); }
      return;
    }

    this.timeSec += dt;
    if (this.lastJudgment && (this.lastJudgment.ttl -= dt) <= 0) this.lastJudgment = null;
    if (this.bossBanner && (this.bossBanner.ttl -= dt) <= 0) this.bossBanner = null;
    if (this.biomeBanner && (this.biomeBanner.ttl -= dt) <= 0) this.biomeBanner = null;

    if (Math.hypot(localInput.moveX, localInput.moveY) > 0.15) {
      const ml = Math.hypot(localInput.moveX, localInput.moveY);
      this.lastMoveDirX = localInput.moveX / ml;
      this.lastMoveDirY = localInput.moveY / ml;
    }

    if (this.touchMode) {
      let best: EchoEnemyEntity | null = null;
      let bestScore = -1e9;
      for (const e of this.coopSync.clientEnemies.values()) {
        if (e.hp <= 0 || e.mimicDisguised) continue;
        const d = Math.hypot(e.x - me.entity.x, e.y - me.entity.y);
        if (d > 760) continue;
        const tier = e.isBoss && e.staggerTimer > 0 ? 4000 : e.isBoss ? 3000 : e.isRed120 || e.isElite ? 2000 : 1000;
        if (tier - d > bestScore) { bestScore = tier - d; best = e; }
      }
      this.lockedTarget = best;
    } else {
      this.lockedTarget = null;
    }

    let aimX = localInput.mouseScreenX + this.camX;
    let aimY = localInput.mouseScreenY + this.camY;
    if (localInput.gamepadAimActive) {
      aimX = me.entity.x + Math.cos(localInput.gamepadAimAngle) * 280;
      aimY = me.entity.y + Math.sin(localInput.gamepadAimAngle) * 280;
    } else if (this.touchMode) {
      if (this.lockedTarget) {
        aimX = this.lockedTarget.x;
        aimY = this.lockedTarget.y;
      } else {
        aimX = me.entity.x + this.lastMoveDirX * 260;
        aimY = me.entity.y + this.lastMoveDirY * 260;
      }
    }
    const aimAngle = Math.atan2(aimY - me.entity.y, aimX - me.entity.x);
    this.input.setVirtualAimAngle(aimAngle);

    this.coopSync.tickClientSendInput(
      dt,
      this.coopNet,
      localInput.moveX,
      localInput.moveY,
      aimAngle,
      aimX,
      aimY,
      localInput.frame.buttonsBitmask,
      null
    );

    const states: Partial<Record<'p1' | 'p2' | 'p3', CoopCombatantState>> = {
      p1: this.coopP1,
      p2: this.coopP2 ?? undefined,
      p3: this.coopP3 ?? undefined,
    };
    const pvpveOffsetX = this.mode === 'pvpve_race' ? 640 : 0;
    this.coopSync.stepClientInterpolation(
      dt,
      states,
      this.coopLocalSlot,
      localInput.moveX,
      localInput.moveY,
      aimAngle,
      this.audio.getBeatPhase(),
      pvpveOffsetX
    );

    this.camX += (clamp(me.entity.x - this.viewW / 2, 0, Math.max(0, WORLD_W - this.viewW)) - this.camX) * Math.min(1, dt * 7.2);
    this.camY += (clamp(me.entity.y - this.viewH / 2, 0, Math.max(0, WORLD_H - this.viewH)) - this.camY) * Math.min(1, dt * 7.2);

    const hasBoss = Array.from(this.coopSync.clientEnemies.values()).some((e) => e.isBoss);
    this.audio.setIntensity(this.coopSync.clientHecate ? 'overdrive' : hasBoss || this.biomeStage === 3 ? 'boss' : 'calm');
    this.vfx.update(dt, this.coopSync.clientHecate !== null);
    this.camera.update(dt, this.settings.screenShake);
    this.updateEffects(dt);
    this.banter.update(dt, me.hp / Math.max(1, me.maxHp));
    this.particles.update(dt, WORLD_W, WORLD_H, this.timeSec);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private finishCoopClientRun(pkt: Extract<CoopPacket, { t: 'MATCH_END' }>): void {
    this.kills = pkt.kills;
    this.timeSec = pkt.timeSec;
    this.parryCount = pkt.parryCount;
    this.staggerCount = pkt.staggerCount;
    this.perfectDodges = pkt.perfectDodges;
    this.dpsSamples = pkt.dpsSamples;
    this.peakDps = pkt.peakDps;
    this.phoebeDamage = pkt.damageBreakdown.phoebe;
    this.phrolovaDamage = pkt.damageBreakdown.phrolova;
    this.zaniDamage = pkt.damageBreakdown.zani ?? 0;
    this.shorekeeperDamage = pkt.damageBreakdown.shorekeeper ?? 0;
    this.hecateDamage = pkt.damageBreakdown.hecate;
    this.echoDamage = pkt.damageBreakdown.echo;
    this.reactionDamage = pkt.damageBreakdown.reaction;
    if (this.coopP1) {
      this.coopP1.damageDealt = pkt.coopSummary.p1.damage;
      this.coopP1.parries = pkt.coopSummary.p1.parries;
      this.coopP1.perfectDodges = pkt.coopSummary.p1.perfectDodges;
      this.coopP1.rescues = pkt.coopSummary.p1.rescues;
      this.coopP1.peakDps = pkt.coopSummary.p1.peakDps;
      this.coopP1.disruptionsSent = pkt.coopSummary.p1.disruptionsSent ?? 0;
    }
    if (this.coopP2) {
      this.coopP2.damageDealt = pkt.coopSummary.p2.damage;
      this.coopP2.parries = pkt.coopSummary.p2.parries;
      this.coopP2.perfectDodges = pkt.coopSummary.p2.perfectDodges;
      this.coopP2.rescues = pkt.coopSummary.p2.rescues;
      this.coopP2.peakDps = pkt.coopSummary.p2.peakDps;
      this.coopP2.disruptionsSent = pkt.coopSummary.p2.disruptionsSent ?? 0;
    }
    if (this.coopP3 && pkt.coopSummary.p3) {
      this.coopP3.damageDealt = pkt.coopSummary.p3.damage;
      this.coopP3.parries = pkt.coopSummary.p3.parries;
      this.coopP3.perfectDodges = pkt.coopSummary.p3.perfectDodges;
      this.coopP3.rescues = pkt.coopSummary.p3.rescues;
      this.coopP3.peakDps = pkt.coopSummary.p3.peakDps;
    }
    if (pkt.coopSummary.pvpve) {
      this.pvpveWinner = { slot: pkt.coopSummary.pvpve.winnerSlot, reason: pkt.coopSummary.pvpve.reason };
      this.pvpveP1Wave = pkt.coopSummary.pvpve.p1Waves;
      this.pvpveP2Wave = pkt.coopSummary.pvpve.p2Waves;
      this.pvpveP1Score = pkt.coopSummary.pvpve.p1Score;
      this.pvpveP2Score = pkt.coopSummary.pvpve.p2Score;
    }
    this.coopOverloadCount = pkt.coopSummary.overloadCount;
    const localVictory =
      this.mode === 'pvpve_race' && pkt.coopSummary.pvpve
        ? pkt.coopSummary.pvpve.winnerSlot === this.coopLocalSlot
        : pkt.victory;
    this.finishRun(localVictory);
  }
}
