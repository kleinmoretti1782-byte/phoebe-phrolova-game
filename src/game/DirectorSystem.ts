import type { SeededRNG } from '../engine/SeededRNG';
import {
  DIFFICULTY_DEFS,
  WORLD_H,
  WORLD_MARGIN,
  WORLD_W,
  type BiomeStage,
  type BossKind,
  type DifficultyId,
  type EliteAffix,
  type EnemyKind,
} from './types';
import type {
  ArenaObstacle,
  BossEntity,
  CaptureEventEntity,
  EnemyEntity,
  GrillVent,
  PicnicPad,
  PicnicProp,
  Spotlight,
} from './Entities';
import { BOSS_DEFS } from './UpgradePool';

export interface DirectorSpawnEvents {
  enemies: EnemyEntity[];
  boss?: BossEntity;
  captureEvent?: CaptureEventEntity;
}

export interface ArenaLayout {
  props: PicnicProp[];
  obstacles: ArenaObstacle[];
  picnicPads: PicnicPad[];
  grillVents: GrillVent[];
  spotlights: Spotlight[];
}

/**
 * v2.0 Tactical Formation Director & 3-Stage Arena Layout Generator.
 * - Tactical squad formations (shield wall + rear snipers, 4-corner assassin box,
 *   choir parry squads, tuba buffer escorts).
 * - 45s Elite Affixes (`clone`, `barrage`, `berserk`) scaled by difficulty.
 * - 45s Timed BBQ Capture Events for healing & bonus loot (no free floor heals!).
 */
export class DirectorSystem {
  private nextId = 1;
  private waveTimer = 0.6;
  private eliteTimer = 28; // First elite appears briskly at ~28s, then every 45s (faster on Despair!)
  private captureTimer = 36;
  private spawnedBosses = new Set<BossKind>();
  private endlessBossTimer = 85;
  private waveIndex = 0;

  reset(): void {
    this.nextId = 1;
    this.waveTimer = 0.5;
    this.eliteTimer = 28;
    this.captureTimer = 36;
    this.spawnedBosses.clear();
    this.endlessBossTimer = 85;
    this.waveIndex = 0;
  }

  allocateId(): number {
    return this.nextId++;
  }

  generateArenaLayout(rng: SeededRNG): ArenaLayout {
    const props: PicnicProp[] = [];
    const obstacles: ArenaObstacle[] = [];
    const picnicPads: PicnicPad[] = [];
    const grillVents: GrillVent[] = [];
    const spotlights: Spotlight[] = [];

    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.5;

    // 1. Checkered Picnic Speed/Attack Boost Pads (strategically placed across arena!)
    const padCoords = [
      { x: cx, y: cy, w: 220, h: 160, rot: -0.04 },
      { x: cx - 540, y: cy - 420, w: 190, h: 140, rot: 0.1 },
      { x: cx + 540, y: cy - 420, w: 190, h: 140, rot: -0.1 },
      { x: cx - 560, y: cy + 440, w: 190, h: 140, rot: -0.08 },
      { x: cx + 560, y: cy + 440, w: 190, h: 140, rot: 0.08 },
    ];
    padCoords.forEach((p, idx) => {
      picnicPads.push({ ...p, variant: idx % 2 });
    });

    // 2. Stage 1 Physical Cover: Wooden Fences & Storybook Boulders (block bullets & guide kiting!)
    const fencePositions = [
      { x: cx - 320, y: cy - 220, w: 150, h: 32 },
      { x: cx + 320, y: cy - 220, w: 150, h: 32 },
      { x: cx - 320, y: cy + 240, w: 150, h: 32 },
      { x: cx + 320, y: cy + 240, w: 150, h: 32 },
      { x: cx - 760, y: cy, w: 34, h: 165 },
      { x: cx + 760, y: cy, w: 34, h: 165 },
      { x: cx, y: cy - 640, w: 190, h: 32 },
      { x: cx, y: cy + 640, w: 190, h: 32 },
    ];
    for (const f of fencePositions) {
      obstacles.push({
        id: this.nextId++,
        kind: 'fence',
        x: f.x,
        y: f.y,
        w: f.w,
        h: f.h,
        radius: Math.max(f.w, f.h) * 0.45,
        hp: 99999,
        maxHp: 99999,
        minStage: 1,
        fuseTimer: 0,
        hitFlash: 0,
        broken: false,
      });
    }

    // Scenic boulders giving circular cover
    const boulderRing = [
      { x: cx - 880, y: cy - 660 },
      { x: cx + 880, y: cy - 660 },
      { x: cx - 880, y: cy + 660 },
      { x: cx + 880, y: cy + 660 },
      { x: cx - 1020, y: cy - 220 },
      { x: cx + 1020, y: cy + 220 },
    ];
    for (const b of boulderRing) {
      obstacles.push({
        id: this.nextId++,
        kind: 'boulder',
        x: b.x,
        y: b.y,
        w: 84,
        h: 72,
        radius: 40,
        hp: 99999,
        maxHp: 99999,
        minStage: 1,
        fuseTimer: 0,
        hitFlash: 0,
        broken: false,
      });
    }

    // Smashable Picnic Supply Crates (drop tickets or occasional skewer!)
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + rng.range(-0.15, 0.15);
      const dist = rng.range(360, 1080);
      obstacles.push({
        id: this.nextId++,
        kind: 'crate',
        x: Math.max(WORLD_MARGIN + 90, Math.min(WORLD_W - WORLD_MARGIN - 90, cx + Math.cos(ang) * dist)),
        y: Math.max(WORLD_MARGIN + 90, Math.min(WORLD_H - WORLD_MARGIN - 90, cy + Math.sin(ang) * dist)),
        w: 44,
        h: 44,
        radius: 26,
        hp: 36,
        maxHp: 36,
        minStage: 1,
        fuseTimer: 0,
        hitFlash: 0,
        broken: false,
      });
    }

