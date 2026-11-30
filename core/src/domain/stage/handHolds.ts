import { sided, type ArmSide } from '../character/BodyAnchors.ts';
import type { Point } from '../script/SceneElements.ts';
import { isPosition, type MoveJson, type PathKind } from '../script/StageElements.ts';
import type { FigureBody } from './contactBodies.ts';
import type { HandHold, StageScene } from './elementList.ts';
import { exitX } from './pathShapes.ts';
import { onScreen } from './screenMargin.ts';
import type { MoveSpec } from './stageFlight.ts';
import { currentPlace, shareOf } from './stagePlaces.ts';

type Pair = readonly [string, string];

/** Whether a bond holds the two hands of `pair` (either way round). */
export const holdsPair = (bond: HandHold, pair: Pair): boolean => bond.includes(pair[0]) && bond.includes(pair[1]) && pair[0] !== pair[1];

const heldNow = (stage: StageScene): readonly HandHold[] => stage.bonds ?? [];

/**
 * The hands held once `pair` takes hands: a pair already holding them, or one of whom holds someone else's (a chain,
 * which the check reports), leaves them as they are; the first bond is kept.
 */
export function heldWith(stage: StageScene, pair: Pair): HandHold[] {
  const bonds = [...heldNow(stage)];
  return bonds.some((bond) => bond.some((id) => pair.includes(id))) ? bonds : [...bonds, pair];
}

/** The hands still held once the scene is `scene`: one who left lets go. */
export const heldOnStage = (stage: StageScene, scene: StageScene['scene']): HandHold[] =>
  heldNow(stage).filter((bond) => bond.every((id) => scene.characters.some(({ character }) => character === id)));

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

type Copy = (move: MoveJson, way: Readonly<{ offset: number; stage: StageScene }>) => MoveJson;
const asItIs: Copy = (move) => move;
const shifted: Copy = (move, { offset }) => ({ ...move, points: move.points?.map((point) => ({ x: onScreen(point.x + offset), y: point.y })) });

/** An entrance to where its mover goes, moved by the partner's offset (frame widths, kept on screen): side by side. */
const besideTo: Copy = (move, { offset, stage }) => {
  const place = move.to === undefined || typeof move.to === 'object' || isPosition(move.to) ? move.to : currentPlace(stage, move.to);
  if (place === undefined) return move;
  const at = shareOf(stage, place);
  return { ...move, to: { x: onScreen(at.x + offset), y: at.y } };
};
// How a partner's move is copied: a walk along points or an entrance keeps the partner's offset (on screen), an exit the same
// way (planned to leave together); an arc, a fall, a bounce or a fly-across is not copied (the check reports it).
const COPIES: Readonly<Partial<Record<PathKind, Copy>>> = {
  points: shifted, 'enter-left': besideTo, 'enter-right': besideTo, 'exit-left': asItIs, 'exit-right': asItIs,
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
    return offset === undefined ? [] : [{ ...copy(move, { offset, stage }), who: partner }];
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

/** How a pair's specs keep step (px): the exits all go as far, past the edge; the entrances all come as far, from it. */
type Step = (specs: readonly MoveSpec[], edge: number) => MoveSpec[];

/** Exits all as long as the one farthest from the edge needs, each from where it is. */
const leaving = (side: -1 | 1): Step => (specs, edge) => {
  const way = Math.max(...specs.map(({ from }) => side * (edge - from!.x)));
  return specs.map((spec) => ({ ...spec, to: { x: spec.from!.x + side * way, y: spec.from!.y } }));
};

/** Entrances all as long as the one going farthest in needs, each starting that far back from where it goes. */
const entering = (side: -1 | 1): Step => (specs, edge) => {
  const ends = specs.map((spec) => (spec.to ?? spec.from!).x);
  const way = Math.max(...ends.map((x) => side * (edge - x)));
  return specs.map((spec, index) => ({ ...spec, edge: ends[index]! + side * way }));
};

const STEPS: Readonly<Partial<Record<PathKind, readonly [-1 | 1, Step]>>> = {
  'exit-left': [-1, leaving(-1)], 'exit-right': [1, leaving(1)], 'enter-left': [-1, entering(-1)], 'enter-right': [1, entering(1)],
};

/**
 * A pair's exits or entrances (a mover's and its partners' copies, px), all as long as the farthest one needs: they keep
 * their offsets and go in step, side by side. Any other moves, as they are.
 */
export function inStep(specs: readonly MoveSpec[], width: number): MoveSpec[] {
  const step = STEPS[specs[0]?.path ?? 'points'];
  if (step === undefined || specs.length < 2 || specs.some(({ from }) => from === undefined)) return [...specs];
  return step[1](specs, exitX(step[0], width));
}
