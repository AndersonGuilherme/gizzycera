import type { Expression } from '../cast/PoseAndExpression.ts';
import type { BodyOffset } from '../character/Body.ts';
import { TOUCH_KINDS, type ContactReaction, type ContactResponse, type TouchKind } from '../script/StageElements.ts';
import type { Point } from '../script/SceneElements.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import { targetBody } from './contactReach.ts';
import type { ContactKind, ContactWindow } from './contactWindows.ts';
import { BODY_PLANS } from './ElementFacts.ts';
import { extraIn } from './elementList.ts';
import type { Postures } from './Postures.ts';
import { FPS } from './stageFlight.ts';
import type { Moment as StageMoment } from './stageLayout.ts';

/**
 * How a touched one reacts this frame: the face it makes (absent: its own; an animal never changes it) and its body's
 * motion on top of its own, `y` in px (negative: up) and `rotation` in degrees on screen (positive: leaning right).
 */
export type BodyResponse = Readonly<{ id: string; expression?: Expression; offset: BodyOffset }>;

/** What a character does when touched, per kind (spec §3): the line's `touch.reaction` replaces either part. */
export const DEFAULT_REACTIONS: Readonly<Record<TouchKind, Required<ContactReaction>>> = {
  tickle: { expression: 'scrunch', body: 'giggle' },
  poke: { expression: 'surprised', body: 'flinch' },
  pat: { expression: 'squint-happy', body: 'none' },
  touch: { expression: 'happy', body: 'none' },
};

/** What an animal does when touched, per kind: the body only (a small bob, a lean away). */
export const ANIMAL_RESPONSES: Readonly<Record<TouchKind, ContactResponse>> = { tickle: 'bob', pat: 'bob', poke: 'lean-away', touch: 'none' };

const STILL: BodyOffset = { y: 0, rotation: 0, scale: 1 };
// W5: a wiggle on a body goes at 2 Hz at most, within 2 % of its height; a lean away turns 4° at most.
const GIGGLE = { hertz: 2, share: 0.02 } as const;
const BOB = { hertz: 1.5, share: 0.02 } as const;
const LEAN = { degrees: 4, seconds: 0.25 } as const;
const EASE_IN_SECONDS = 0.4;

const isTouch = (kind: ContactKind): kind is TouchKind => (TOUCH_KINDS as readonly string[]).includes(kind);

/** The body response a window asks for: its reaction's, else the kind's default (a pair contact: none yet). */
const responseOf = (window: ContactWindow): ContactResponse =>
  window.reaction?.body ?? (isTouch(window.kind) ? DEFAULT_REACTIONS[window.kind].body : 'none');

/** The window's ease: its reach's rise (0.4 s; shorter near the run's end, so the response eases off inside the run). */
const fallOf = (window: ContactWindow): number => window.rise ?? REACH_FRAMES;

const smooth = (share: number): number => {
  const clamped = Math.min(1, Math.max(0, share));
  return clamped * clamped * (3 - 2 * clamped);
};

/** How much of the response shows at `frame`: rising over `rise` seconds from `reached`, falling after `end`. */
function strength(window: ContactWindow, frame: number, rise: number): number {
  const rising = smooth((frame - window.reached) / (rise * FPS));
  const falling = 1 - smooth((frame - window.end) / fallOf(window));
  return Math.min(rising, falling);
}

type Moment = Readonly<{ window: ContactWindow; frame: number; height: number }>;

const wave = ({ hertz, share }: typeof GIGGLE | typeof BOB) => ({ window, frame, height }: Moment): BodyOffset => {
  const since = (frame - window.reached) / FPS;
  return { ...STILL, y: -share * height * strength(window, frame, EASE_IN_SECONDS) * Math.sin(2 * Math.PI * hertz * since) };
};

// Away from the actor: one facing right (on the left) leans the target to the right.
const leanAway = ({ window, frame }: Moment): BodyOffset =>
  ({ ...STILL, rotation: (window.side ?? 1) * LEAN.degrees * strength(window, frame, LEAN.seconds) });

