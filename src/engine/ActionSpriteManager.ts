import type { EchoId, SkinId } from '../game/types';

export type PhoebeActionPose = 'idle' | 'glide' | 'heavy_cast' | 'shield' | 'dash' | 'ultimate';
export type PhrolovaActionPose = 'idle' | 'pierce_dash' | 'music_slash' | 'ultimate' | 'parry' | 'dodge';
export type HeroActionPose = PhoebeActionPose | PhrolovaActionPose;
export type BossActionId = 'boss_hecate' | 'boss_dragon' | 'boss_sentry';
export type BossActionPose = 'idle' | 'attack' | 'broken' | 'phase2';

const PHOEBE_POSES: PhoebeActionPose[] = ['idle', 'glide', 'heavy_cast', 'shield', 'dash', 'ultimate'];
const PHROLOVA_POSES: PhrolovaActionPose[] = ['idle', 'pierce_dash', 'music_slash', 'ultimate', 'parry', 'dodge'];
const BOSS_POSES: BossActionPose[] = ['idle', 'attack', 'broken', 'phase2'];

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
    const poses: HeroActionPose[] = skinId.startsWith('phoebe_') ? PHOEBE_POSES : PHROLOVA_POSES;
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
   * Returns the exact pose image for `skinId`. If still decoding, ONLY falls back
   * to `skinId`'s own `idle` pose (NEVER another skin!).
   */
  public getHeroFrame(skinId: SkinId, pose: HeroActionPose): HTMLImageElement | null {
    const bucket = this.skinFrames.get(skinId);
    if (!bucket) {
      void this.preloadSkin(skinId);
      return null;
    }
    return bucket[pose] ?? bucket.idle ?? null;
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
