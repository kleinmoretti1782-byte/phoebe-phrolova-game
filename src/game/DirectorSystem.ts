import type { SeededRNG } from '../engine/SeededRNG';
import { WORLD_H, WORLD_MARGIN, WORLD_W, type BossKind, type EnemyKind } from './types';
import type { BossEntity, EnemyEntity, PicnicProp } from './Entities';
import { BOSS_DEFS } from './UpgradePool';

export interface DirectorSpawnEvents {
  enemies: EnemyEntity[];
  boss?: BossEntity;
  spawnAmbientBasket?: { x: number; y: number };
}

/**
 * 6-minute run director (plus Endless Overtime scaling).
 * Uses deterministic SeededRNG so identical challenge seeds reproduce exact waves,
 * picnic baskets, and boss appearances.
 */
export class DirectorSystem {
  private nextId = 1;
  private spawnTimer = 0.4;
  private basketTimer = 9;
  private spawnedBosses = new Set<BossKind>();
  private endlessBossTimer = 90;

  reset(): void {
    this.nextId = 1;
    this.spawnTimer = 0.35;
    this.basketTimer = 8;
    this.spawnedBosses.clear();
    this.endlessBossTimer = 90;
  }

  allocateId(): number {
    return this.nextId++;
  }

  generateMeadowProps(rng: SeededRNG): PicnicProp[] {
    const props: PicnicProp[] = [];

    // 4 cozy checkered picnic blankets scattered cleanly across the meadow
    const blanketCenters = [
      { x: WORLD_W * 0.5, y: WORLD_H * 0.5 },
      { x: WORLD_W * 0.25, y: WORLD_H * 0.34 },
      { x: WORLD_W * 0.76, y: WORLD_H * 0.36 },
      { x: WORLD_W * 0.32, y: WORLD_H * 0.74 },
      { x: WORLD_W * 0.72, y: WORLD_H * 0.72 },
    ];
    for (let i = 0; i < blanketCenters.length; i++) {
      props.push({
        x: blanketCenters[i].x,
        y: blanketCenters[i].y,
        kind: 'blanket',
        scale: i === 0 ? 1.25 : rng.range(0.88, 1.12),
        rot: i === 0 ? -0.06 : rng.range(-0.18, 0.18),
        colorVariant: i % 2,
      });
    }

    // Little daisy & clover flower clusters
    for (let i = 0; i < 65; i++) {
      props.push({
        x: rng.range(WORLD_MARGIN + 40, WORLD_W - WORLD_MARGIN - 40),
        y: rng.range(WORLD_MARGIN + 40, WORLD_H - WORLD_MARGIN - 40),
        kind: i % 5 === 0 ? 'lily_patch' : 'flowers',
        scale: rng.range(0.75, 1.3),
        rot: rng.range(0, Math.PI * 2),
        colorVariant: rng.int(0, 3),
      });
    }

    // Perimeter trees & flowering bushes outside play fence for storybook depth
    for (let x = 80; x <= WORLD_W - 80; x += 150) {
      props.push({ x: x + rng.range(-20, 20), y: 26, kind: rng.chance(0.55) ? 'tree' : 'bush', scale: rng.range(0.9, 1.25), rot: 0, colorVariant: rng.int(0, 2) });
      props.push({ x: x + rng.range(-20, 20), y: WORLD_H - 18, kind: rng.chance(0.5) ? 'bush' : 'tree', scale: rng.range(0.85, 1.15), rot: 0, colorVariant: rng.int(0, 2) });
    }
    for (let y = 140; y <= WORLD_H - 140; y += 160) {
      props.push({ x: 30, y: y + rng.range(-20, 20), kind: rng.chance(0.6) ? 'tree' : 'bush', scale: rng.range(0.9, 1.2), rot: 0, colorVariant: rng.int(0, 2) });
      props.push({ x: WORLD_W - 30, y: y + rng.range(-20, 20), kind: rng.chance(0.6) ? 'tree' : 'bush', scale: rng.range(0.9, 1.2), rot: 0, colorVariant: rng.int(0, 2) });
    }

    return props;
  }