const RESPONSES: Readonly<Record<ContactResponse, (moment: Moment) => BodyOffset>> = {
  giggle: wave(GIGGLE), bob: wave(BOB), flinch: leanAway, 'lean-away': leanAway, none: () => STILL,
};

/**
 * The target's body response `seconds` into the run (run time) to a contact, for a body `height` px tall: still before
 * the hand arrives (`reached`), easing in, held to the line's `end`, easing back off by `end` + 0.4 s. A giggle bobs
 * at 2 Hz and a bob at 1.5 Hz, within 2 % of the height; a flinch or a lean away turns ≤ 4° away from the actor in 0.25 s.
 */
export function responseAt(window: ContactWindow, seconds: number, height: number): BodyOffset {
  const frame = seconds * FPS;
  if (frame < window.reached || frame >= window.end + fallOf(window)) return STILL;
  return RESPONSES[responseOf(window)]({ window, frame, height });
}

/** Whether the target is still reacting at `frame` (from the arrival until it has eased back). */
export const responding = (window: ContactWindow, frame: number): boolean => frame >= window.reached && frame < window.end + fallOf(window);

/** A character's face for the touch at `frame`: from the arrival to the line's end (it never spills into the next line). */
export function expressionOf(window: ContactWindow, frame: number): Expression | undefined {
  if (frame < window.reached || frame >= window.end) return undefined;
  return window.reaction?.expression ?? (isTouch(window.kind) ? DEFAULT_REACTIONS[window.kind].expression : undefined);
}

/** The window an animal reacts to: its body response the animal's default for the kind, unless the touch names one. */
export function asAnimal(window: ContactWindow): ContactWindow {
  if (window.reaction?.body !== undefined || !isTouch(window.kind)) return window;
  return { ...window, reaction: { body: ANIMAL_RESPONSES[window.kind] } };
}

/**
 * A point on a body (px) moved with its response: turned around the feet, then lifted. A character's anchors move with
 * its drawn body; an animal extra's hand target needs this.
 */
export function respondedPoint(point: Point, offset: BodyOffset, feet: Point): Point {
  const radians = (offset.rotation * Math.PI) / 180;
  const [dx, dy] = [point.x - feet.x, point.y - feet.y];
  return { x: feet.x + dx * Math.cos(radians) - dy * Math.sin(radians), y: feet.y + dx * Math.sin(radians) + dy * Math.cos(radians) + offset.y };
}

const ANIMAL_RIGS: ReadonlySet<string | undefined> = new Set(BODY_PLANS);

/** A target's height (px; none drawn: 0), and whether it is an animal (an extra, or a cast member on an animal rig). */
function targetOf(window: ContactWindow, moment: StageMoment, postures: Postures): Readonly<{ height: number; animal: boolean }> {
  const body = targetBody(moment, window.target, postures.at(window.target, moment.frame))?.body;
  const extra = extraIn(moment.where.stage.scene, window.target) !== undefined;
  return { height: body?.height ?? 0, animal: extra || ANIMAL_RIGS.has(body?.rig) };
}

function responseIn(window: ContactWindow, moment: StageMoment, postures: Postures): BodyResponse {
  const { height, animal } = targetOf(window, moment, postures);
  const offset = responseAt(animal ? asAnimal(window) : window, moment.frame / FPS, height);
  const expression = animal ? undefined : expressionOf(window, moment.frame);
  return { id: window.target, ...(expression !== undefined && { expression }), offset };
}

/** How each touched one reacts at the moment's frame: the latest touch on it that it still reacts to (none: no entry; a pair: none). */
export function responsesAt(windows: readonly ContactWindow[], moment: StageMoment, postures: Postures): BodyResponse[] {
  const latest = new Map(windows.filter((window) => isTouch(window.kind) && responding(window, moment.frame)).map((window) => [window.target, window]));
  return [...latest.values()].map((window) => responseIn(window, moment, postures));
}
