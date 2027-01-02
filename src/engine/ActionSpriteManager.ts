import type { CharacterId, EchoId, SkinId } from '../game/types';
import { resolveHeroPoseFromSlot, type CanonicalActionSlot } from '../game/CharacterRegistry';

export type PhoebeActionPose = 'idle' | 'glide' | 'heavy_cast' | 'shield' | 'dash' | 'ultimate';
export type PhrolovaActionPose = 'idle' | 'pierce_dash' | 'music_slash' | 'ultimate' | 'parry' | 'dodge';
export type ZaniActionPose = 'idle' | 'guard_parry' | 'greatsword_slash' | 'plunge_slam' | 'dodge_counter' | 'ultimate';
export type ShorekeeperActionPose = 'idle' | 'butterfly_glide' | 'stellar_wave' | 'intro_plunge' | 'dodge_counter' | 'ultimate';
export type HeroActionPose = PhoebeActionPose | PhrolovaActionPose | ZaniActionPose | ShorekeeperActionPose;
export type BossActionId =
  | 'boss_hecate'
  | 'boss_dragon'
  | 'boss_sentry'
  | 'boss_lorelei'
  | 'boss_crownless'
  | 'boss_jue';
export type BossActionPose = 'idle' | 'attack' | 'broken' | 'phase2';

const PHOEBE_POSES: PhoebeActionPose[] = ['idle', 'glide', 'heavy_cast', 'shield', 'dash', 'ultimate'];
const PHROLOVA_POSES: PhrolovaActionPose[] = ['idle', 'pierce_dash', 'music_slash', 'ultimate', 'parry', 'dodge'];
const ZANI_DEFAULT_POSES: ZaniActionPose[] = ['idle', 'guard_parry', 'greatsword_slash', 'plunge_slam', 'dodge_counter', 'ultimate'];
const ZANI_LIMITED_POSES: ZaniActionPose[] = ['idle', 'guard_parry', 'greatsword_slash'];
const SHOREKEEPER_DEFAULT_POSES: ShorekeeperActionPose[] = ['idle', 'butterfly_glide', 'stellar_wave', 'intro_plunge', 'dodge_counter', 'ultimate'];
const SHOREKEEPER_LIMITED_POSES: ShorekeeperActionPose[] = ['idle', 'butterfly_glide', 'stellar_wave'];
const BOSS_POSES: BossActionPose[] = ['idle', 'attack', 'broken', 'phase2'];

/** Returns ONLY the action PNGs physically authored for this skin (zero 404s, zero default fallback!). */
export function getAuthoredPosesForSkin(skinId: SkinId): HeroActionPose[] {
  if (skinId.startsWith('phoebe_')) return PHOEBE_POSES;
  if (skinId.startsWith('phrolova_')) return PHROLOVA_POSES;
  if (skinId === 'zani_default') return ZANI_DEFAULT_POSES;
  if (skinId.startsWith('zani_')) return ZANI_LIMITED_POSES;
  if (skinId === 'shorekeeper_default') return SHOREKEEPER_DEFAULT_POSES;
  return SHOREKEEPER_LIMITED_POSES;
}

/** Returns a zero-flashback victory pose image path for UI/Posters (NEVER default skin!). */
export function getVictoryPoseUrl(skinId: SkinId): string {
  if (skinId === 'zani_formal' || skinId === 'zani_casual' || skinId === 'zani_legendary') {
    return `./assets/actions/${skinId}/greatsword_slash.png`;
  }
  if (skinId === 'shorekeeper_formal' || skinId === 'shorekeeper_casual' || skinId === 'shorekeeper_legendary') {
    return `./assets/actions/${skinId}/stellar_wave.png`;
  }
  return `./assets/actions/${skinId}/ultimate.png`;
}

function loadAndDecode(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore decode edge cases
        }
      }
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function mapBossEchoToActionId(echoId: EchoId): BossActionId | null {
  if (echoId === 'nightmare_hecate') return 'boss_hecate';
  if (echoId === 'dragon_of_dirge') return 'boss_dragon';
  if (echoId === 'sentry_construct') return 'boss_sentry';
  if (echoId === 'lorelei') return 'boss_lorelei';
  if (echoId === 'crownless') return 'boss_crownless';
  if (echoId === 'jue') return 'boss_jue';
  return null;
}

/**
 * Lazy-loaded, img.decode()-backed action frame manager for v3.2.
 *
 * ZERO-FLASHBACK IRON RULE:
 * Strictly loads and serves frames from `./assets/actions/<skinId>/<pose>.png`.
 * If a specific pose for a non-default skin is still loading, it ONLY falls back
 * to that SAME skin's own `idle.png` (or caller's `assets.skins[skinId]`) — NEVER
 * to `phoebe_default` or `phrolova_default`!
 */
