import type { Rectangle } from '../layout/Box.ts';
import type { Backdrop } from '../scenario/BackdropLayout.ts';
import { ElementPlacement } from '../stage/ElementPlacement.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { SeededNoise } from '../values/SeededNoise.ts';
import { CROWD_LIMITS, CROWD_PRESET_FACTS, DEFAULT_CROWD_DENSITY, type CrowdJson, type CrowdPresetFacts } from './CrowdPresets.ts';

/**
 * One extra in the crowd, in video pixels: `x` and `feet` (where it stands), `height` (standing), `seated` on a seat,
 * `back` when we see the back of its head, `side` (which way its asymmetries go), `variant` (0–1, picks its colours and
 * hair), `phase` (0–1, shifts its cycles) and `row` (0 is the back row).
 */
export type CrowdFigure = Readonly<{
  x: number; feet: number; height: number; seated: boolean; back: boolean; side: -1 | 1; variant: number; phase: number; row: number;
}>;

/** Where the crowd goes: the background's plan, the frame and the boxes no head may meet (the HUD, the big text). */
export type CrowdPlace = Readonly<{ backdrop: Backdrop; aspect: AspectRatio; keepClear: readonly Rectangle[] }>;

type Slot = Readonly<{ row: number; rows: number; index: number; count: number; order: number }>;

// The front row stands this share of the way from the horizon to the cast's ground line (the back row on the horizon):
// far enough behind the cast to read as people in the back, not as cast.
const DEPTH = 0.35;
// The side margins of the rows (frame share), and how far a figure strays from the middle of its place (place share).
const MARGIN = 0.04;
const JITTER = 0.4;
// The head box: half its width and its height, and the jump above the standing height, all in shares of the height.
const HEAD = { half: 0.27, height: 0.42, jump: 0.08 } as const;
// Noise indexes per place: its stray, its size, its look, its phase, its side, and its turn to come in.
const NOISES = 6;

function slotsOf(facts: CrowdPresetFacts, aspect: AspectRatio): Slot[] {
  const counts = aspect.vertical() ? facts.rows.tall : facts.rows.wide;
  const rows = counts.map((count, row) => Array.from({ length: count }, (_empty, index) => ({ row, rows: counts.length, index, count })));
  return rows.flat().map((slot, order) => ({ ...slot, order }));
}

// The places that come in: as many as the density asks, in a seeded order (a denser crowd keeps the same people).
function chosen(slots: readonly Slot[], density: number, noise: SeededNoise): Slot[] {
  const turn = (slot: Slot) => noise.fraction(slot.order * NOISES + 5);
  const count = Math.round(Math.min(1, Math.max(0, density)) * slots.length);
  return [...slots].sort((one, other) => turn(one) - turn(other)).slice(0, count);
}

function figureOf(slot: Slot, noise: SeededNoise, place: CrowdPlace & Readonly<{ facts: CrowdPresetFacts }>): CrowdFigure {
  const [stray, size, variant, phase, side] = [0, 1, 2, 3, 4].map((index) => noise.fraction(slot.order * NOISES + index)) as [number, number, number, number, number];
  const { backdrop, aspect, facts } = place;
  const depth = slot.rows === 1 ? 1 : slot.row / (slot.rows - 1);
  const scale = CROWD_LIMITS.minScale + (CROWD_LIMITS.maxScale - CROWD_LIMITS.minScale) * (0.75 * depth + 0.25 * size);
  const inner = aspect.width() * (1 - 2 * MARGIN);
  const x = aspect.width() * MARGIN + (inner * (slot.index + 0.5 + (stray - 0.5) * JITTER)) / slot.count;
  const feet = backdrop.horizon + depth * DEPTH * (backdrop.ground - backdrop.horizon);
  const height = scale * ElementPlacement.characterHeight(aspect);
  return { x, feet, height, seated: facts.seated, back: facts.back, side: side < 0.5 ? -1 : 1, variant, phase, row: slot.row };
}

/** The box a figure's head may take, raised arms and jumps included: what must stay clear of the HUD and the big text. */
export function crowdHeadBox(figure: CrowdFigure): Rectangle {
  const half = figure.height * HEAD.half;
  const top = figure.feet - figure.height * (1 + HEAD.jump);
  return { x: figure.x - half, y: top, width: 2 * half, height: figure.height * (HEAD.height + HEAD.jump) };
}

const meets = (one: Rectangle, other: Rectangle): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

/**
 * The crowd's figures, back row first: the back row small on the horizon, the front row larger but still behind the
 * cast's ground line. Fewer per row in 9:16; a figure whose head would meet a keep-clear box stays home. The mood never
 * changes the layout, so a mood change moves nobody.
 */
export function crowdLayout(crowd: CrowdJson, place: CrowdPlace): readonly CrowdFigure[] {
  const facts = CROWD_PRESET_FACTS[crowd.preset];
  const noise = SeededNoise.for(crowd.seed ?? `crowd/${crowd.preset}`);
  const slots = chosen(slotsOf(facts, place.aspect), crowd.density ?? DEFAULT_CROWD_DENSITY, noise);
  const figures = slots.map((slot) => figureOf(slot, noise, { ...place, facts }));
  const clear = figures.filter((figure) => !place.keepClear.some((box) => meets(crowdHeadBox(figure), box)));
  return clear.sort((one, other) => one.row - other.row || one.x - other.x);
}
