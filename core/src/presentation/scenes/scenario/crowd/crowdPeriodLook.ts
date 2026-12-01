import { SKIN_TONES, SkinTone } from '../../../../domain/character/SkinTone.ts';
import type { CrowdLook } from '../../../../domain/crowd/CrowdPresets.ts';
import { SeededNoise } from '../../../../domain/values/SeededNoise.ts';
import { crowdColors, type CrowdColors } from './crowdLook.ts';

/** The period hair shapes, after the five of today: a hood, a veil and a tonsure. */
export const CROWD_PERIOD_SHAPES = { hood: 5, veil: 6, tonsure: 7 } as const;

// Undyed and earth-dyed wool and linen: umber, madder rust, weld ochre, olive, faded woad, grey; never bright.
const TUNICS = ['#8a6a4a', '#a2643f', '#b08d57', '#6f7450', '#7a5a4f', '#8f8a7a', '#6c7378', '#a9845f'] as const;
const HOSE = ['#5a4a3a', '#6b5a48', '#55513f', '#7a6650'] as const;
const HOODS = ['#6b4f3a', '#7d6a4f', '#5c5a48', '#8a5a3e'] as const;
const HAIR = ['#3a2a20', '#241c1c', '#8a5a33', '#d9b26a'] as const;
const VEIL = '#eee5d1';
// Short, bob and curls as they are; hoods and veils come about as often as the bare heads.
const MEDIEVAL_SHAPES = [0, 1, 4, CROWD_PERIOD_SHAPES.hood, CROWD_PERIOD_SHAPES.hood, CROWD_PERIOD_SHAPES.veil, CROWD_PERIOD_SHAPES.veil] as const;
// The friars' white wool habit and black cape (the preachers of the convent).
const HABIT = '#f1ece0';
const CAPE = '#24212a';

const pick = <T>(list: readonly T[], share: number): T => list[Math.floor(share * list.length)]!;

function skinOf(noise: SeededNoise): Pick<CrowdColors, 'skin' | 'skinShade' | 'line'> {
  const skin = SkinTone.colors(pick(SKIN_TONES, noise.fraction(1)));
  return { skin: skin.base, skinShade: skin.shade, line: skin.line };
}

// A hood is earth-coloured, a veil is pale linen; either is what the back of the head shows.
function coverOf(shape: number, noise: SeededNoise): Pick<CrowdColors, 'cover' | 'crown'> {
  if (shape === CROWD_PERIOD_SHAPES.veil) return { cover: VEIL, crown: VEIL };
  if (shape !== CROWD_PERIOD_SHAPES.hood) return {};
  const hood = pick(HOODS, noise.fraction(5));
  return { cover: hood, crown: hood };
}

// A veiled woman wears a gown to the ankles; the others a tunic to the knee over hose.
function medieval(variant: number): CrowdColors {
  const noise = SeededNoise.for(`crowd/medieval/${variant.toFixed(6)}`);
  const hairShape = pick(MEDIEVAL_SHAPES, noise.fraction(3));
  return {
    shirt: pick(TUNICS, noise.fraction(0)), pants: pick(HOSE, noise.fraction(4)), ...skinOf(noise),
    hair: pick(HAIR, noise.fraction(2)), hairShape, dress: { tunic: hairShape === CROWD_PERIOD_SHAPES.veil ? 'ankle' : 'knee' }, ...coverOf(hairShape, noise),
  };
}

function friars(variant: number): CrowdColors {
  const noise = SeededNoise.for(`crowd/friars/${variant.toFixed(6)}`);
  return {
    shirt: HABIT, pants: CAPE, ...skinOf(noise), hair: pick(HAIR, noise.fraction(2)), hairShape: CROWD_PERIOD_SHAPES.tonsure,
    dress: { tunic: 'ankle', cape: CAPE }, sleeve: CAPE,
  };
}

const LOOKS: Readonly<Record<CrowdLook, (variant: number) => CrowdColors>> = { modern: crowdColors, medieval, friars };

/** The look of an extra in a crowd's look (none: today's clothes), the same for the same variant. */
export const crowdLookColors = (look: CrowdLook | undefined, variant: number): CrowdColors => LOOKS[look ?? 'modern'](variant);
