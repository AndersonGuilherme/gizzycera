import { SKIN_TONES, SkinTone } from '../../../../domain/character/SkinTone.ts';
import { SeededNoise } from '../../../../domain/values/SeededNoise.ts';

/** How many hair shapes an extra may have (short, bob, two puffs, ponytail, curls). */
export const CROWD_HAIR_SHAPES = 5;

/** A period garment: a tunic to the `knee` (over hose) or to the `ankle` (a habit), and a `cape` colour over it. */
export type CrowdDress = Readonly<{ tunic: 'knee' | 'ankle'; cape?: string }>;

/**
 * An extra's colours: shirt (or tunic), pants (or hose), skin (with its shade and line), hair and hair shape (0 …
 * CROWD_HAIR_SHAPES − 1, or a period shape). A period look adds its `dress`, the `cover` of a hood or a veil, the
 * `sleeve` colour of arms under a cape, and the `crown` seen from behind (a hood's or a veil's); none for today's clothes.
 */
export type CrowdColors = Readonly<{
  shirt: string; pants: string; skin: string; skinShade: string; line: string; hair: string; hairShape: number;
  dress?: CrowdDress; cover?: string; sleeve?: string; crown?: string;
}>;

// The warm, muted Gizzy palette, a little softer than the cast's colours so the extras stay in the background.
const SHIRTS = ['#d9785b', '#e2b24a', '#6f9bb8', '#7fae7a', '#b884b8', '#e39a9a', '#5f8f8c', '#c9a27c'] as const;
const PANTS = ['#4a5a7a', '#6b5a4a', '#5a6b5a', '#7a6a8a'] as const;
const HAIR = ['#3a2a20', '#241c1c', '#8a5a33', '#d9b26a'] as const;

const pick = <T>(list: readonly T[], share: number): T => list[Math.floor(share * list.length)]!;

/** The look of an extra from its variant (0–1): the same variant always gives the same look; only human skin tones. */
export function crowdColors(variant: number): CrowdColors {
  const noise = SeededNoise.for(`crowd/${variant.toFixed(6)}`);
  const skin = SkinTone.colors(pick(SKIN_TONES, noise.fraction(1)));
  return {
    shirt: pick(SHIRTS, noise.fraction(0)), pants: pick(PANTS, noise.fraction(4)),
    skin: skin.base, skinShade: skin.shade, line: skin.line,
    hair: pick(HAIR, noise.fraction(2)), hairShape: Math.floor(noise.fraction(3) * CROWD_HAIR_SHAPES),
  };
}
