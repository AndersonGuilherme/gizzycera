// Drawings already turned into images, by key: one bake per page (each render tab) for the whole video.
const BAKED = new Map<string, Promise<string>>();

/** The box a drawing is baked into (px), and how much sharper than that the image is (a camera may zoom in on it). */
export type BakeSize = Readonly<{ width: number; height: number; scale: number }>;

// The SVG drawn once into a canvas (its filters run here, once), kept as a PNG.
async function baked(markup: string, size: BakeSize): Promise<string> {
  const source = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.ceil(size.width * size.scale), Math.ceil(size.height * size.scale)];
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(source);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (png === null) throw new Error('Gizzycera: a crayon layer did not bake');
  return URL.createObjectURL(png);
}

/** The image URL of a drawing whose markup `markup()` gives, baked once per `key`; a bake that failed is tried again next time. */
export function bakedImage(key: string, markup: () => string, size: BakeSize): Promise<string> {
  const known = BAKED.get(key) ?? baked(markup(), size).catch((error: unknown) => {
    BAKED.delete(key);
    throw error;
  });
  BAKED.set(key, known);
  return known;
}

// The URLs whose bake finished, so a frame drawn later shows the image at once, without holding the render.
const SETTLED = new Map<string, string>();

/** The image of `key` when it is already baked. */
export const bakedNow = (key: string): string | undefined => SETTLED.get(key);

/** Bakes `key` (once) and remembers its URL for the frames after. */
export const bake = (key: string, markup: () => string, size: BakeSize): Promise<string> =>
  bakedImage(key, markup, size).then((url) => {
    SETTLED.set(key, url);
    return url;
  });
