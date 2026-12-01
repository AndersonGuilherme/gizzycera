import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import type { ScenarioScene } from '../script/Scene.ts';
import type { BigText } from '../script/SceneElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { Frame } from '../values/Time.ts';
import { HudLayout } from './HudLayout.ts';
import { Placement } from './Placement.ts';
import { Stance } from './Stance.ts';

/** Where the big text goes, at which size and in which lines; `boxes()` is what the `check` sees. */
export type BigTextDrawing = Readonly<{ rectangle: Rectangle; fit: Fit; font: Font; boxes: () => Boxes }>;

// `middle`: `y` is where the middle of the text goes (a centred text), not its top. `centred`: a place of `align: center`.
type Slot = Omit<Rectangle, 'height'> & Readonly<{ font: Font; middle?: boolean; centred?: boolean }>;
type Place = Readonly<{ rectangle: Rectangle; font: Font; fit: Fit; centred?: boolean }>;

const display = (size: number, maximumLines: number): Font => Font.of({ family: 'display', size, lineHeight: 1.05, maximumLines });
const [SHORT, TALL, WIDE] = [display(120, 2), display(120, 3), display(140, 2)];
const WIDE_TALL = display(140, 3);

// The places, in order of preference; each box is as tall as the lines the text takes. 9:16 → at the top of the safe
// area (y 250, above the heads that `Placement` keeps below: two lines, or three when two are not enough), else under
// the HUD (y 420, the same), else over the bodies under the heads (y 1060, two lines, above the caption).
// 16:9 → y 260 on the left (the default), else on the right, else in a narrower column on either side, else over the
// bodies under the heads (y 552–846, above the caption).
const VERTICAL: readonly Slot[] = [
  { x: 86, y: 250, width: 908, font: SHORT }, { x: 86, y: 250, width: 908, font: TALL }, { x: 86, y: 420, width: 908, font: SHORT },
  { x: 86, y: 420, width: 908, font: TALL }, { x: 86, y: 1060, width: 908, font: SHORT },
];
const HORIZONTAL: readonly Slot[] = [
  { x: 96, y: 260, width: 1080, font: WIDE }, { x: 744, y: 260, width: 1080, font: WIDE }, { x: 96, y: 260, width: 680, font: WIDE_TALL },
  { x: 1144, y: 260, width: 680, font: WIDE_TALL }, { x: 96, y: 552, width: 1728, font: WIDE },
];
// A centred text, across the whole safe width. `center`: in 16:9 its middle on the middle of the frame; in 9:16 at the
// top of the safe area (the middle of a tall frame is the busiest stretch of a scene). `center-low`: in 16:9 on one line
// low in the frame, over a room's floor and above the caption; in 9:16 as `center`. Where a head is in the way, the text
// takes the usual places after these.
const LINE = display(110, 1);
const CENTERED_VERTICAL: readonly Slot[] = [
  { x: 86, y: 250, width: 908, font: SHORT, centred: true }, { x: 86, y: 250, width: 908, font: TALL, centred: true },
];
const CENTERED_HORIZONTAL: readonly Slot[] = [
  { x: 96, y: 540, width: 1728, font: WIDE, middle: true, centred: true },
  { x: 96, y: 540, width: 1728, font: WIDE_TALL, middle: true, centred: true },
];
const LOW_HORIZONTAL: readonly Slot[] = [{ x: 96, y: 810, width: 1728, font: LINE, middle: true, centred: true }, ...CENTERED_HORIZONTAL];
type Aligned = Readonly<{ vertical: readonly Slot[]; horizontal: readonly Slot[] }>;
const ALIGNED: Readonly<Record<NonNullable<BigText['align']>, Aligned>> = {
  center: { vertical: CENTERED_VERTICAL, horizontal: CENTERED_HORIZONTAL },
  'center-low': { vertical: CENTERED_VERTICAL, horizontal: LOW_HORIZONTAL },
};

function slotsFor(bigText: BigText, aspect: AspectRatio): readonly Slot[] {
  const usual = aspect.vertical() ? VERTICAL : HORIZONTAL;
  const aligned = bigText.align && ALIGNED[bigText.align];
  if (!aligned) return usual;
  return [...(aspect.vertical() ? aligned.vertical : aligned.horizontal), ...usual];
}

