import type { SeededRNG } from '../engine/SeededRNG';
import {
  DIFFICULTY_DEFS,
  RED_MOB_SPAWN_TIMES,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BiomeStage,
  type DifficultyId,
  type EchoId,
  type ElementType,
} from './types';
import type { ArenaObstacle, DataPortal, EchoEnemyEntity, FissureVent, GrappleAnchor, JumpPad, LowGravZone, PicnicPad, Spotlight } from './Entities';
import type { SelectableMapId } from './MapRegistry';
import { BOSS_ECHO_META } from './UpgradePool';

export interface ArenaLayout {
  obstacles: ArenaObstacle[];
  picnicPads: PicnicPad[];
  fissures: FissureVent[];
  spotlights: Spotlight[];
  grappleAnchors: GrappleAnchor[];
  jumpPads: JumpPad[];
  dataPortals: DataPortal[];
  lowGravZones: LowGravZone[];
}

export interface DirectorEvents {
  enemies: EchoEnemyEntity[];
  boss?: EchoEnemyEntity;
  shinySpawned?: EchoEnemyEntity;
  red120Spawned?: EchoEnemyEntity;
}

/**
 * v3.0 Wuthering Waves Echo Director:
 * - Spawns all 6 1C/3C Echoes in tactical packs (gulpuff, chest_mimic, prism,
 *   hoartoise, cuddle_wuddle, diurnus_knight).
 * - Spawns 3 signature 4C/Weekly Bosses at 2:00 / 4:00 / 6:00.
 * - Spawns rare ~5% Shiny (异相) Echoes (fleeing rainbow aura, 30s lifespan).
 * - Spawns Lv.120 Red-Name high-threat elites at 1:30 & 3:30!
 */
export class DirectorSystem {
  private nextId = 1;
  private waveTimer = 0.8;
  private eliteTimer = 26;
  private shinyTimer = 38;
  private spawnedBosses = new Set<EchoId>();
  private spawnedRedTimes = new Set<number>();
  private mimicTimer = 18;
  private endlessBossTimer = 85;
  private waveIdx = 0;

  reset(): void {
    this.nextId = 1;
    this.waveTimer = 0.8;
    this.eliteTimer = 24;
    this.shinyTimer = 32;
    this.spawnedBosses.clear();
    this.spawnedRedTimes.clear();
    this.mimicTimer = 16;
    this.endlessBossTimer = 85;
    this.waveIdx = 0;
  }

  allocateId(): number {
    return this.nextId++;
  }