    // 3. Stage 2 Explosive Red-Oil Charcoal Barrels (detonated by slingshot or skewer!)
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.25;
      const dist = i % 2 === 0 ? 440 : 780;
      obstacles.push({
        id: this.nextId++,
        kind: 'barrel',
        x: Math.max(WORLD_MARGIN + 100, Math.min(WORLD_W - WORLD_MARGIN - 100, cx + Math.cos(ang) * dist)),
        y: Math.max(WORLD_MARGIN + 100, Math.min(WORLD_H - WORLD_MARGIN - 100, cy + Math.sin(ang) * dist)),
        w: 42,
        h: 46,
        radius: 25,
        hp: 25,
        maxHp: 25,
        minStage: 2,
        fuseTimer: 0,
        hitFlash: 0,
        broken: false,
      });
    }

    // 4. Stage 2 Periodic Floor Grill Vents (blink yellow 1.5s -> erupt fire hurting BOTH foes & player!)
    const ventPositions = [
      { x: cx - 340, y: cy, w: 72, h: 250, offset: 0 },
      { x: cx + 340, y: cy, w: 72, h: 250, offset: 2.2 },
      { x: cx, y: cy - 390, w: 280, h: 68, offset: 1.1 },
      { x: cx, y: cy + 390, w: 280, h: 68, offset: 3.3 },
      { x: cx - 720, y: cy - 480, w: 210, h: 64, offset: 0.7 },
      { x: cx + 720, y: cy + 480, w: 210, h: 64, offset: 2.8 },
    ];
    for (const v of ventPositions) {
      grillVents.push({
        id: this.nextId++,
        x: v.x,
        y: v.y,
        w: v.w,
        h: v.h,
        cycleTimer: v.offset,
        state: 'idle',
        tickCd: 0,
      });
    }

    // 5. Stage 3 Dynamic Moving Stage Spotlights (+60% crit & dmg inside!)
    spotlights.push(
      { x: cx - 220, y: cy, radius: 195, vx: 62, vy: 44, phase: 0 },
      { x: cx + 220, y: cy - 80, radius: 195, vx: -54, vy: 58, phase: 2.1 }
    );

    // 6. Decorative flowers, spider-lily patches & ambient perimeter trees
    for (let i = 0; i < 90; i++) {
      props.push({
        x: rng.range(WORLD_MARGIN + 36, WORLD_W - WORLD_MARGIN - 36),
        y: rng.range(WORLD_MARGIN + 36, WORLD_H - WORLD_MARGIN - 36),
        kind: i % 4 === 0 ? 'lily_patch' : 'flowers',
        scale: rng.range(0.8, 1.3),
        rot: rng.range(0, Math.PI * 2),
        colorVariant: rng.int(0, 3),
      });
    }
    for (let x = 90; x <= WORLD_W - 90; x += 170) {
      props.push({ x, y: 34, kind: 'tree', scale: rng.range(0.95, 1.25), rot: 0, colorVariant: rng.int(0, 2) });
      props.push({ x, y: WORLD_H - 26, kind: 'bush', scale: rng.range(0.9, 1.2), rot: 0, colorVariant: rng.int(0, 2) });
    }
    for (let y = 160; y <= WORLD_H - 160; y += 180) {
      props.push({ x: 34, y, kind: 'tree', scale: rng.range(0.95, 1.2), rot: 0, colorVariant: rng.int(0, 2) });
      props.push({ x: WORLD_W - 34, y, kind: 'bush', scale: rng.range(0.9, 1.2), rot: 0, colorVariant: rng.int(0, 2) });
    }

    return { props, obstacles, picnicPads, grillVents, spotlights };
  }

  public createEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    timeSec: number,
    difficulty: DifficultyId,
    elite: boolean,
    rng: SeededRNG,
    affix?: EliteAffix,
    isClone = false
  ): EnemyEntity {
    const diff = DIFFICULTY_DEFS[difficulty];
    const minutes = timeSec / 60;
    const hpScale =
      (1 + minutes * 0.42 + Math.max(0, minutes - 6) * 0.45) *
      diff.enemyHpMult *
      (elite ? 3.1 : 1) *
      (isClone ? 0.55 : 1);
    const dmgScale = (1 + minutes * 0.12) * diff.enemyDmgMult;

    const baseStats: Record<EnemyKind, { r: number; hp: number; spd: number; dmg: number; xp: number }> = {
      queue_shield: { r: 27, hp: 78, spd: 78, dmg: 13, xp: 20 },
      offkey_sniper: { r: 22, hp: 46, spd: 86, dmg: 22, xp: 22 },
      charcoal_thrower: { r: 22, hp: 50, spd: 82, dmg: 14, xp: 18 },
      metronome_assassin: { r: 21, hp: 48, spd: 96, dmg: 16, xp: 22 },
      tuba_buffer: { r: 26, hp: 86, spd: 68, dmg: 10, xp: 28 },
      choir_ghost: { r: 21, hp: 38, spd: 74, dmg: 12, xp: 15 },
    };
    const st = baseStats[kind];
    const chosenAffix = elite ? (affix ?? rng.pick(['clone', 'barrage', 'berserk'] as EliteAffix[])) : undefined;

    return {
      id: this.nextId++,
      kind,
      x: Math.max(WORLD_MARGIN + 24, Math.min(WORLD_W - WORLD_MARGIN - 24, x)),
      y: Math.max(WORLD_MARGIN + 24, Math.min(WORLD_H - WORLD_MARGIN - 24, y)),
      vx: 0,
      vy: 0,
      radius: elite ? st.r * 1.28 : isClone ? st.r * 0.85 : st.r,
      hp: Math.round(st.hp * hpScale),
      maxHp: Math.round(st.hp * hpScale),
      speed: st.spd * (elite ? 1.1 : rng.range(0.94, 1.08)),
      damage: Math.round(st.dmg * dmgScale),
      xpValue: elite ? st.xp * 4 : isClone ? 8 : st.xp,
      elite,
      affix: chosenAffix,
      affixCd: rng.range(2.6, 4.2),
      isClone,
      shieldBroken: false,
      shieldedByBuffer: false,
      buffTimer: 0,
      executeReady: false,
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      vulnTimer: 0,
      burnTick: 0,
      attackCd: rng.range(1.2, 2.8),
      facingX: 1,
      facingY: 0,
      wobblePhase: rng.range(0, Math.PI * 2),
      lilyMarked: false,
      lilyTimer: 0,
      sniperState: 'kite',
      aimTimer: 0,
      aimAngle: 0,
      teleportWarnTimer: 0,
      teleportTargetX: x,
      teleportTargetY: y,
      tetherHitCd: 0,
    };
  }

  public createBoss(kind: BossKind, x: number, y: number, timeSec: number, difficulty: DifficultyId): BossEntity {
    const def = BOSS_DEFS[kind];
    const diff = DIFFICULTY_DEFS[difficulty];
    const scale = (timeSec > 400 ? 1 + (timeSec - 360) / 180 : 1) * diff.enemyHpMult;
    const stats: Record<BossKind, { r: number; hp: number; shield: number }> = {
      tuba_giant: { r: 58, hp: 1650, shield: 420 },
      charcoal_knight: { r: 54, hp: 2800, shield: 260 },
      finale_maestro: { r: 64, hp: 4800, shield: 600 },
    };
    const s = stats[kind];
    return {
      id: this.nextId++,
      kind,
      name: def.name,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: s.r,
      hp: Math.round(s.hp * scale),
      maxHp: Math.round(s.hp * scale),
      shield: Math.round(s.shield * scale),
      maxShield: Math.round(s.shield * scale),
      phase: 1,
      hitFlash: 0,
      slowTimer: 0,
      vulnTimer: 0,
      lilyMarked: false,
      state: 'chase',
      stateTimer: 1.5,
      actionCd: 2.0,
      chargeDirX: 1,
      chargeDirY: 0,
      laserAngle: 0,
      laserSpeed: difficulty === 'despair' ? 1.05 : 0.78,
      laserActive: false,
      tetherHitCd: 0,
      wobblePhase: 0,
    };
  }

  private clampArena(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.max(WORLD_MARGIN + 40, Math.min(WORLD_W - WORLD_MARGIN - 40, x)),
      y: Math.max(WORLD_MARGIN + 40, Math.min(WORLD_H - WORLD_MARGIN - 40, y)),
    };
  }

  update(
    dt: number,
    timeSec: number,
    biomeStage: BiomeStage,
    difficulty: DifficultyId,
    currentEnemyCount: number,
    hasActiveBoss: boolean,
    hasActiveCapture: boolean,
    isEndless: boolean,
    playerX: number,
    playerY: number,
    hyperRatio: number,
    extraEliteChance: number,
    rng: SeededRNG
  ): DirectorSpawnEvents {
    const out: DirectorSpawnEvents = { enemies: [] };
    const diff = DIFFICULTY_DEFS[difficulty];

    // 1. Scheduled Stage Bosses at 2:00, 4:00, 6:00
    if (!hasActiveBoss) {
      const schedule: BossKind[] = ['tuba_giant', 'charcoal_knight', 'finale_maestro'];
      for (const bk of schedule) {
        if (!this.spawnedBosses.has(bk) && timeSec >= BOSS_DEFS[bk].spawnSec) {
          this.spawnedBosses.add(bk);
          const ang = rng.range(0, Math.PI * 2);
          const pos = this.clampArena(playerX + Math.cos(ang) * 440, playerY + Math.sin(ang) * 440);
          out.boss = this.createBoss(bk, pos.x, pos.y, timeSec, difficulty);
          break;
        }
      }
      if (!out.boss && isEndless && timeSec > 390) {
        this.endlessBossTimer -= dt;
        if (this.endlessBossTimer <= 0) {
          this.endlessBossTimer = 80;
          const bk = rng.pick(schedule);
          const ang = rng.range(0, Math.PI * 2);
          const pos = this.clampArena(playerX + Math.cos(ang) * 460, playerY + Math.sin(ang) * 460);
          out.boss = this.createBoss(bk, pos.x, pos.y, timeSec, difficulty);
        }
      }
    }

    // 2. Timed BBQ Capture Event every 45s (primary source of heals & relic orbs!)
    if (!hasActiveCapture) {
      this.captureTimer -= dt;
      if (this.captureTimer <= 0) {
        this.captureTimer = 45;
        const ang = rng.range(0, Math.PI * 2);
        const dist = rng.range(380, 640);
        const pos = this.clampArena(playerX + Math.cos(ang) * dist, playerY + Math.sin(ang) * dist);
        const names = ['天降烧烤摊', '秘制炭火席', 'VIP 指挥补给台'];
        out.captureEvent = {
          id: this.nextId++,
          name: names[(biomeStage - 1) % names.length],
          x: pos.x,
          y: pos.y,
          radius: 118,
          progressSec: 0,
          requiredSec: 5.0,
          lifeSec: 28,
          maxLifeSec: 28,
          completed: false,
          inside: false,
          spawnTickCd: 1.0,
        };
      }
    }

    // 3. Dedicated 45s Affix Elite Wave (doubled on Despair!)
    this.eliteTimer -= dt * (1 + extraEliteChance * 0.45);
    if (this.eliteTimer <= 0 && currentEnemyCount < 160) {
      this.eliteTimer = difficulty === 'despair' ? 28 : 45;
      const eliteCount = difficulty === 'despair' ? 2 : 1;
      for (let i = 0; i < eliteCount; i++) {
        const ang = rng.range(0, Math.PI * 2);
        const pos = this.clampArena(playerX + Math.cos(ang) * 470, playerY + Math.sin(ang) * 470);
        const kindPool: EnemyKind[] =
          biomeStage === 1
            ? ['queue_shield', 'choir_ghost', 'offkey_sniper']
            : ['queue_shield', 'offkey_sniper', 'charcoal_thrower', 'metronome_assassin', 'tuba_buffer'];
        const affix = rng.pick(['clone', 'barrage', 'berserk'] as EliteAffix[]);
        out.enemies.push(this.createEnemy(rng.pick(kindPool), pos.x, pos.y, timeSec, difficulty, true, rng, affix));
      }
    }

    // 4. Tactical Squad Formations (no more mindless uniform sprinkling!)
    const maxCap = Math.min(180, 38 + biomeStage * 22 + Math.floor(timeSec * 0.25));
    this.waveTimer -= dt;
    if (this.waveTimer <= 0 && currentEnemyCount < maxCap) {
      this.waveIndex++;
      const cadenceBase = biomeStage === 1 ? 4.4 : biomeStage === 2 ? 3.8 : 3.3;
      this.waveTimer = Math.max(2.2, cadenceBase - (difficulty === 'despair' ? 0.55 : 0) - hyperRatio * 0.45);

      const dir = rng.range(0, Math.PI * 2);
      const anchor = this.clampArena(playerX + Math.cos(dir) * 480, playerY + Math.sin(dir) * 480);
      const formationRoll = this.waveIndex % 5;
      const promoteElite = rng.chance((0.06 + hyperRatio * 0.08) * diff.eliteMult);

      if (formationRoll === 0) {
        // Formation A: Choir Parry Squad (3~5 ghosts firing parryable purple-red orbs!)
        const count = difficulty === 'despair' ? 5 : 3 + (biomeStage >= 2 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const perp = dir + Math.PI / 2;
          const off = (i - (count - 1) / 2) * 58;
          out.enemies.push(
            this.createEnemy('choir_ghost', anchor.x + Math.cos(perp) * off, anchor.y + Math.sin(perp) * off, timeSec, difficulty, promoteElite && i === 0, rng)
          );
        }
      } else if (formationRoll === 1) {
        // Formation B: Shield Wall + Rear Snipers (classic tactical puzzle!)
        const perp = dir + Math.PI / 2;
        for (let i = -1; i <= 1; i++) {
          out.enemies.push(
            this.createEnemy('queue_shield', anchor.x + Math.cos(perp) * i * 62, anchor.y + Math.sin(perp) * i * 62, timeSec, difficulty, false, rng)
          );
        }
        const sniperCount = difficulty === 'casual' ? 1 : 2;
        for (let i = 0; i < sniperCount; i++) {
          const backX = anchor.x + Math.cos(dir) * 110 + Math.cos(perp) * (i === 0 ? -55 : 55);
          const backY = anchor.y + Math.sin(dir) * 110 + Math.sin(perp) * (i === 0 ? -55 : 55);
          out.enemies.push(
            this.createEnemy('offkey_sniper', backX, backY, timeSec, difficulty, promoteElite && i === 0, rng)
          );
        }
      } else if (formationRoll === 2) {
        // Formation C: 4-Corner Beat-4 Assassin Surround Net
        const count = difficulty === 'casual' ? 2 : difficulty === 'despair' ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const a = dir + (i * Math.PI * 2) / count;
          const p = this.clampArena(playerX + Math.cos(a) * 430, playerY + Math.sin(a) * 430);
          out.enemies.push(this.createEnemy('metronome_assassin', p.x, p.y, timeSec, difficulty, false, rng));
        }
      } else if (formationRoll === 3) {
        // Formation D: Tuba Buffer High-Priority Escort!
        out.enemies.push(this.createEnemy('tuba_buffer', anchor.x, anchor.y, timeSec, difficulty, promoteElite, rng));
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          out.enemies.push(
            this.createEnemy(i === 0 ? 'queue_shield' : 'choir_ghost', anchor.x + Math.cos(a) * 76, anchor.y + Math.sin(a) * 76, timeSec, difficulty, false, rng)
          );
        }
      } else {
        // Formation E: Charcoal Thrower Pinch (fire puddles seal wide circle kiting!)
        for (let i = 0; i < 2; i++) {
          const a = dir + (i === 0 ? -0.5 : 0.5);
          const p = this.clampArena(playerX + Math.cos(a) * 460, playerY + Math.sin(a) * 460);
          out.enemies.push(this.createEnemy('charcoal_thrower', p.x, p.y, timeSec, difficulty, false, rng));
        }
        out.enemies.push(this.createEnemy('queue_shield', anchor.x, anchor.y, timeSec, difficulty, false, rng));
        out.enemies.push(this.createEnemy('choir_ghost', anchor.x + 50, anchor.y + 40, timeSec, difficulty, false, rng));
      }
    }

    return out;
  }
}
