import type { CharacterId, EchoId, EmoteIndex, FacingView } from '../game/types';

export interface LoadedAssets {
  sprites: Record<CharacterId, Record<FacingView, HTMLImageElement>>;
  emotes: Record<CharacterId, Record<EmoteIndex, HTMLImageElement>>;
  echoes: Record<EchoId, HTMLImageElement>;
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
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

let cachedPromise: Promise<LoadedAssets> | null = null;

export function getSpriteUrl(char: CharacterId, view: FacingView): string {
  return `./assets/sprites/${char}_${view}.png`;
}

export function getEmoteUrl(char: CharacterId, idx: EmoteIndex): string {
  return `./assets/emotes/${char}_${idx}.png`;
}

export function getEchoUrl(id: EchoId): string {
  return `./assets/echoes/${id}.png`;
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

    const phoebeEmoteImgs = await Promise.all(
      ([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('phoebe', i)))
    );
    const phrolovaEmoteImgs = await Promise.all(
      ([0, 1, 2, 3, 4, 5] as EmoteIndex[]).map((i) => loadImage(getEmoteUrl('phrolova', i)))
    );

    const echoEntries = await Promise.all(
      ECHO_IDS.map(async (id) => [id, await loadImage(getEchoUrl(id))] as const)
    );
    const echoes = Object.fromEntries(echoEntries) as Record<EchoId, HTMLImageElement>;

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
      },
      echoes,
      cover,
    };
  })();
  return cachedPromise;
}
