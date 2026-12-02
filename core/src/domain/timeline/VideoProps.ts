import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { ParameterValue } from '../cast/Character.ts';
import type { WordJson } from '../speech/WordJson.ts';
import type { CaptionStyle, Format } from '../project/Project.ts';
import type { CaptionCase } from '../caption/CaptionCase.ts';
import type { MotionMode } from '../camera/MotionMode.ts';
import type { Scene } from '../script/Scene.ts';
import type { SoundEffect, Gaze, HoldAfter } from '../script/Line.ts';
import type { StageEventJson } from '../stage/StageEvents.ts';
import type { MusicCueJson } from '../music/MusicPlan.ts';
import type { ShotJson } from '../shot/ShotType.ts';
import type { GaugeJson } from '../series/GaugeTrack.ts';
import type { CutJson } from '../episode/cutCards.ts';
import type { InsertJson } from '../script/Insert.ts';
import type { Drawing } from '../series/Series.ts';

/** What Remotion receives: JSON only (no class instances nor Float32Array). Frames at 30 fps. */

/** The segment scene with the beat changes of the previous lines already applied. */
export type ResolvedScene = Scene;

export type StateJson = { pose: Pose; expression: Expression; look: Gaze };

/** `frame` is relative to the start of the segment; `changes` holds the scene fields plus the expression, pose, sound and stage fields. */
export type BeatJson = { frame: number; changes: Record<string, unknown> };

/** `frame` is absolute (from the start of the video). */
export type SoundEffectJson = { frame: number; sound: SoundEffect };

/** A caption word, with start and end in frames relative to the start of the segment. */
export type WordInFrames = WordJson;

export type SegmentJson = {
  lineId: string;
  speaker: string;
  /** Position (from 1) of the line chapter in `VideoProps.chapters`. */
  chapter: number;
  start: number;
  lineDuration: number;
  totalDuration: number;
  scene: ResolvedScene;
  sceneKey: number;
  words: WordInFrames[];
  beats: BeatJson[];
  /** The stage changes of the line (its own at frame 0, then its beats'); absent in props from before this phase. */
  events?: StageEventJson[];
  /** Only characters with a body: the narrator is left out. */
  states: Record<string, StateJson>;
  audio?: string;
  envelope?: number[];
  visemes?: string;
  holdAfter?: HoldAfter;
  /** A silent line (`performedBy.silence`): no one speaks in it (no mouth, no caption); absent on any other line. */
  silent?: true;
  /** The full-frame insert over the stage from the segment start (a beat's `insert` changes it at its frame); absent: none at the start. */
  insert?: InsertJson;
  /** The translation shown under the caption (a line in another language); absent on any other line. */
  translation?: string;
  /** The series clip the line plays full screen (`file`: where the render serves it; `source`: the video, relative to the project); absent on any other line. */
  clip?: { file: string; source: string };
};

export type CharacterJson = {
  id: string;
  name: string;
  rig?: string;
  parameters: Record<string, ParameterValue>;
  defaultExpression: Expression;
};

export type VideoProps = {
  fps: number;
  width: number;
  height: number;
  language: string;
  format: Format;
  captionStyle: CaptionStyle;
  /** Absent in props from before the option: upper case. */
  captionCase?: CaptionCase;
  /** The lesson frame (title, chapter progress, name tags); absent in props from before the option: off. */
  lessonFrame?: boolean;
  /** How much the camera may move; absent in props from before the option: standard. */
  motion?: MotionMode;
  brand?: string;
  title: string;
  chapters: string[];
  totalFrames: number;
  segments: SegmentJson[];
  cast: CharacterJson[];
  soundEffects: SoundEffectJson[];
  /** The music bed, one cue per stretch between changes; absent in props from before the option: none. */
  music?: MusicCueJson[];
  /** The shots the video cuts between, in timeline frames; absent when it does not cut (and in props from before the option). */
  shots?: ShotJson[];
  /** The series gauges and where each changes, in timeline frames; absent without a series (and in props from before the option). */
  gauges?: GaugeJson;
  /** The cards of an episode part cut (its lead-in and tail hold them); absent in any other video. */
  cut?: CutJson;
  /** How the scenes are drawn: only a crayon series sets it; absent (chalk) in every other video. */
  drawing?: Exclude<Drawing, 'chalk'>;
};
