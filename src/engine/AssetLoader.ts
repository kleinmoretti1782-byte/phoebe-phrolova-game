import type { CharacterId, EchoId, EmoteIndex, FacingView, SkinId, WeaponId } from '../game/types';

export interface LoadedAssets {
  sprites: Record<'phoebe' | 'phrolova', Record<FacingView, HTMLImageElement>>;
  emotes: Record<CharacterId, Record<EmoteIndex, HTMLImageElement>>;
  echoes: Record<EchoId, HTMLImageElement>;
  weapons: Record<WeaponId, HTMLImageElement>;
  skins: Record<SkinId, HTMLImageElement>;
  cover: HTMLImageElement | null;
}

const ECHO_IDS: EchoId[] = [
  'gulpuff',
  'chest_mimic',
  'prism',
  'hoartoise',
  'cuddle_wuddle',
  'diurnus_knight',
  'sentry_construct',
  'dragon_of_dirge',
  'nightmare_hecate',
  'lorelei',
  'crownless',
  'jue',
];

const WEAPON_IDS: WeaponId[] = [
  'luminous_hymn',
  'radiant_bbq_skewer',
  'oceans_gift',
  'lethean_elegy',
  'stringmaster',
  'augment',
  'blazing_justice',
  'stellar_symphony',
];

const SKIN_IDS: SkinId[] = [
  'phoebe_default',
  'phoebe_sacred_praise',
  'phoebe_starry_concerto',
  'phoebe_woodland_afternoon',
  'phrolova_default',
  'phrolova_white_symphony',
  'phrolova_night_shadow',
  'phrolova_crimson_ivory',
  'zani_default',
  'zani_formal',
  'zani_casual',
  'zani_legendary',
  'shorekeeper_default',
  'shorekeeper_formal',
  'shorekeeper_casual',
  'shorekeeper_legendary',
];

const ZANI_EMOTE_FILES = ['zani_coffee', 'zani_shield', 'zani_panic', 'zani_thumbsup', 'zani_thumbsup', 'zani_panic'] as const;
const SHOREKEEPER_EMOTE_FILES = ['shorekeeper_starry', 'shorekeeper_tea', 'shorekeeper_pout', 'shorekeeper_dizzy', 'shorekeeper_starry', 'shorekeeper_dizzy'] as const;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      // Pre-decode ALL bitmaps (sprites, emotes, echoes, weapons, skins!) during init to avoid mid-game hitching!
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore decode errors on already-decoded or fallback images
        }
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

let cachedPromise: Promise<LoadedAssets> | null = null;

export function getSpriteUrl(char: 'phoebe' | 'phrolova', view: FacingView): string {
  return `./assets/sprites/${char}_${view}.png`;
}

export function getEmoteUrl(char: CharacterId, idx: EmoteIndex): string {
  if (char === 'zani') return `./assets/emotes/${ZANI_EMOTE_FILES[idx]}.png`;
  if (char === 'shorekeeper') return `./assets/emotes/${SHOREKEEPER_EMOTE_FILES[idx]}.png`;
  return `./assets/emotes/${char}_${idx}.png`;
}

export function getEchoUrl(id: EchoId): string {
  return `./assets/echoes/${id}.png`;
}

export function getBossPortraitUrl(id: 'lorelei' | 'crownless' | 'jue'): string {
  return `./assets/portraits/boss_${id}.png`;
}

export function getWeaponUrl(id: WeaponId): string {
  return `./assets/weapons/${id}.png`;
}

export function getSkinUrl(id: SkinId): string {
  if (id.startsWith('zani_') || id.startsWith('shorekeeper_')) {
    return `./assets/portraits/${id}.png`;
  }
  return `./assets/skins/${id}.png`;
}

export function loadGameAssets(): Promise<LoadedAssets> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    const [pf, ps, pb, rf, rs, rb] = await Promise.all([
      loadImage(getSpriteUrl('phoebe', 'front')),
      loadImage(getSpriteUrl('phoebe', 'side')),
      loadImage(getSpriteUrl('phoebe', 'back')),
      loadImage(getSpriteUrl('phrolova', 'front')),
      loadImage(getSpriteUrl('phrolova', 'side')),
      loadImage(getSpriteUrl('phrolova', 'back')),
    ]);

    const [phoebeEmoteImgs, phrolovaEmoteImgs, zaniEmoteImgs, skEmoteImgs] = await Promise.all([
      Promise.all(([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('phoebe', i)))),
      Promise.all(([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('phrolova', i)))),
      Promise.all(([0, 1, 2, 3] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('zani', i)))),
      Promise.all(([0, 1, 2, 3] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('shorekeeper', i)))),
    ]);

    const [echoEntries, weaponEntries, skinEntries] = await Promise.all([
      Promise.all(ECHO_IDS.map(async (id) => [id, await loadImage(getEchoUrl(id))] as const)),
      Promise.all(WEAPON_IDS.map(async (id) => [id, await loadImage(getWeaponUrl(id))] as const)),
      Promise.all(SKIN_IDS.map(async (id) => [id, await loadImage(getSkinUrl(id))] as const)),
    ]);

    let cover: HTMLImageElement | null = null;
    try {
      cover = await loadImage('./assets/cover.jpg');
    } catch {
      cover = null;
    }

    return {
      sprites: {
        phoebe: { front: pf, side: ps, back: pb },
        phrolova: { front: rf, side: rs, back: rb },
      },
      emotes: {
        phoebe: {
          0: phoebeEmoteImgs[0], 1: phoebeEmoteImgs[1], 2: phoebeEmoteImgs[2],
          3: phoebeEmoteImgs[3], 4: phoebeEmoteImgs[4], 5: phoebeEmoteImgs[5],
        },
        phrolova: {
          0: phrolovaEmoteImgs[0], 1: phrolovaEmoteImgs[1], 2: phrolovaEmoteImgs[2],
          3: phrolovaEmoteImgs[3], 4: phrolovaEmoteImgs[4], 5: phrolovaEmoteImgs[5],
        },
        zani: {
          0: zaniEmoteImgs[0], 1: zaniEmoteImgs[1], 2: zaniEmoteImgs[2],
          3: zaniEmoteImgs[3], 4: zaniEmoteImgs[3], 5: zaniEmoteImgs[2],
        },
        shorekeeper: {
          0: skEmoteImgs[0], 1: skEmoteImgs[1], 2: skEmoteImgs[2],
          3: skEmoteImgs[3], 4: skEmoteImgs[0], 5: skEmoteImgs[3],
        },
      },
      echoes: Object.fromEntries(echoEntries) as Record<EchoId, HTMLImageElement>,
      weapons: Object.fromEntries(weaponEntries) as Record<WeaponId, HTMLImageElement>,
      skins: Object.fromEntries(skinEntries) as Record<SkinId, HTMLImageElement>,
      cover,
    };
  })();
  return cachedPromise;
}
