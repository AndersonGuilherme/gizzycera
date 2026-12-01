import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import type { Chapter } from './Chapter.ts';
import type { ShotRequest } from '../shot/ShotType.ts';
import type { Scene } from './Scene.ts';
import type { GaugeValues } from '../series/GaugeTrack.ts';
import type { StageChanges } from './StageElements.ts';
import { SOUND_EFFECTS, type SoundEffect } from '../sound/SoundEffectIds.ts';
import type { Performer } from './Performer.ts';
import type { InsertChange, InsertJson } from './Insert.ts';

export { SOUND_EFFECTS, type SoundEffect };

export const GAZES = ['camera', 'other', 'content'] as const;
export type Gaze = (typeof GAZES)[number];

/** How listeners react, during the line. */
export type Reaction = Readonly<{ expression?: Expression; pose?: Pose; look?: Gaze }>;

/** Beat (the old motor beat): applied when the narration reaches the k-th `[span]`; accepts scene fields. `gauges`: the series gauges it sets, at its frame; `insert`: the full-frame insert from its frame (`null` takes it away). */
export type Beat = Readonly<Record<string, unknown>> &
  Readonly<{ expression?: Expression; pose?: Pose; sfx?: SoundEffect; gauges?: GaugeValues; insert?: InsertChange }> &
  StageChanges;

export type HoldAfter = Readonly<{ seconds: number; label: string }>;

export type { Performer };

/** `pronunciation` is the text for the voice (the old `say`). */
export type LineData = Readonly<{
  id: string;
  chapter: Chapter;
  text: string;
  pronunciation?: string;
  /** What a line in another language means, shown under its caption (never spoken: the voice says the text). */
  translation?: string;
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
  /** A full-frame insert over the stage for the line (its beats may change it); the scene run goes on under it. */
  insert?: InsertJson;
}> &
  StageChanges;