  generateArenaLayout(selectedMap: SelectableMapId = 'classic_auto'): ArenaLayout {
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;

    const picnicPads: PicnicPad[] =
      selectedMap === 'classic_auto'
        ? [
            { x: cx, y: cy, w: 220, h: 150, rot: -0.04 },
            { x: cx - 580, y: cy - 420, w: 190, h: 135, rot: 0.09 },
            { x: cx + 580, y: cy - 420, w: 190, h: 135, rot: -0.09 },
            { x: cx - 580, y: cy + 440, w: 190, h: 135, rot: -0.08 },
            { x: cx + 580, y: cy + 440, w: 190, h: 135, rot: 0.08 },
          ]
        : [];

    const obstacles: ArenaObstacle[] = [];
    const jumpPads: JumpPad[] = [];
    const dataPortals: DataPortal[] = [];
    const lowGravZones: LowGravZone[] = [];

    // Stone pillar cover (fewer on Tethys starfield so portals/low-grav stay open!)
    const pillarRing =
      selectedMap === 'black_shores_tethys'
        ? [
            { x: cx - 420, y: cy - 320 },
            { x: cx + 420, y: cy - 320 },
            { x: cx - 420, y: cy + 320 },
            { x: cx + 420, y: cy + 320 },
          ]
        : [
            { x: cx - 360, y: cy - 260 },
            { x: cx + 360, y: cy - 260 },
            { x: cx - 360, y: cy + 280 },
            { x: cx + 360, y: cy + 280 },
            { x: cx - 820, y: cy },
            { x: cx + 820, y: cy },
            { x: cx, y: cy - 680 },
            { x: cx, y: cy + 680 },
          ];
    for (const p of pillarRing) {
      obstacles.push({ id: this.nextId++, kind: 'pillar', x: p.x, y: p.y, radius: 40, minStage: 1, fuseTimer: 0, broken: false });
    }

    if (selectedMap === 'rinascita_carnival') {
      // 8 Explosive Firework Barrels (hit -> 0.35s fuse -> huge colorful stun explosion, respawns every 18s!)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.32;
        const dist = i % 2 === 0 ? 310 : 620;
        obstacles.push({
          id: this.nextId++,
          kind: 'firework_barrel',
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          radius: 28,
          minStage: 1,
          fuseTimer: 0,
          broken: false,
          respawnTimer: 0,
        });
      }
      // 4 Carnival Spring Jump Pads (step on -> launch skyward -> chain directly into Plunge Slam!)
      const padOffsets = [
        { dx: -250, dy: 0 },
        { dx: 250, dy: 0 },
        { dx: 0, dy: -240 },
        { dx: 0, dy: 240 },
      ];
      for (const po of padOffsets) {
        jumpPads.push({ id: this.nextId++, x: cx + po.dx, y: cy + po.dy, radius: 44, pulseCd: 0 });
      }
    } else if (selectedMap === 'mt_firmament_snow') {
      // 8 Shatterable Frost Ice Pillars (break -> freeze surrounding mobs for 3s, respawns every 16s!)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const dist = i % 2 === 0 ? 290 : 580;
        obstacles.push({
          id: this.nextId++,
          kind: 'ice_pillar',
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          radius: 30,
          minStage: 1,
          fuseTimer: 0,
          broken: false,
          respawnTimer: 0,
        });
      }
    } else if (selectedMap === 'black_shores_tethys') {
      // 2 Paired Bi-Directional Data Portals (West <-> East cyan, North <-> South violet; 4s cooldown!)
      dataPortals.push(
        { id: this.nextId++, pairId: 1, x: cx - 540, y: cy, targetX: cx + 540, targetY: cy, radius: 46, color: '#38bdf8' },
        { id: this.nextId++, pairId: 1, x: cx + 540, y: cy, targetX: cx - 540, targetY: cy, radius: 46, color: '#38bdf8' },
        { id: this.nextId++, pairId: 2, x: cx, y: cy - 460, targetX: cx, targetY: cy + 460, radius: 46, color: '#a855f7' },
        { id: this.nextId++, pairId: 2, x: cx, y: cy + 460, targetX: cx, targetY: cy - 460, radius: 46, color: '#a855f7' }
      );
      // 3 Low-Gravity Star Leap Zones (+85% airborne hang time & boosted jump/grapple arcs!)
      lowGravZones.push(
        { id: this.nextId++, x: cx, y: cy, radius: 185 },
        { id: this.nextId++, x: cx - 320, y: cy - 230, radius: 155 },
        { id: this.nextId++, x: cx + 320, y: cy + 230, radius: 155 }
      );
      // 2 Star-Jump pads inside outer quadrants to make low-grav aerial combos super accessible!
      jumpPads.push(
        { id: this.nextId++, x: cx - 190, y: cy + 160, radius: 42, pulseCd: 0 },
        { id: this.nextId++, x: cx + 190, y: cy - 160, radius: 42, pulseCd: 0 }
      );
    } else {
      // Classic Stage 2+ Explosive resonance crystal barrels
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.25;
        const dist = i % 2 === 0 ? 470 : 790;
        obstacles.push({
          id: this.nextId++,
          kind: 'crystal_barrel',
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          radius: 26,
          minStage: 2,
          fuseTimer: 0,
          broken: false,
        });
      }
    }

    // Stage 2 periodic erupting fire fissures (only in classic auto-evolving mode)
    const fissures: FissureVent[] =
      selectedMap === 'classic_auto'
        ? [
            { id: this.nextId++, x: cx - 360, y: cy, w: 74, h: 260, cycleTimer: 0, state: 'idle', tickCd: 0 },
            { id: this.nextId++, x: cx + 360, y: cy, w: 74, h: 260, cycleTimer: 2.3, state: 'idle', tickCd: 0 },
            { id: this.nextId++, x: cx, y: cy - 410, w: 290, h: 68, cycleTimer: 1.1, state: 'idle', tickCd: 0 },
            { id: this.nextId++, x: cx, y: cy + 410, w: 290, h: 68, cycleTimer: 3.4, state: 'idle', tickCd: 0 },
          ]
        : [];

    // Stage 3 sweeping dark-red Opera Spotlights (+50% crit inside, classic Stage 3)
    const spotlights: Spotlight[] =
      selectedMap === 'classic_auto'
        ? [
            { x: cx - 220, y: cy, radius: 205, vx: 60, vy: 42 },
            { x: cx + 220, y: cy - 80, radius: 205, vx: -52, vy: 56 },
          ]
        : [];

    // 8 Arena Grapple Anchors (`T` key high-speed zip anchors around mid-ring & edges!)
    const grappleAnchors: GrappleAnchor[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (i % 2 === 0 ? 0.2 : 0.05);
      const dist = i % 2 === 0 ? 520 : 890;
      grappleAnchors.push({
        id: this.nextId++,
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist,
      });
    }

    return { obstacles, picnicPads, fissures, spotlights, grappleAnchors, jumpPads, dataPortals, lowGravZones };
  }

  public createEchoEnemy(
    echoId: EchoId,
    x: number,
    y: number,
    timeSec: number,
    difficulty: DifficultyId,
    rng: SeededRNG,
    opts?: { isBoss?: boolean; isElite?: boolean; isShiny?: boolean; isRed120?: boolean; element?: ElementType }
  ): EchoEnemyEntity {
    const diff = DIFFICULTY_DEFS[difficulty];
    const isBoss = Boolean(opts?.isBoss);
    const isShiny = Boolean(opts?.isShiny);
    const isRed120 = Boolean(opts?.isRed120);
    const isElite = Boolean(opts?.isElite) || echoId === 'cuddle_wuddle' || echoId === 'diurnus_knight' || isRed120;

    const base: Record<EchoId, { r: number; hp: number; vib: number; spd: number; dmg: number; xp: number }> = {
      gulpuff: { r: 30, hp: 90, vib: 0, spd: 86, dmg: 10, xp: 18 },
      chest_mimic: { r: 32, hp: 145, vib: 110, spd: 118, dmg: 16, xp: 34 },
      prism: { r: 32, hp: 110, vib: 0, spd: 68, dmg: 12, xp: 24 },
      hoartoise: { r: 34, hp: 150, vib: 120, spd: 96, dmg: 14, xp: 26 },
      cuddle_wuddle: { r: 46, hp: 420, vib: 260, spd: 78, dmg: 20, xp: 58 },
      diurnus_knight: { r: 42, hp: 360, vib: 230, spd: 126, dmg: 22, xp: 62 },
      sentry_construct: { r: 64, hp: 2200, vib: 480, spd: 104, dmg: 24, xp: 180 },
      dragon_of_dirge: { r: 72, hp: 3600, vib: 580, spd: 98, dmg: 28, xp: 240 },
      nightmare_hecate: { r: 68, hp: 5400, vib: 660, spd: 112, dmg: 30, xp: 320 },
      lorelei: { r: 64, hp: 5800, vib: 560, spd: 106, dmg: 28, xp: 340 },
      crownless: { r: 58, hp: 6600, vib: 640, spd: 136, dmg: 34, xp: 380 },
      jue: { r: 78, hp: 8200, vib: 760, spd: 102, dmg: 38, xp: 480 },
    };

    const st = base[echoId];
    const minScale = 1 + (timeSec / 60) * 0.28;
    const redHpMult = isRed120 ? 6.2 * diff.redMobMult : 1;
    const redDmgMult = isRed120 ? 2.4 * diff.redMobMult : 1;
    const hp = Math.round(st.hp * minScale * diff.enemyHpMult * redHpMult * (isShiny ? 1.8 : 1));
    const maxVib = Math.round((isRed120 ? Math.max(360, st.vib * 1.8) : st.vib) * (isBoss ? 1 : 1));

    return {
      id: this.nextId++,
      echoId,
      x: Math.max(WORLD_MARGIN + 40, Math.min(WORLD_W - WORLD_MARGIN - 40, x)),
      y: Math.max(WORLD_MARGIN + 40, Math.min(WORLD_H - WORLD_MARGIN - 40, y)),
      vx: 0,
      vy: 0,
      radius: isRed120 ? st.r * 1.24 : st.r,
      hp,
      maxHp: hp,
      vibration: maxVib,
      maxVibration: maxVib,
      staggerTimer: 0,
      speed: st.spd * (isShiny ? 1.38 : isRed120 ? 1.18 : 1),
      damage: Math.round(st.dmg * diff.enemyDmgMult * redDmgMult),
      xpValue: isRed120 ? st.xp * 5 : isShiny ? st.xp * 3 : st.xp,
      isBoss,
      isElite,
      isShiny,
      isRed120,
      shinyLifeSec: isShiny ? 30 : 0,
      prismElement: echoId === 'prism' ? (opts?.element ?? (rng.chance(0.5) ? 'spectro' : 'havoc')) : undefined,
      mimicDisguised: echoId === 'chest_mimic' && !isShiny && !isRed120,
      tortoiseFlipped: false,
      frazzleStacks: 0,
      frazzleTickCd: 0.9,
      hitFlash: 0,
      freezeTimer: 0,
      slowTimer: 0,
      vulnTimer: 0,
      aiState: echoId === 'chest_mimic' ? 'idle' : 'chase',
      aiTimer: 0,
      attackCd: rng.range(1.1, 2.4) / diff.bossAggroMult,
      comboStep: 0,
      parryWindowTimer: 0,
      parryWindowMax: 0.58,
      parryableNow: false,
      chargeDirX: 1,
      chargeDirY: 0,
      laserAngle: 0,
      laserActive: false,
      phase: 1,
      wobblePhase: rng.range(0, Math.PI * 2),
      loreleiNightMode: echoId === 'lorelei' ? false : undefined,
      loreleiCycleTimer: echoId === 'lorelei' ? 7.5 : undefined,
      loreleiShieldHp: echoId === 'lorelei' ? Math.round(hp * 0.14) : undefined,
    };
  }

  private pickPos(px: number, py: number, rng: SeededRNG, minD: number, maxD: number): { x: number; y: number } {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(minD, maxD);
    return {
      x: Math.max(WORLD_MARGIN + 60, Math.min(WORLD_W - WORLD_MARGIN - 60, px + Math.cos(a) * d)),
      y: Math.max(WORLD_MARGIN + 60, Math.min(WORLD_H - WORLD_MARGIN - 60, py + Math.sin(a) * d)),
    };
  }

  update(
    dt: number,
    timeSec: number,
    biomeStage: BiomeStage,
    difficulty: DifficultyId,
    enemyCount: number,
    hasBoss: boolean,
    isEndless: boolean,
    px: number,
    py: number,
    shinyMult: number,
    rng: SeededRNG
  ): DirectorEvents {
    const out: DirectorEvents = { enemies: [] };

    // 1. Scheduled 4C / Weekly Bosses at 2:00, 4:00, 6:00
    if (!hasBoss) {
      const order: Array<'sentry_construct' | 'dragon_of_dirge' | 'nightmare_hecate'> = [
        'sentry_construct',
        'dragon_of_dirge',
        'nightmare_hecate',
      ];
      for (const bid of order) {
        if (!this.spawnedBosses.has(bid) && timeSec >= BOSS_ECHO_META[bid].spawnSec) {
          this.spawnedBosses.add(bid);
          const pos = this.pickPos(px, py, rng, 410, 480);
          out.boss = this.createEchoEnemy(bid, pos.x, pos.y, timeSec, difficulty, rng, { isBoss: true });
          break;
        }
      }
      if (!out.boss && isEndless && timeSec > 390) {
        this.endlessBossTimer -= dt;
        if (this.endlessBossTimer <= 0) {
          this.endlessBossTimer = 80;
          const bid = rng.pick(order);
          const pos = this.pickPos(px, py, rng, 420, 500);
          out.boss = this.createEchoEnemy(bid, pos.x, pos.y, timeSec, difficulty, rng, { isBoss: true });
        }
      }
    }

    // 2. Lv.120 Red-Name High-Threat Elites at 1:30 & 3:30 (far from player!)
    for (const rt of RED_MOB_SPAWN_TIMES) {
      if (!this.spawnedRedTimes.has(rt) && timeSec >= rt) {
        this.spawnedRedTimes.add(rt);
        const pos = this.pickPos(px, py, rng, 720, 920);
        const id: EchoId = rt === 90 ? 'diurnus_knight' : 'cuddle_wuddle';
        const red = this.createEchoEnemy(id, pos.x, pos.y, timeSec, difficulty, rng, { isRed120: true });
        out.enemies.push(red);
        out.red120Spawned = red;
      }
    }

    // 3. Rare Shiny (异相闪光) Echo encounters (~5% chance per wave or periodic!)
    this.shinyTimer -= dt * shinyMult;
    if (this.shinyTimer <= 0) {
      this.shinyTimer = rng.range(48, 66);
      const pos = this.pickPos(px, py, rng, 480, 680);
      const pool: EchoId[] = ['gulpuff', 'hoartoise', 'cuddle_wuddle', 'prism'];
      const sh = this.createEchoEnemy(rng.pick(pool), pos.x, pos.y, timeSec, difficulty, rng, { isShiny: true });
      out.enemies.push(sh);
      out.shinySpawned = sh;
    }

    // 4. Disguised Chest Mimic ambush traps!
    this.mimicTimer -= dt;
    if (this.mimicTimer <= 0 && enemyCount < 45) {
      this.mimicTimer = rng.range(24, 34);
      const pos = this.pickPos(px, py, rng, 360, 620);
      out.enemies.push(this.createEchoEnemy('chest_mimic', pos.x, pos.y, timeSec, difficulty, rng));
    }

    // 5. 3C Giant Wave Elites (Cuddle Wuddle & Diurnus Knight with Yellow-White Parry Rings!)
    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0 && enemyCount < 42) {
      this.eliteTimer = difficulty === 'hologram' ? 20 : 28;
      const pos = this.pickPos(px, py, rng, 430, 560);
      const kind: EchoId = rng.chance(0.5) ? 'cuddle_wuddle' : 'diurnus_knight';
      out.enemies.push(this.createEchoEnemy(kind, pos.x, pos.y, timeSec, difficulty, rng));
    }

    // 6. Standard tactical 1C Echo packs
    const maxCap = Math.min(46, 18 + biomeStage * 9);
    this.waveTimer -= dt;
    if (this.waveTimer <= 0 && enemyCount < maxCap) {
      this.waveIdx++;
      this.waveTimer = Math.max(2.9, 4.8 - biomeStage * 0.5);
      const pos = this.pickPos(px, py, rng, 420, 560);
      const packType = this.waveIdx % 4;
      if (packType === 0) {
        for (let i = 0; i < 3; i++) {
          out.enemies.push(this.createEchoEnemy('gulpuff', pos.x + (i - 1) * 65, pos.y + (i % 2) * 35, timeSec, difficulty, rng));
        }
      } else if (packType === 1) {
        out.enemies.push(this.createEchoEnemy('prism', pos.x - 50, pos.y, timeSec, difficulty, rng, { element: 'spectro' }));
        out.enemies.push(this.createEchoEnemy('prism', pos.x + 50, pos.y, timeSec, difficulty, rng, { element: 'havoc' }));
      } else if (packType === 2) {
        for (let i = 0; i < 2; i++) {
          out.enemies.push(this.createEchoEnemy('hoartoise', pos.x + i * 70, pos.y - i * 35, timeSec, difficulty, rng));
        }
        out.enemies.push(this.createEchoEnemy('gulpuff', pos.x - 60, pos.y + 50, timeSec, difficulty, rng));
      } else {
        out.enemies.push(this.createEchoEnemy('diurnus_knight', pos.x, pos.y, timeSec, difficulty, rng));
        out.enemies.push(this.createEchoEnemy('gulpuff', pos.x + 65, pos.y + 40, timeSec, difficulty, rng));
      }
    }

    return out;
  }
}
