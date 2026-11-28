import type { MotionMode } from '../camera/MotionMode.ts';
import { LIGHT_LIMITS, WIND_LIMITS } from '../safety/ElementMotion.ts';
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
type LevelRamp = Ramp<number> & Readonly<{ id: string }>;
/** How the wind, the lights and each prop's opening and own light ease from one value to the next, in run frames. */
export type Ramps = Readonly<{ wind: readonly WindRamp[]; lights: readonly Ramp<number>[]; open: readonly LevelRamp[]; lit: readonly LevelRamp[] }>;

/**
 * A prop's level from 0 to 1 (how open, how lit) and how long a change of it eases; `added`: the level a prop the run
 * adds after its first frame eases in from (a lamp fades in, it never flashes on).
 */
type Level = Readonly<{ of: (prop: PropInScene) => number; seconds: number; added?: number }>;

// A door or a book opens (or closes) over 0.6 s, eased like every move; a lamp or a screen fades like the room lights.
const OPEN: Level = { of: (prop) => Number(prop.open === true), seconds: 0.6 };
const LIT: Level = { of: (prop) => Number(prop.lit !== false), seconds: LIGHT_LIMITS.rampSeconds, added: 0 };
const ALWAYS = Number.NEGATIVE_INFINITY;

const latest = <T extends Readonly<{ frame: number }>>(ramps: readonly T[], frame: number): T | undefined => ramps.filter((ramp) => ramp.frame <= frame).at(-1);
const secondsSince = (ramp: Readonly<{ frame: number }>, frame: number): number => (frame - ramp.frame) / FPS;
const windStrength = (scene: ScenarioScene): number => Math.min(1, Math.max(0, scene.wind?.strength ?? 0));
const windSide = (scene: ScenarioScene): -1 | 1 => (scene.wind?.from === 'right' ? -1 : 1);
const levelIn = (scene: ScenarioScene, id: string, level: Level): number | undefined => {
  const prop = scene.props?.find((item) => propIdOf(item) === id);
  return prop === undefined ? undefined : level.of(prop);
};

const rampedWind = (ramp: WindRamp, frame: number): number => WindSway.rampedStrength(ramp.from, ramp.to, secondsSince(ramp, frame));
const eased = (ramp: LevelRamp, frame: number, level: Level): number =>
  ramp.from + (ramp.to - ramp.from) * MoveTiming.progressAt('smooth', secondsSince(ramp, frame) / level.seconds);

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

/** The ramps of one kind of level (how open, how lit) so far. */
type LevelTrack = Readonly<{ ramps: readonly LevelRamp[]; level: Level }>;

function levelFrom({ ramps, level }: LevelTrack, frame: number, prop: PropInScene): number {
  const id = propIdOf(prop);
  const ramp = latest(ramps.filter((item) => item.id === id), frame);
  return ramp === undefined ? level.of(prop) : eased(ramp, frame, level);
}

/** The props an event after the run's first frame adds whose level differs from `added`: they ease in from it. */
function addedRamps({ frame, before, after }: SceneChange, level: Level): LevelRamp[] {
  const from = level.added;
  if (from === undefined || frame <= 0) return [];
  const known = new Set((before.props ?? []).map(propIdOf));
  const added = (after.props ?? []).filter((prop) => !known.has(propIdOf(prop)) && level.of(prop) !== from);
  return added.map((prop) => ({ id: propIdOf(prop), frame, from, to: level.of(prop) }));
}

/** A prop that opens or closes, or switches its light, eases from its level at that instant. */
function levelRamps(changes: readonly SceneChange[], level: Level): LevelRamp[] {
  return changes.reduce<LevelRamp[]>((ramps, change) => {
    const { frame, before, after } = change;
    const turned = (before.props ?? []).flatMap((prop) => {
      const to = levelIn(after, propIdOf(prop), level);
      return to === undefined || to === level.of(prop) ? [] : [{ id: propIdOf(prop), frame, from: levelFrom({ ramps, level }, frame, prop), to }];
    });
    return [...ramps, ...turned, ...addedRamps(change, level)];
  }, []);
}

export function rampsOf(base: ScenarioScene, changes: readonly SceneChange[]): Ramps {
  return { wind: windRamps(base, changes), lights: lightRamps(base, changes), open: levelRamps(changes, OPEN), lit: levelRamps(changes, LIT) };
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
export const openAt = (ramps: Ramps, frame: number, prop: PropInScene): number => levelFrom({ ramps: ramps.open, level: OPEN }, frame, prop);

/** How lit a prop is, 0 to 1: its own light (on unless `lit: false`), or eased toward it after a change. */
export const litAt = (ramps: Ramps, frame: number, prop: PropInScene): number => levelFrom({ ramps: ramps.lit, level: LIT }, frame, prop);
