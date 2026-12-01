import { DomainError } from '../DomainError.ts';
import type { SoundEffect, Line } from '../script/Line.ts';
import { STAGE_CHANGE_FIELDS } from '../script/StageElements.ts';
import type { ResolvedScene, SoundEffectJson, BeatJson } from './VideoProps.ts';
import type { LineTimings } from './LineTimings.ts';
import { BeatText } from './BeatText.ts';

type BeatSource = Readonly<{ text: BeatText; byWord: boolean }>;

// The beats live in the pronunciation (if it has brackets) or in the text, as in the motor. The recorded words
// are the text words: in the pronunciation, the beat falls by the fraction of the spoken text.
function beatSource(line: Line): BeatSource {
  const pronunciation = line.markedPronunciation() ?? '';
  const inPronunciation = BeatText.hasBeats(pronunciation);
  return { text: BeatText.of(inPronunciation ? pronunciation : line.text()), byWord: !inPronunciation };
}

function countMismatch(line: Line, text: BeatText): string | undefined {
  const beats = line.beats();
  if (beats.length === text.count()) return undefined;
  return `${text.count()} [trechos] no texto, mas ${beats.length} marca(s)`;
}

function rejectCountMismatch(line: Line, text: BeatText): void {
  const mismatch = countMismatch(line, text);
  if (mismatch === undefined) return;
  throw new DomainError(`fala ${line.id()}: ${mismatch}`);
}

/** The `check` message when the `[span]` count differs from the beat count; `undefined` when they match. */
export function beatCountMismatch(line: Line): string | undefined {
  return countMismatch(line, beatSource(line).text);
}

function beatFrames(source: BeatSource, times: LineTimings): number[] {
  const { text, byWord } = source;
  const words = text.openingWords();
  return text.fractions().map((fraction, order) => {
    const byRecordedWord = byWord ? times.wordStart(words[order] ?? 0) : undefined;
    return byRecordedWord ?? times.frameAtFraction(fraction);
  });
}

// Not scene fields: the character fields, the series gauges (they go to the gauge track), the insert (it covers the stage
// for its line only), and the stage fields (they reach the scene through StageState).
const NOT_SCENE_FIELDS: ReadonlySet<string> = new Set(['expression', 'pose', 'sfx', 'shot', 'gauges', 'insert', ...STAGE_CHANGE_FIELDS]);

const sceneFieldsOf = (beat: BeatJson) => Object.entries(beat.changes).filter(([field]) => !NOT_SCENE_FIELDS.has(field));

type Merge = (before: unknown, change: unknown) => unknown;
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

// The scene fields a beat merges into one level deep instead of replacing: a crowd change without its preset (only its
// mood, say) keeps the rest of the crowd, so nobody moves; a whole crowd (with its preset) replaces it as before.
const MERGED_FIELDS: Readonly<Record<string, Merge>> = {
  crowd: (before, change) => (isRecord(change) && !Object.hasOwn(change, 'preset') ? { ...(isRecord(before) ? before : {}), ...change } : change),
};

function applied(scene: Readonly<Record<string, unknown>>, [field, value]: [string, unknown]): Readonly<Record<string, unknown>> {
  const merge = Object.hasOwn(MERGED_FIELDS, field) ? MERGED_FIELDS[field] : undefined;
  return { ...scene, [field]: merge ? merge(scene[field], value) : value };
}

/** The beats of a line: the k-th `[span]` of the text fires the k-th beat. */
export class Beats {
  readonly #list: readonly BeatJson[];

  private constructor(list: readonly BeatJson[]) {
    this.#list = list;
  }

  static fromLine(line: Line, times: LineTimings): Beats {
    const source = beatSource(line);
    rejectCountMismatch(line, source.text);
    const frames = beatFrames(source, times);
    return new Beats(line.beats().map((beat, order) => ({ frame: frames[order] ?? 0, changes: { ...beat } })));
  }

  static fromJson(list: readonly BeatJson[]): Beats {
    return new Beats(list);
  }

  /** The scene after all the beats: only the scene fields (no expression, pose, sound or stage field). */
  appliedTo(scene: ResolvedScene): ResolvedScene {
    return this.appliedUntil(scene, Number.POSITIVE_INFINITY);
  }

  /** The scene with the scene fields of the beats up to the relative frame `frame` (the ones still to come are left out). */
  appliedUntil(scene: ResolvedScene, frame: number): ResolvedScene {
    const changes = this.#list.filter((beat) => beat.frame <= frame).map(sceneFieldsOf);
    // A beat accepts any scene field (like the motor beat); validating each field is the schema's job.
    return changes.flat().reduce(applied, { ...scene }) as unknown as ResolvedScene;
  }

  /** The relative frame of the last beat up to `frame` that changed a scene field; `undefined` when none did. */
  lastSceneChangeUntil(frame: number): number | undefined {
    const changing = this.#list.filter((beat) => beat.frame <= frame && sceneFieldsOf(beat).length > 0);
    return changing.at(-1)?.frame;
  }

  /** The sounds of the beats, in absolute frames from `start`. */
  soundEffects(start: number): SoundEffectJson[] {
    return this.#list.flatMap(({ frame, changes }) => {
      const sound = changes.sfx as SoundEffect | undefined;
      return sound ? [{ frame: start + frame, sound }] : [];
    });
  }

  /** The last value of `field` set by a beat up to the relative frame `frame`, and where it was set. */
  lastUntil(field: 'expression' | 'pose' | 'camera' | 'crowd', frame: number): BeatJson | undefined {
    const given = this.#list.filter((beat) => beat.frame <= frame && beat.changes[field] !== undefined);
    return given.at(-1);
  }

  toJson(): BeatJson[] {
    return this.#list.map((beat) => ({ frame: beat.frame, changes: { ...beat.changes } }));
  }
}
