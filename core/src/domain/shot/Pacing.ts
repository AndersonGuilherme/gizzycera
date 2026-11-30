import type { MotionMode } from '../camera/MotionMode.ts';
import type { Audience } from '../project/Audience.ts';

/** How often the video cuts between shots: `calm` never cuts by itself, `lively` cuts at a children's pace, `tv` at a TV pace. */
export const PACINGS = ['calm', 'lively', 'tv'] as const;
export type Pacing = (typeof PACINGS)[number];

/** Seconds: how long a shot lasts on average (`target`), and the shortest and longest it may last. */
export type PacePreset = Readonly<{ target: number; min: number; max: number }>;

export const PACE_PRESETS: Readonly<Record<Pacing, Readonly<Record<MotionMode, PacePreset | undefined>>>> = {
  calm: { standard: undefined, gentle: undefined },
  lively: { standard: { target: 4, min: 2, max: 6 }, gentle: { target: 6, min: 3.5, max: 9 } },
  tv: { standard: { target: 2.5, min: 1.2, max: 4 }, gentle: { target: 4, min: 2.5, max: 6 } },
};

const AUDIENCE_PACING: Readonly<Record<Audience, Pacing>> = { general: 'tv', kids: 'lively' };

/** The pacing of a project: the declared one, else the audience's, else `calm` (no automatic cuts). */
export function pacingOf(declared: Pacing | undefined, audience: Audience | undefined): Pacing {
  if (declared) return declared;
  return audience ? AUDIENCE_PACING[audience] : 'calm';
}

/** The cut pace of a pacing in a motion mode; `undefined` when it does not cut. */
export function presetOf(pacing: Pacing, motion: MotionMode): PacePreset | undefined {
  return PACE_PRESETS[pacing][motion];
}
