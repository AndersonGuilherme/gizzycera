import { DomainError } from '../DomainError.ts';
import type { CharacterInScene, NAMED_POSITIONS, Pair } from '../script/Scene.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/** Feet at (`x`, `y`) in video pixels; `height` of the rig's whole SVG; `side` 1 faces the right of the screen. */
export type Spot = Readonly<{ character: string; x: number; y: number; height: number; side: -1 | 1 }>;

type Named = (typeof NAMED_POSITIONS)[number];
// Fractions of the frame: `height` and `ground` of the frame height, `x` of its width.
type Size = Readonly<{ height: number; x: Readonly<Record<Named, number>> }>;
// `paired`: where two interacting characters stand side by side on the ground row (`x` from left to right); absent: as any two.
type Paired = Readonly<{ height: number; x: readonly [number, number] }>;
type Arrangement = Readonly<{
  limit: number; ground: number; sizes: readonly Size[]; behind: Readonly<{ scale: number; lift: number }>; paired?: Paired;
}>;

// The feet rest a little above the caption (9:16 story y 1330; 16:9 lesson y 846, story y 898), so it covers neither legs
// nor heads, and the heads stay under the big text (`BigTextLayout`).
// 9:16: one character large in the middle, or two with the second smaller and behind (the narrow frame has no room side by side),
// unless the two interact: then both stand smaller on the ground row, so both heads clear each other and the big text.
const VERTICAL: Arrangement = {
  limit: 2,
  ground: 0.685,
  sizes: [
    { height: 0.37, x: { left: 0.4, center: 0.5, right: 0.6 } },
    { height: 0.32, x: { left: 0.34, center: 0.5, right: 0.66 } },
  ],
  behind: { scale: 0.8, lift: 0.035 },
  paired: { height: 0.3, x: [0.3, 0.7] },
};
// 16:9: up to three side by side, the same size, a little smaller as more come in.
const HORIZONTAL: Arrangement = {
  limit: 3,
  ground: 0.76,
  sizes: [
    { height: 0.64, x: { left: 0.3, center: 0.5, right: 0.7 } },
    { height: 0.6, x: { left: 0.28, center: 0.5, right: 0.72 } },
    { height: 0.55, x: { left: 0.22, center: 0.5, right: 0.78 } },
  ],
  behind: { scale: 1, lift: 0 },
};
const DIRECTION_SIDES: Readonly<Record<string, -1 | 1>> = { left: -1, right: 1 };

const arrangementOf = (aspect: AspectRatio): Arrangement => (aspect.vertical() ? VERTICAL : HORIZONTAL);

function rejectCrowd(count: number, aspect: AspectRatio): void {
  const { limit } = arrangementOf(aspect);
  if (count <= limit) return;
  throw new DomainError(`no máximo ${limit} personagens em ${aspect.text()} (a cena tem ${count}); divida a cena ou use 16:9`);
}

function feetOf(character: CharacterInScene, size: Size, aspect: AspectRatio): { x: number; y: number } {
  const ground = Placement.groundOf(aspect);
  if (typeof character.position === 'string') return { x: size.x[character.position] * aspect.width(), y: ground };
  return { x: character.position.x * aspect.width(), y: character.position.y * aspect.height() };
}

// Every named place of a pair's member: its own side of the pair.
const pairedSize = (paired: Paired, rank: number): Size => {
  const x = paired.x[rank]!;
  return { height: paired.height, x: { left: x, center: x, right: x } };
};

// Exactly the two characters on stage are one of the pairs.
function formsPair(characters: readonly CharacterInScene[], together: readonly Pair[]): boolean {
  const ids = characters.map(({ character }) => character);
  return ids.length === 2 && together.some((pair) => ids.every((id) => pair.includes(id)));
}

function sideOf(character: CharacterInScene, x: number, aspect: AspectRatio): -1 | 1 {
  const told = DIRECTION_SIDES[character.direction ?? 'front'];
  if (told) return told;
  return x <= aspect.width() / 2 ? 1 : -1;
}

/** Where each character stands, by aspect ratio; the list goes from back to front (drawing order). */
export class Placement {
  /** `together`: the scene's interacting pairs; in 9:16 a pair of the two on stage stands side by side. */
  static for(characters: readonly CharacterInScene[], aspect: AspectRatio, together: readonly Pair[] = []): Spot[] {
    rejectCrowd(characters.length, aspect);
    const { paired } = arrangementOf(aspect);
    if (paired && formsPair(characters, together)) return Placement.#paired(characters, paired, aspect);
    const spots = characters.map((character, index) => Placement.#spot(character, { index, count: characters.length }, aspect));
    return spots.sort((first, second) => first.y - second.y);
  }

  /** How many characters fit on stage in this aspect ratio. */
  static limitOf(aspect: AspectRatio): number {
    return arrangementOf(aspect).limit;
  }

  /** The floor line, in video pixels, where the feet rest and the backgrounds draw their floor. */
  static groundOf(aspect: AspectRatio): number {
    return arrangementOf(aspect).ground * aspect.height();
  }

  /** The spot height of one character alone on stage: what a prop or an extra scales from. */
  static soloHeightOf(aspect: AspectRatio): number {
    return arrangementOf(aspect).sizes[0]!.height * aspect.height();
  }

  // A named place becomes the pair's left or right one (the one more to the left as the scene places them takes the left);
  // a point (where a move left someone) stays where it is. The scene's order is the drawing order.
  static #paired(characters: readonly CharacterInScene[], paired: Paired, aspect: AspectRatio): Spot[] {
    const [first, second] = characters.map((character) => feetOf(character, arrangementOf(aspect).sizes[1]!, aspect).x);
    const ranks = first! <= second! ? [0, 1] : [1, 0];
    return characters.map((character, index) => {
      const feet = feetOf(character, pairedSize(paired, ranks[index]!), aspect);
      const height = paired.height * aspect.height() * (character.scale ?? 1);
      return { character: character.character, x: feet.x, y: feet.y, height, side: sideOf(character, feet.x, aspect) };
    });
  }

  static #spot(character: CharacterInScene, order: { index: number; count: number }, aspect: AspectRatio): Spot {
    const { sizes, behind } = arrangementOf(aspect);
    const size = sizes[order.count - 1] ?? sizes[0]!;
    const back = order.index > 0 ? behind : { scale: 1, lift: 0 };
    const feet = feetOf(character, size, aspect);
    const height = size.height * aspect.height() * back.scale * (character.scale ?? 1);
    const y = feet.y - back.lift * aspect.height();
    return { character: character.character, x: feet.x, y, height, side: sideOf(character, feet.x, aspect) };
  }
}