export class ActionSpriteManager {
  private skinFrames = new Map<SkinId, Partial<Record<HeroActionPose, HTMLImageElement>>>();
  private skinPending = new Map<SkinId, Promise<void>>();
  private bossFrames = new Map<BossActionId, Partial<Record<BossActionPose, HTMLImageElement>>>();
  private bossPending = new Map<BossActionId, Promise<void>>();

  /**
   * Lazily load & decode all 6 poses for the given equipped skin ONLY.
   * Safe to call repeatedly — deduplicates in-flight and cached loads.
   */
  public preloadSkin(skinId: SkinId): Promise<void> {
    if (this.skinFrames.has(skinId)) {
      const existing = this.skinPending.get(skinId);
      if (existing) return existing;
      return Promise.resolve();
    }
    const poses: HeroActionPose[] = getAuthoredPosesForSkin(skinId);
    const bucket: Partial<Record<HeroActionPose, HTMLImageElement>> = {};
    this.skinFrames.set(skinId, bucket);

    const p = Promise.all(
      poses.map(async (pose) => {
        const img = await loadAndDecode(`./assets/actions/${skinId}/${pose}.png`);
        if (img) bucket[pose] = img;
      })
    ).then(() => {
      // keep bucket cached
    });
    this.skinPending.set(skinId, p);
    return p;
  }

  /** Lazily load & decode all 4 poses for the active Boss ONLY. */
  public preloadBoss(bossId: BossActionId): Promise<void> {
    if (this.bossFrames.has(bossId)) {
      const existing = this.bossPending.get(bossId);
      if (existing) return existing;
      return Promise.resolve();
    }
    const bucket: Partial<Record<BossActionPose, HTMLImageElement>> = {};
    this.bossFrames.set(bossId, bucket);

    const p = Promise.all(
      BOSS_POSES.map(async (pose) => {
        const img = await loadAndDecode(`./assets/actions/${bossId}/${pose}.png`);
        if (img) bucket[pose] = img;
      })
    ).then(() => {
      // keep bucket cached
    });
    this.bossPending.set(bossId, p);
    return p;
  }

  /**
   * Returns the exact pose image for `skinId`.
   * ZERO-FLASHBACK IRON RULE: For 3-frame limited skins (Zani/Shorekeeper formal/casual/legendary),
   * maps plunge/dodge/ultimate strictly onto that SAME skin's own authored frames — NEVER default!
   */
  public getHeroFrame(skinId: SkinId, pose: HeroActionPose): HTMLImageElement | null {
    const bucket = this.skinFrames.get(skinId);
    if (!bucket) {
      void this.preloadSkin(skinId);
      return null;
    }
    const direct = bucket[pose];
    if (direct) return direct;
    if (skinId.startsWith('zani_')) {
      if (pose === 'plunge_slam' || pose === 'ultimate') return bucket.greatsword_slash ?? bucket.idle ?? null;
      if (pose === 'dodge_counter') return bucket.guard_parry ?? bucket.greatsword_slash ?? bucket.idle ?? null;
    } else if (skinId.startsWith('shorekeeper_')) {
      if (pose === 'intro_plunge' || pose === 'dodge_counter') return bucket.butterfly_glide ?? bucket.stellar_wave ?? bucket.idle ?? null;
      if (pose === 'ultimate') return bucket.stellar_wave ?? bucket.idle ?? null;
    }
    return bucket.idle ?? null;
  }

  /**
   * Resolves a canonical 12-slot ARPG action state to the skin's frame via CharacterRegistry.
   * Preserves the Zero-Flashback Iron Rule (only falls back to the same skin's idle).
   */
  public getHeroFrameBySlot(charId: CharacterId, skinId: SkinId, slot: CanonicalActionSlot): HTMLImageElement | null {
    const pose = resolveHeroPoseFromSlot(charId, slot);
    return this.getHeroFrame(skinId, pose);
  }

  /**
   * Returns the exact pose image for `bossId`. Triggers lazy load if absent.
   */
  public getBossFrame(bossId: BossActionId, pose: BossActionPose): HTMLImageElement | null {
    const bucket = this.bossFrames.get(bossId);
    if (!bucket) {
      void this.preloadBoss(bossId);
      return null;
    }
    return bucket[pose] ?? bucket.idle ?? null;
  }

  /** Helper for checking loaded frame counts (debugging / QA). */
  public getStats(): { skinsLoaded: string[]; bossesLoaded: string[] } {
    return {
      skinsLoaded: Array.from(this.skinFrames.entries()).map(([k, v]) => `${k}:${Object.keys(v).length}`),
      bossesLoaded: Array.from(this.bossFrames.entries()).map(([k, v]) => `${k}:${Object.keys(v).length}`),
    };
  }
}
