import { DomainError } from '../../domain/DomainError.ts';
import type { Character } from '../../domain/cast/Character.ts';
import type { SoundEffectJson, CharacterJson, VideoProps, SegmentJson } from '../../domain/timeline/VideoProps.ts';
import { SceneSequence } from '../../domain/timeline/SceneSequence.ts';
import type { LineVoice } from '../../domain/timeline/LineTimings.ts';
import { LineSegment } from '../../domain/timeline/LineSegment.ts';
import { linePauseOf, pauseAfter } from '../../domain/timeline/LinePause.ts';
import type { Project } from '../../domain/project/Project.ts';
import type { Line } from '../../domain/script/Line.ts';
import { Fps } from '../../domain/values/Time.ts';
import type { MusicLibrary } from '../ports/MusicLibrary.ts';
import type { VoiceStore } from '../ports/VoiceStore.ts';
import { timelineMusic } from './timelineMusic.ts';
import { gaugesOf } from './timelineGauges.ts';
import { shotsOf, type ShotFacts } from './shots/timelineShots.ts';
import { insertOfLine } from './insertOfLine.ts';

/** `music`: the pack the tracks come from (without it, only an own music file plays); `shots`: what plans and frames the cuts (without it, none). */
type Dependencies = Readonly<{ store: VoiceStore; music?: MusicLibrary; shots?: ShotFacts }>;
type Assembly = { segments: SegmentJson[]; soundEffects: SoundEffectJson[]; totalFrames: number };

function linesOf(project: Project): readonly Line[] {
  const script = project.script();
  const lines = script.lines();
  return lines.each();
}

function characterToJson(character: Character): CharacterJson {
  const id = character.id();
  const rig = character.rig();
  const common = { id: id.text(), name: character.name(), parameters: { ...character.parameters() }, defaultExpression: character.defaultExpression() };
  return rig === undefined ? common : { ...common, rig };
}

function profileToJson(project: Project) {
  const aspect = project.aspect();
  const language = project.language();
  const script = project.script();
  const brand = project.brand();
  return {
    fps: Fps.DEFAULT.value(), width: aspect.width(), height: aspect.height(), language: language.code(), format: project.format(),
    captionStyle: project.captionStyle(), captionCase: project.captionCase(), ...(brand === undefined ? {} : { brand }),
    title: project.title(), chapters: [...script.chapters()], lessonFrame: project.lessonFrame(), motion: project.motion(),
  };
}

// Only a crayon series writes the drawing: every other video keeps the props it had.
const drawingOf = (project: Project): Pick<VideoProps, 'drawing'> => (project.series()?.drawing() === 'crayon' ? { drawing: 'crayon' } : {});

/** Builds the video props: each line becomes a segment, one after the other, with the voice already saved; the music bed under them. */
export class BuildTimeline {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async run(project: Project): Promise<VideoProps> {
    const lines = linesOf(project);
    this.#rejectLinesWithoutAudio(lines);
    const voices = await Promise.all(lines.map((line) => this.#dependencies.store.read(line.id())));
    const cast = project.cast();
    const assembly = buildSegments(lines, voices, project);
    const music = timelineMusic(project, assembly, this.#dependencies.music);
    return { ...profileToJson(project), ...assembly, cast: cast.each().map(characterToJson), music, ...shotsOf(project, assembly, this.#dependencies.shots), ...gaugesOf(project, assembly), ...drawingOf(project) };
  }

  #rejectLinesWithoutAudio(lines: readonly Line[]): void {
    const { store } = this.#dependencies;
    const withoutAudio = lines.filter((line) => store.savedHash(line.id()) === undefined);
    if (withoutAudio.length === 0) return;
    throw new DomainError(`falas sem áudio: ${withoutAudio.map((line) => line.id()).join(', ')} (gere as vozes antes de montar o vídeo)`);
  }
}

// The lines in sequence: the scene carries from one to the next and each segment starts where the previous one ends.
function buildSegments(lines: readonly Line[], voices: readonly LineVoice[], project: Project): Assembly {
  // A project with an audience cuts between scenes without the automatic whoosh (it has a music bed instead).
  const context = { cast: project.cast(), language: project.language(), sceneSound: project.audience() === undefined };
  const linePause = linePauseOf(project.voice().linePause, project.audience());
  const scenes = new SceneSequence();
  const assembly: Assembly = { segments: [], soundEffects: [], totalFrames: 0 };
  lines.forEach((line, index) => {
    const voice = voices[index] as LineVoice;
    const pause = pauseAfter(line, { linePause, nextOpensScene: lines[index + 1]?.scene() !== undefined });
    const segment = LineSegment.build(line, voice, { ...context, start: assembly.totalFrames, scene: scenes.sceneOf(line), pause });
    scenes.continueWith(segment.sceneAfter(project.aspect()));
    assembly.segments.push({ ...segment.toJson(), ...insertOfLine(line) });
    assembly.soundEffects.push(...segment.soundEffects());
    assembly.totalFrames = segment.end();
  });
  return assembly;
}
