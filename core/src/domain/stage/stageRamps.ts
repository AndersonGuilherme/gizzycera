import type { MotionMode } from '../camera/MotionMode.ts';
import { WIND_LIMITS } from '../safety/ElementMotion.ts';
import type { ScenarioScene } from '../script/Scene.ts';
import type { PropInScene } from '../script/StageElements.ts';
import { LightLevel } from './LightLevel.ts';
import { MoveTiming } from './MoveTiming.ts';
import type { Blowing } from './StageView.ts';
import { WindSway, type WindNow } from './WindSway.ts';
import { propIdOf } from './elementList.ts';
import { FPS } from './stageFlight.ts';

/** A scene before and after the event at `frame`. */
export type SceneChange = Readonly<{ frame: number; before: ScenarioScene; after: ScenarioScene }>;
type Ramp<T> = Readonly<{ frame: number; from: T; to: T }>;
type WindRamp = Ramp<number> & Readonly<{ side: -1 | 1 }>;
type OpenRamp = Ramp<number> & Readonly<{ id: string }>;
/** How the wind, the lights and each prop's opening ease from one value to the next, in run frames. */
export type Ramps = Readonly<{ wind: readonly WindRamp[]; lights: readonly Ramp<number>[]; open: readonly OpenRamp[] }>;

// A door or a book opens (or closes) over this long, eased like every move.
const OPEN_SECONDS = 0.6;
const ALWAYS = Number.NEGATIVE_INFINITY;

const latest = <T extends Readonly<{ frame: number }>>(ramps: readonly T[], frame: number): T | undefined => ramps.filter((ramp) => ramp.frame <= frame).at(-1);
const secondsSince = (ramp: Readonly<{ frame: number }>, frame: number): number => (frame - ramp.frame) / FPS;
const windStrength = (scene: ScenarioScene): number => Math.min(1, Math.max(0, scene.wind?.strength ?? 0));
const windSide = (scene: ScenarioScene): -1 | 1 => (scene.wind?.from === 'right' ? -1 : 1);
const openNumber = (prop: PropInScene): number => Number(prop.open === true);
const openOf = (scene: ScenarioScene, id: string): number | undefined => {
  const prop = scene.props?.find((item) => propIdOf(item) === id);
  return prop === undefined ? undefined : openNumber(prop);
};

const rampedWind = (ramp: WindRamp, frame: number): number => WindSway.rampedStrength(ramp.from, ramp.to, secondsSince(ramp, frame));
const easedOpen = (ramp: OpenRamp, frame: number): number =>
  ramp.from + (ramp.to - ramp.from) * MoveTiming.progressAt('smooth', secondsSince(ramp, frame) / OPEN_SECONDS);

/** A change of wind starts from the strength blowing at that instant, so a change mid-ramp never jumps. */
function windRamps(base: ScenarioScene, changes: readonly SceneChange[]): WindRamp[] {
  const first: WindRamp = { frame: ALWAYS, from: windStrength(base), to: windStrength(base), side: windSide(base) };
  return changes.reduce<WindRamp[]>((ramps, { frame, before, after }) => {
    if (JSON.stringify(before.wind) === JSON.stringify(after.wind)) return ramps;
    const now = latest(ramps, frame)!;
    const to = windStrength(after);
    return [...ramps, { frame, from: rampedWind(now, frame), to, side: to > 0 ? windSide(after) : now.side }];
  }, [first]);
}

const darkness = (scene: ScenarioScene): number => LightLevel.darknessOf(scene.lights ?? 'on');
const darkened = (ramp: Ramp<number>, frame: number): number => LightLevel.between(ramp.from, ramp.to, secondsSince(ramp, frame));

/** Like the wind, a change of light starts from the darkness at that instant. */
function lightRamps(base: ScenarioScene, changes: readonly SceneChange[]): Ramp<number>[] {
  const first = { frame: ALWAYS, from: darkness(base), to: darkness(base) };
  return changes.reduce<Ramp<number>[]>((ramps, { frame, before, after }) => {
    if (darkness(before) === darkness(after)) return ramps;
    return [...ramps, { frame, from: darkened(latest(ramps, frame)!, frame), to: darkness(after) }];
  }, [first]);
}

function openFrom(ramps: readonly OpenRamp[], frame: number, prop: PropInScene): number {
  const id = propIdOf(prop);
  const ramp = latest(ramps.filter((item) => item.id === id), frame);
  return ramp === undefined ? openNumber(prop) : easedOpen(ramp, frame);
}

/** A prop that opens or closes eases from how open it is at that instant. */
function openRamps(changes: readonly SceneChange[]): OpenRamp[] {
  return changes.reduce<OpenRamp[]>((ramps, { frame, before, after }) => {
    const turned = (before.props ?? []).flatMap((prop) => {
      const to = openOf(after, propIdOf(prop));
      return to === undefined || to === openNumber(prop) ? [] : [{ id: propIdOf(prop), frame, from: openFrom(ramps, frame, prop), to }];
    });
    return [...ramps, ...turned];
  }, []);
}

export function rampsOf(base: ScenarioScene, changes: readonly SceneChange[]): Ramps {
  return { wind: windRamps(base, changes), lights: lightRamps(base, changes), open: openRamps(changes) };
}

/** The wind now, with the gentle share already applied (the drawing then calls `WindSway.of(…, 'standard')`). */
export function windAt(ramps: Ramps, frame: number, mode: MotionMode): WindNow {
  const ramp = latest(ramps.wind, frame)!;
  const share = mode === 'gentle' ? WIND_LIMITS.gentleShare : 1;
  return { strength: rampedWind(ramp, frame) * share, side: ramp.side };
}

// The wind blown under one ramp, from the run start (or the ramp's frame) until the next ramp or `frame`.
function blownUnder(ramp: WindRamp, until: number): number {
  const origin = Number.isFinite(ramp.frame) ? ramp.frame : 0;
  const [from, to] = [Math.max(origin, 0), Math.max(Math.min(until, Number.MAX_SAFE_INTEGER), 0)];
  if (to <= from) return 0;
  const blown = (at: number) => WindSway.blownSeconds(ramp.from, ramp.to, (at - origin) / FPS);
  return blown(to) - blown(from);
}

/** The wind's ramped strength now (free of the mode) and the wind blown since the run started. */
export function blowingAt(ramps: Ramps, frame: number): Blowing {
  const strength = rampedWind(latest(ramps.wind, frame)!, frame);
  const passed = ramps.wind.filter((ramp) => ramp.frame <= frame);
  const seconds = passed.reduce((sum, ramp, index) => sum + blownUnder(ramp, passed[index + 1]?.frame ?? frame), 0);
  return { strength, seconds };
}

export function darknessAt(ramps: Ramps, frame: number): number {
  return darkened(latest(ramps.lights, frame)!, frame);
}

/** How open a prop is, 0 to 1: its own state, or eased toward it after a change. */
export const openAt = (ramps: Ramps, frame: number, prop: PropInScene): number => openFrom(ramps.open, frame, prop);
