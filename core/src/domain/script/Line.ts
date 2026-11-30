import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { CharacterId } from '../values/CharacterId.ts';
import { BeatText } from '../timeline/BeatText.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import type { Chapter } from './Chapter.ts';
import type { ShotRequest } from '../shot/ShotType.ts';
import type { Scene } from './Scene.ts';
import { withTogether } from './scenePairs.ts';
import type { GaugeValues } from '../series/GaugeTrack.ts';
import { STAGE_CHANGE_FIELDS, type StageChanges } from './StageElements.ts';

export const GAZES = ['camera', 'other', 'content'] as const;
export type Gaze = (typeof GAZES)[number];

export const SOUND_EFFECTS = ['pop', 'whoosh', 'ding', 'dings', 'error', 'success', 'tick', 'boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll'] as const;
export type SoundEffect = (typeof SOUND_EFFECTS)[number];

/** How listeners react, during the line. */
export type Reaction = Readonly<{ expression?: Expression; pose?: Pose; look?: Gaze }>;

/** Beat (the old motor beat): applied when the narration reaches the k-th `[span]`; accepts scene fields. */
export type Beat = Readonly<Record<string, unknown>> &
  Readonly<{ expression?: Expression; pose?: Pose; sfx?: SoundEffect }> &
  StageChanges;

export type HoldAfter = Readonly<{ seconds: number; label: string }>;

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
}> &
  StageChanges;

const NO_BEATS: readonly Beat[] = [];

export class Line {
  readonly #speaker: CharacterId;
  readonly #data: LineData;

  private constructor(speaker: CharacterId, data: LineData) {
    this.#speaker = speaker;
    this.#data = data;
  }

  static of(speaker: CharacterId, data: LineData): Line {
    return new Line(speaker, data);
  }

  speaker(): CharacterId {
    return this.#speaker;
  }

  id(): string {
    return this.#data.id;
  }

  chapter(): Chapter {
    return this.#data.chapter;
  }

  text(): string {
    return this.#data.text;
  }

  /** The text for the voice (own pronunciation or the caption text), without the `[span]` brackets of the beats. */
  pronunciation(): string {
    return BeatText.of(this.#data.pronunciation ?? this.#data.text).clean();
  }

  /** The own pronunciation as written, `[span]` beats included; `undefined` when the line has none. */
  markedPronunciation(): string | undefined {
    return this.#data.pronunciation;
  }

  pose(): Pose | undefined {
    return this.#data.pose;
  }

  expression(): Expression | undefined {
    return this.#data.expression;
  }

  look(): Gaze | undefined {
    return this.#data.look;
  }

  reaction(): Reaction | undefined {
    return this.#data.reaction;
  }

  /** Absent: the line inherits the previous scene. A scenario carries the line's interacting pairs as `together`. */
  scene(): Scene | undefined {
    const { scene } = this.#data;
    if (scene?.type !== 'scenario') return scene;
    return withTogether(scene, [this.stageChanges(), ...this.beats()]);
  }

  beats(): readonly Beat[] {
    return this.#data.beats ?? NO_BEATS;
  }

  holdAfter(): HoldAfter | undefined {
    return this.#data.holdAfter;
  }

  /** The reading hold of the scene the line opens, in seconds (`false`: none); absent: the automatic one. */
  reading(): number | false | undefined {
    return this.#data.reading;
  }

  sfx(): SoundEffect | undefined {
    return this.#data.sfx;
  }

  /** A change of the music bed from the start of the line (`false`: it stops); absent: the music goes on. */
  music(): MusicChoice | undefined {
    return this.#data.music;
  }

  /** The named shot the line asks for from its start; absent: the planner chooses. */
  shot(): ShotRequest | undefined {
    return this.#data.shot;
  }

  /** The series gauges the line sets (`null` hides one); absent: none. */
  gauges(): GaugeValues | undefined {
    return this.#data.gauges;
  }

  /** The stage fields of the line (they fire at its start); `{}` when it has none. */
  stageChanges(): StageChanges {
    const present = STAGE_CHANGE_FIELDS.filter((field) => this.#data[field] !== undefined);
    return Object.fromEntries(present.map((field) => [field, this.#data[field]]));
  }
}