function placeOf(slot: Slot, text: string): Place {
  // Fitted narrower than the box by the pop overshoot, so the peak of the entrance still stays inside it.
  const fit = TextFit.measure(text, slot.font, slot.width / Entrance.peakScale());
  const lines = Math.min(fit.lines.length, slot.font.maximumLines());
  const height = Math.ceil(lines * fit.size * slot.font.lineHeight());
  const y = slot.middle ? Math.round(slot.y - height / 2) : slot.y;
  return { rectangle: { x: slot.x, y, width: slot.width, height }, font: slot.font, fit, centred: slot.centred };
}

/** What the big text keeps clear of: other `texts` (the HUD: covering them is an error) and `heads` (a warning). */
export type Obstacles = Readonly<{ texts?: Boxes; heads?: Boxes }>;

const isClearOf = (boxes: Boxes | undefined) => (place: Place): boolean => !boxes || boxes.overlapping(Box.of('destaque', place.rectangle)).length === 0;

// The first place where the text fits clear of the texts and the heads; else clear of the texts only, the usual first
// corner before a centred place (the `check` warns about the head it covers); else the first where it fits; else the
// first place (the `check` says it does not fit).
function chosen(places: readonly Place[], obstacles: Obstacles): Place {
  const fitting = places.filter((place) => place.fit.fits).filter(isClearOf(obstacles.texts));
  const covering = fitting.find((place) => !place.centred) ?? fitting[0];
  return fitting.find(isClearOf(obstacles.heads)) ?? covering ?? places.find((place) => place.fit.fits) ?? places[0]!;
}

export class BigTextLayout {
  static for(bigText: BigText, aspect: AspectRatio, obstacles: Obstacles = {}): BigTextDrawing {
    const { rectangle, font, fit } = chosen(slotsFor(bigText, aspect).map((slot) => placeOf(slot, bigText.text)), obstacles);
    return { rectangle, fit, font, boxes: () => Boxes.of([Box.withText('destaque', rectangle, { text: bigText.text, font })]) };
  }

  /** The big text of a scenario, clear of its HUD and of the heads of its characters on their spots (the shared rig frame). */
  static inScene(scene: ScenarioScene & Readonly<{ highlight: BigText }>, aspect: AspectRatio): BigTextDrawing {
    const heads = Placement.for(scene.characters, aspect, scene.together).map((spot) => Stance.standard().headBoxFor(spot));
    const hud = scene.hud ? HudLayout.for(scene.hud, aspect).boxes() : Boxes.empty();
    return BigTextLayout.for(scene.highlight, aspect, { texts: hud, heads: Boxes.of(heads) });
  }
}

/** How the text looks in a frame of its entrance: `y` in pixels (positive = below its place). */
export type EntranceStep = Readonly<{ scale: number; y: number; opacity: number }>;
type Curve = (frame: number) => EntranceStep;

const progress = (frame: number, frames: number): number => Math.max(0, Math.min(1, frame / frames));
// The overshoot of "ease out back": goes a little past 1 and settles.
const OVERSHOOT = 1.70158;
const easeOutBack = (fraction: number): number => 1 + (OVERSHOOT + 1) * (fraction - 1) ** 3 + OVERSHOOT * (fraction - 1) ** 2;
const easeOutCubic = (fraction: number): number => 1 - (1 - fraction) ** 3;
const RISE_IN_PIXELS = 80;
// Every entrance has settled by then.
const ENTRANCE_FRAMES = 30;

const CURVES: ReadonlyMap<string, Curve> = new Map<string, Curve>([
  ['pop', (frame) => ({ scale: 0.6 + 0.4 * easeOutBack(progress(frame, 10)), y: 0, opacity: progress(frame, 5) })],
  ['rise', (frame) => ({ scale: 1, y: RISE_IN_PIXELS * (1 - easeOutCubic(progress(frame, 14))), opacity: progress(frame, 8) })],
]);

/** The entrance of the big text: `pop` (grows with a small bounce, the default) or `rise` (comes up from below). */
export class Entrance {
  readonly #curve: Curve;

  private constructor(curve: Curve) {
    this.#curve = curve;
  }

  static of(kind: BigText['entrance']): Entrance {
    return new Entrance(CURVES.get(kind ?? 'pop') ?? CURVES.get('pop')!);
  }

  /** The largest scale any entrance reaches (the pop overshoot): the layout leaves room for it. */
  static peakScale(): number {
    const frames = Array.from({ length: ENTRANCE_FRAMES }, (_empty, frame) => frame);
    return Math.max(...[...CURVES.values()].flatMap((curve) => frames.map((frame) => curve(frame).scale)));
  }

  /** `frame` counted from the start of the scene. */
  at(frame: Frame): EntranceStep {
    return this.#curve(frame.value());
  }
}