  private createEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    timeSec: number,
    elite: boolean,
    rng: SeededRNG
  ): EnemyEntity {
    const minutes = timeSec / 60;
    const hpScale = (1 + minutes * 0.48 + Math.max(0, minutes - 6) * 0.55) * (elite ? 3.4 : 1);
    const dmgScale = 1 + minutes * 0.14;

    const baseStats: Record<EnemyKind, { r: number; hp: number; spd: number; dmg: number; xp: number }> = {
      greedy_slime: { r: 21, hp: 30, spd: 86, dmg: 9, xp: 10 },
      offkey_ghost: { r: 23, hp: 38, spd: 68, dmg: 11, xp: 14 },
      charcoal_bomb: { r: 20, hp: 28, spd: 102, dmg: 13, xp: 14 },
      queue_shield: { r: 27, hp: 82, spd: 62, dmg: 14, xp: 22 },
      metronome_imp: { r: 21, hp: 46, spd: 76, dmg: 12, xp: 18 },
    };

    const st = baseStats[kind];
    return {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: elite ? st.r * 1.32 : st.r,
      hp: Math.round(st.hp * hpScale),
      maxHp: Math.round(st.hp * hpScale),
      speed: st.spd * (elite ? 1.12 : rng.range(0.92, 1.08)),
      damage: Math.round(st.dmg * dmgScale),
      xpValue: elite ? st.xp * 4 : st.xp,
      elite,
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      vulnTimer: 0,
      burnTick: 0,
      attackCd: rng.range(1.6, 3.2),
      facingX: 1,
      facingY: 0,
      wobblePhase: rng.range(0, Math.PI * 2),
      lilyMarked: false,
      lilyTimer: 0,
      beatDashTimer: 0,
      beatDashDirX: 0,
      beatDashDirY: 0,
      tetherHitCd: 0,
    };
  }

  private createBoss(kind: BossKind, x: number, y: number, timeSec: number): BossEntity {
    const def = BOSS_DEFS[kind];
    const scale = timeSec > 400 ? 1 + (timeSec - 360) / 180 : 1;
    const stats: Record<BossKind, { r: number; hp: number; shield: number }> = {
      tuba_giant: { r: 58, hp: 1450, shield: 320 },
      charcoal_knight: { r: 54, hp: 2550, shield: 0 },
      finale_maestro: { r: 64, hp: 4600, shield: 520 },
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
      actionCd: 2.2,
      chargeDirX: 1,
      chargeDirY: 0,
      laserAngle: 0,
      laserSpeed: 0.72,
      laserActive: false,
      tetherHitCd: 0,
      wobblePhase: 0,
    };
  }

  private pickSpawnPos(centerX: number, centerY: number, rng: SeededRNG, minDist = 470, maxDist = 660): { x: number; y: number } {
    for (let i = 0; i < 6; i++) {
      const ang = rng.range(0, Math.PI * 2);
      const dist = rng.range(minDist, maxDist);
      const x = Math.max(WORLD_MARGIN + 32, Math.min(WORLD_W - WORLD_MARGIN - 32, centerX + Math.cos(ang) * dist));
      const y = Math.max(WORLD_MARGIN + 32, Math.min(WORLD_H - WORLD_MARGIN - 32, centerY + Math.sin(ang) * dist));
      if (Math.hypot(x - centerX, y - centerY) > 260) {
        return { x, y };
      }
    }
    return {
      x: centerX > WORLD_W / 2 ? centerX - 420 : centerX + 420,
      y: centerY,
    };
  }

  update(
    dt: number,
    timeSec: number,
    currentEnemyCount: number,
    hasActiveBoss: boolean,
    isEndless: boolean,
    playerX: number,
    playerY: number,
    hyperRatio: number,
    skewerDropMult: number,
    rng: SeededRNG
  ): DirectorSpawnEvents {
    const out: DirectorSpawnEvents = { enemies: [] };

    // Scheduled Bosses at 2:00, 4:00, 6:00 (only if no boss alive)
    if (!hasActiveBoss) {
      const schedule: BossKind[] = ['tuba_giant', 'charcoal_knight', 'finale_maestro'];
      for (const bk of schedule) {
        if (!this.spawnedBosses.has(bk) && timeSec >= BOSS_DEFS[bk].spawnSec) {
          this.spawnedBosses.add(bk);
          const pos = this.pickSpawnPos(playerX, playerY, rng, 420, 500);
          out.boss = this.createBoss(bk, pos.x, pos.y, timeSec);
          break;
        }
      }
      if (!out.boss && isEndless && timeSec > 380) {
        this.endlessBossTimer -= dt;
        if (this.endlessBossTimer <= 0) {
          this.endlessBossTimer = 85;
          const bk = rng.pick(schedule);
          const pos = this.pickSpawnPos(playerX, playerY, rng, 420, 520);
          out.boss = this.createBoss(bk, pos.x, pos.y, timeSec);
        }
      }
    }

    // Periodic ambient picnic basket / skewer drops across the meadow
    this.basketTimer -= dt * skewerDropMult;
    if (this.basketTimer <= 0) {
      this.basketTimer = rng.range(11, 15.5);
      out.spawnAmbientBasket = this.pickSpawnPos(playerX, playerY, rng, 180, 400);
    }

    // Enemy wave spawning (smoothly capped at 260 active for buttery 60fps)
    const maxCap = Math.min(260, 46 + Math.floor(timeSec * 0.65));
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && currentEnemyCount < maxCap) {
      const progress = Math.min(1, timeSec / 360);
      const interval = Math.max(0.45, 1.38 - progress * 0.85);
      this.spawnTimer = interval;

      // High Hyper gauge = "troublemaker aura" attracts extra monsters & elites (high risk / high reward!)
      const batchSize = Math.min(
        maxCap - currentEnemyCount,
        2 + Math.floor(progress * 6) + (hyperRatio > 0.6 ? 2 : 0)
      );
      const eliteChance = Math.min(0.24, 0.025 + progress * 0.08 + hyperRatio * 0.1);

      for (let i = 0; i < batchSize; i++) {
        const pos = this.pickSpawnPos(playerX, playerY, rng);
        const r = rng.next();
        let kind: EnemyKind = 'greedy_slime';
        if (timeSec < 25) {
          kind = r < 0.78 ? 'greedy_slime' : 'offkey_ghost';
        } else if (timeSec < 75) {
          kind = r < 0.45 ? 'greedy_slime' : r < 0.72 ? 'offkey_ghost' : 'charcoal_bomb';
        } else if (timeSec < 150) {
          kind =
            r < 0.32
              ? 'greedy_slime'
              : r < 0.54
                ? 'offkey_ghost'
                : r < 0.74
                  ? 'charcoal_bomb'
                  : 'queue_shield';
        } else {
          kind =
            r < 0.24
              ? 'greedy_slime'
              : r < 0.44
                ? 'offkey_ghost'
                : r < 0.62
                  ? 'charcoal_bomb'
                  : r < 0.8
                    ? 'queue_shield'
                    : 'metronome_imp';
        }
        const elite = timeSec > 35 && rng.chance(eliteChance);
        out.enemies.push(this.createEnemy(kind, pos.x, pos.y, timeSec, elite, rng));
      }
    }

    return out;
  }
}
