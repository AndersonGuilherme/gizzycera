import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import type { Chapter } from './Chapter.ts';
import type { ShotRequest } from '../shot/ShotType.ts';
import type { Scene } from './Scene.ts';
import type { GaugeValues } from '../series/GaugeTrack.ts';
import type { StageChanges } from './StageElements.ts';
import { SOUND_EFFECTS, type SoundEffect } from '../sound/SoundEffectIds.ts';

export { SOUND_EFFECTS, type SoundEffect };

export const GAZES = ['camera', 'other', 'content'] as const;
export type Gaze = (typeof GAZES)[number];

/** How listeners react, during the line. */
export type Reaction = Readonly<{ expression?: Expression; pose?: Pose; look?: Gaze }>;

/** Beat (the old motor beat): applied when the narration reaches the k-th `[span]`; accepts scene fields. `gauges`: the series gauges it sets, at its frame. */
export type Beat = Readonly<Record<string, unknown>> &
  Readonly<{ expression?: Expression; pose?: Pose; sfx?: SoundEffect; gauges?: GaugeValues }> &
  StageChanges;

export type HoldAfter = Readonly<{ seconds: number; label: string }>;

/** A line performed by a sound effect (a sneeze) instead of a voice: the effect is its audio, the text its caption. */
export type Performer = Readonly<{ sfx: SoundEffect }>;

/** `pronunciation` is the text for the voice (the old `say`). */
export type LineData = Readonly<{
  id: string;
  chapter: Chapter;
  text: string;
  pronunciation?: string;
  pose?: Pose;
  expression?: Expression;
  look?: Gaze;
  reaction?: Reaction;
  scene?: Scene;
  beats?: readonly Beat[];
  holdAfter?: HoldAfter;
  reading?: number | false;
  sfx?: SoundEffect;
  music?: MusicChoice;
  shot?: ShotRequest;
  gauges?: GaugeValues;
  /** How the voice says the line, in a few words of intention (at most about 120 characters). */
  direction?: string;
  performedBy?: Performer;
}> &
  StageChanges;
