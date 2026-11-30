import type { Point } from '../script/SceneElements.ts';
import { Fps } from '../values/Time.ts';
import type { ContactKind, ContactWindow } from './contactWindows.ts';

/** How long a reach takes to ease onto its target, and back off it (spec §2, W5). */
export const REACH_SECONDS = 0.4;
/** `REACH_SECONDS` in run frames. */
export const REACH_FRAMES = REACH_SECONDS * Fps.DEFAULT.value();

/**
 * What moves on top of a reached pose, as a move of the hand's target (so every rig shows it): a `swing` of the target
 * around the shoulder (degrees), the arm's extension (share) and the hand's lift (share of the head).
 */
export type Overlay = Readonly<{ swing: number; extend: number; lift: number }>;

// A short speed-up and slow-down around a steady glide: no step of the 12-frame ease goes past a tenth of the way.
const RAMP = 0.15;
const GLIDE = 1 / (1 - RAMP);

function eased(share: number): number {
  const progress = Math.min(1, Math.max(0, share));
  if (progress < RAMP) return (GLIDE * progress * progress) / (2 * RAMP);
  if (progress > 1 - RAMP) return 1 - (GLIDE * (1 - progress) ** 2) / (2 * RAMP);
  return GLIDE * (progress - RAMP / 2);
}

/** From the ease's start (never before the window's) to `reached`: 0 at the start, 1 on arrival. */
function rising(window: ContactWindow, frame: number): number {
  const from = Math.max(window.start, window.reached - (window.rise ?? REACH_FRAMES));
  if (window.reached <= from) return frame >= window.reached ? 1 : 0;
  return eased((frame - from) / (window.reached - from));
}

/** How far the arm is on its way to the target at `frame` (eased, 0…1), easing back off over `REACH_SECONDS` after `end`. */
export function reachBlend(window: ContactWindow, frame: number): number {
  const fall = window.rise ?? REACH_FRAMES;
  if (frame < window.start || frame >= window.end + fall) return 0;
  if (frame <= window.end) return rising(window, frame);
  return Math.min(rising(window, frame), 1 - eased((frame - window.end) / fall));
}

const STILL: Overlay = { swing: 0, extend: 0, lift: 0 };
const TICKLE = { degrees: 4, hertz: 2 } as const;
const POKE = { extend: 0.06, seconds: 0.25 } as const;
const PAT = { lift: 0.04, hertz: 1.5, taps: 3 } as const;

const OVERLAYS: Readonly<Record<ContactKind, (seconds: number) => Overlay>> = {
  tickle: (seconds) => ({ ...STILL, swing: TICKLE.degrees * Math.sin(2 * Math.PI * TICKLE.hertz * seconds) }),
  poke: (seconds) => (seconds > POKE.seconds ? STILL : { ...STILL, extend: POKE.extend * Math.sin((Math.PI * seconds) / POKE.seconds) }),
  pat: (seconds) => (seconds > PAT.taps / PAT.hertz ? STILL : { ...STILL, lift: (PAT.lift * (1 - Math.cos(2 * Math.PI * PAT.hertz * seconds))) / 2 }),
  touch: () => STILL,
  'high-five': () => STILL,
  'hold-hands': () => STILL,
  hug: () => STILL,
};

/**
 * The motion on top of the reached pose `seconds` after the hand arrived (nothing before): a tickle's ±4° swing at 2 Hz,
 * a poke's one 6% jab over 0.25 s, a pat's three taps of 4% of the head at 1.5 Hz; each starts and ends at rest.
 */
export function overlayAt(kind: ContactKind, seconds: number): Overlay {
  return seconds < 0 ? STILL : OVERLAYS[kind](seconds);
}

/** The point turned `degrees` around `pivot` (none: the point itself). */
export function swung(point: Point, pivot: Point | undefined, degrees: number): Point {
  if (pivot === undefined || degrees === 0) return point;
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const [dx, dy] = [point.x - pivot.x, point.y - pivot.y];
  return { x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos };
}
