import type { Cast } from '../cast/Cast.ts';
import { Words } from '../speech/Words.ts';
import type { Line, HoldAfter } from '../script/Line.ts';
import type { Language } from '../values/Language.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { stageEventsOf } from '../stage/StageEvents.ts';
import { StageState } from '../stage/StageState.ts';
import { Fps, Seconds } from '../values/Time.ts';
import { segmentSoundEffects } from './SoundEffects.ts';
import { lineStates } from './LineStates.ts';
import { Beats } from './Beats.ts';
import { lineHold } from './ReadingHold.ts';
import type { ResolvedScene, SoundEffectJson, SegmentJson } from './VideoProps.ts';
import type { LineScene } from './SceneSequence.ts';
import { LineTimings, type LineVoice } from './LineTimings.ts';
import { stagedClip } from '../series/SeriesClips.ts';

/** `pause`: the seconds of silence after the line (see LinePause); `sceneSound`: the automatic whoosh at a scene change. */
export type SegmentContext = Readonly<{ start: number; scene: LineScene; cast: Cast; language: Language; pause: number; sceneSound?: boolean }>;

const toFrames = (seconds: number): number => Seconds.of(seconds).toFrames(Fps.DEFAULT).value();

function totalDuration(lineDuration: number, hold: HoldAfter | undefined, pause: number): number {
  return lineDuration + Math.round((hold?.seconds ?? 0) * Fps.DEFAULT.value()) + toFrames(pause);
}

// What the line has that depends only on itself and on the recorded voice.
function fromLine(line: Line, voice: LineVoice, context: SegmentContext) {
  const { scene, language } = context;
  const speaker = line.speaker();
  const scriptWords = Words.fromText(line.text());
  const texts = scriptWords.texts();
  const times = LineTimings.of(voice, texts);
  const hold = lineHold(line, scene.opened ? scene.scene : undefined, language);
  // A silent line has no caption: its text only places the beats.
  return { speaker: speaker.text(), times, words: line.silence() === undefined ? times.toFrames(texts) : [], hold };
}

// Only a silent line says so: the segments of the other lines keep their shape.
const silentField = (line: Line): Pick<SegmentJson, 'silent'> => (line.silence() === undefined ? {} : { silent: true });

// Only a line that plays a series clip says so: where the clip is served and where it comes from (project-relative).
const clipField = (line: Line): Pick<SegmentJson, 'clip'> => {
  const clip = line.clip();
  return clip === undefined ? {} : { clip: { file: stagedClip(clip.name, clip.video), source: clip.video } };
};

// Only a translated line says so: the segments of the other lines keep their shape.
const translationField = (line: Line): Pick<SegmentJson, 'translation'> => {
  const translation = line.translation();
  return translation === undefined ? {} : { translation };
};

function chapterOf(line: Line): number {
  const chapter = line.chapter();
  return chapter.number();
}

/** A line placed on the timeline: where it starts, how long it lasts, the scene, the beats and the state of each character. */
export class LineSegment {
  readonly #json: SegmentJson;
  readonly #effects: readonly SoundEffectJson[];

  private constructor(json: SegmentJson, effects: readonly SoundEffectJson[]) {
    this.#json = json;
    this.#effects = effects;
  }

  static build(line: Line, voice: LineVoice, context: SegmentContext): LineSegment {
    const { speaker, times, words, hold } = fromLine(line, voice, context);
    const beats = Beats.fromLine(line, times);
    const beatList = beats.toJson();
    const { scene, key } = context.scene;
    const json: SegmentJson = {
      lineId: line.id(), speaker, chapter: chapterOf(line), start: context.start, lineDuration: times.frames(), totalDuration: totalDuration(times.frames(), hold, context.pause),
      scene, sceneKey: key, words, beats: beatList, events: stageEventsOf(line, beatList), states: lineStates(line, context.cast, scene),
      audio: voice.file, envelope: [...voice.envelope], visemes: voice.visemes, ...(hold ? { holdAfter: hold } : {}), ...silentField(line), ...translationField(line), ...clipField(line),
    };
    return new LineSegment(json, segmentSoundEffects(line, json, { scene: context.scene, sceneSound: context.sceneSound }));
  }

  /** The (absolute) frame where the next segment starts. */
  end(): number {
    return this.#json.start + this.#json.totalDuration;
  }

  /** The scene with the beat and stage changes of this segment, for the next line that inherits it (the stage only in a scenario). */
  sceneAfter(aspect: AspectRatio): ResolvedScene {
    const beats = Beats.fromJson(this.#json.beats);
    const scene = beats.appliedTo(this.#json.scene);
    if (scene.type !== 'scenario') return scene;
    const changes = (this.#json.events ?? []).map((event) => event.changes);
    return StageState.of(scene, aspect).applyAll(changes).toScene();
  }

  /** The sounds of the segment, in absolute frames. */
  soundEffects(): SoundEffectJson[] {
    return [...this.#effects];
  }

  toJson(): SegmentJson {
    return structuredClone(this.#json);
  }
}
