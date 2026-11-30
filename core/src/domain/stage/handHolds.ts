import { sided, type ArmSide } from '../character/BodyAnchors.ts';
import type { Point } from '../script/SceneElements.ts';
import type { MoveJson, PathKind } from '../script/StageElements.ts';
import type { FigureBody } from './contactBodies.ts';
import type { HandHold, StageScene } from './elementList.ts';
import { currentPlace, shareOf } from './stagePlaces.ts';

type Pair = readonly [string, string];

/** Whether a bond holds the two hands of `pair` (either way round). */
export const holdsPair = (bond: HandHold, pair: Pair): boolean => bond.includes(pair[0]) && bond.includes(pair[1]) && pair[0] !== pair[1];

const heldNow = (stage: StageScene): readonly HandHold[] => stage.bonds ?? [];

/** The hands held once `pair` takes hands (a pair already holding them: the same). */
export function heldWith(stage: StageScene, pair: Pair): HandHold[] {
  const bonds = [...heldNow(stage)];
  return bonds.some((bond) => holdsPair(bond, pair)) ? bonds : [...bonds, pair];
}

/** The hands held once `pair` lets go. */
export const heldWithout = (stage: StageScene, pair: Pair): HandHold[] => heldNow(stage).filter((bond) => !holdsPair(bond, pair));

/** The hands held once `pair` hugs: each lets go of anyone else's hand. */
export const heldAfterHug = (stage: StageScene, pair: Pair): HandHold[] =>
  heldNow(stage).filter((bond) => holdsPair(bond, pair) || !bond.some((id) => pair.includes(id)));

/** The one `who` holds hands with in a bond; none when it is not in it. */
function partnerIn(bond: HandHold, who: string): string | undefined {
  if (bond[0] === who) return bond[1];
  return bond[1] === who ? bond[0] : undefined;
}

type Copy = (move: MoveJson, offset: number) => MoveJson;
const asItIs: Copy = (move) => move;
const shifted: Copy = (move, offset) => ({ ...move, points: move.points?.map((point) => ({ x: point.x + offset, y: point.y })) });
// How a partner's move is copied: a walk along points keeps the partner's offset, an entrance or an exit takes the same
// path; an arc, a fall, a bounce or a fly-across is not copied (the check reports it).
const COPIES: Readonly<Partial<Record<PathKind, Copy>>> = {
  points: shifted, 'enter-left': asItIs, 'enter-right': asItIs, 'exit-left': asItIs, 'exit-right': asItIs,
};

/** How far (frame widths) `partner` stands right of `who` now; none when either has no place. */
function offsetOf(stage: StageScene, who: string, partner: string): number | undefined {
  const [own, theirs] = [currentPlace(stage, who), currentPlace(stage, partner)];
  return own === undefined || theirs === undefined ? undefined : shareOf(stage, theirs).x - shareOf(stage, own).x;
}

type Moving = Readonly<{ moves: readonly MoveJson[]; bonds: readonly HandHold[]; stage: StageScene }>;

/** The moves `move` adds for the ones holding hands with its mover, side by side; none for a partner with a move in `moves`. */
export function partnerMoves(move: MoveJson, { moves, bonds, stage }: Moving): MoveJson[] {
  const copy = COPIES[move.path];
  if (copy === undefined) return [];
  const moving = new Set(moves.map(({ who }) => who));
  const partners = bonds.flatMap((bond) => partnerIn(bond, move.who) ?? []).filter((partner) => !moving.has(partner));
  return partners.flatMap((partner) => {
    const offset = offsetOf(stage, move.who, partner);
    return offset === undefined ? [] : [{ ...copy(move, offset), who: partner }];
  });
}

/** The moves with each partner's copy right after its mover's (idempotent: a partner that already moves gets none). */
export const withPartnerMoves = (moves: readonly MoveJson[], bonds: readonly HandHold[], stage: StageScene): MoveJson[] =>
  moves.flatMap((move) => [move, ...partnerMoves(move, { moves, bonds, stage })]);

/** The arm of a character at `own` facing `side` on the side of its partner at `partner`: the facing one when it faces it. */
export const nearArm = (own: Point, partner: Point, side: -1 | 1): ArmSide => ((Math.sign(partner.x - own.x) || side) === side ? 'right' : 'left');

const centreOf = (body: FigureBody): number => (body.arms!.left.shoulder.x + body.arms!.right.shoulder.x) / 2;

/** The arm of `body` whose shoulder is nearer `other` (the one it holds hands with). */
function nearSide(body: FigureBody, other: FigureBody): ArmSide {
  const there = centreOf(other);
  return Math.abs(body.arms!.left.shoulder.x - there) < Math.abs(body.arms!.right.shoulder.x - there) ? 'left' : 'right';
}

// The held hands hang this share of the arm under the lower shoulder.
const HOLD_DROP = 0.75;

/** The near hand of `body` in its pose (px; a body without hands: its near shoulder). */
function naturalHand(body: FigureBody, other: FigureBody): Point {
  const side = nearSide(body, other);
  return body.anchor(sided('hand', side)) ?? body.arms![side].shoulder;
}

/**
 * Where two armed characters hold hands (px, as both bodies are given): midway between their near hands as they hang,
 * 0.75 of the arm under the lower shoulder (of the two at one height: under the shorter arm's). The same either way round.
 */
export function holdPoint(first: FigureBody, second: FigureBody): Point {
  const arms = [first.arms![nearSide(first, second)], second.arms![nearSide(second, first)]];
  const lower = [...arms].sort((one, other) => other.shoulder.y - one.shoulder.y || one.length - other.length)[0]!;
  const [mine, theirs] = [naturalHand(first, second), naturalHand(second, first)];
  return { x: (mine.x + theirs.x) / 2, y: lower.shoulder.y + HOLD_DROP * lower.length };
}
