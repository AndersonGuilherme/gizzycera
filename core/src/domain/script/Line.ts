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
import type { InsertJson } from './Insert.ts';

import type { Beat, Gaze, HoldAfter, LineData, Performer, Reaction, SoundEffect } from './LineData.ts';
import type { ClipName } from '../series/SeriesClips.ts';

export { GAZES, SOUND_EFFECTS, type Gaze, type SoundEffect, type Reaction, type Beat, type HoldAfter, type LineData, type Performer } from './LineData.ts';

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

  /** The translation shown under the caption of a line in another language; absent: none. */
  translation(): string | undefined {
    return this.#data.translation;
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

  /** How the voice says the line, in a few words of intention; absent: from its expression and pose. */
  direction(): string | undefined {
    return this.#data.direction;
  }

  /** What performs the line instead of a voice (a sound effect); absent: a voice says it. */
  performedBy(): Performer | undefined {
    return this.#data.performedBy;
  }

  /** The seconds a silent line keeps the screen (no voice, no sound, no caption); absent: the line is heard. */
  silence(): number | undefined {
    return this.#data.performedBy?.silence;
  }

  /** The series clip the line plays (its name and video, relative to the project folder); absent: it plays none. */
  clip(): Readonly<{ name: ClipName; video: string }> | undefined {
    const { clip, video } = this.#data.performedBy ?? {};
    return clip === undefined || video === undefined ? undefined : { name: clip, video };
  }

  /** The full-frame insert over the stage from the line's start; absent: the stage shows (a beat may still bring one). */
  insert(): InsertJson | undefined {
    return this.#data.insert;
  }

  /** The stage fields of the line (they fire at its start); `{}` when it has none. */
  stageChanges(): StageChanges {
    const present = STAGE_CHANGE_FIELDS.filter((field) => this.#data[field] !== undefined);
    return Object.fromEntries(present.map((field) => [field, this.#data[field]]));
  }
}
