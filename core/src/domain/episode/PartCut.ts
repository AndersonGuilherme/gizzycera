import { DomainError } from '../DomainError.ts';
import type { PartMusic } from '../music/recutMusic.ts';
import type { SegmentJson, VideoProps } from '../timeline/VideoProps.ts';
import { VideoClock } from '../video/VideoClock.ts';
import type { CutJson } from './cutCards.ts';
import { rebaseSegments, sliceEffects, sliceGauges, sliceShots, type Slice } from './sliceTimeline.ts';

function indexOf(segments: readonly SegmentJson[], lineId: string): number {
  const index = segments.findIndex((segment) => segment.lineId === lineId);
  if (index < 0) throw new DomainError(`a fala ${lineId} não está no vídeo`);
  return index;
}

function checkFollows(lineIds: readonly string[], indexes: readonly number[]): void {
  const broken = indexes.findIndex((index, at) => index !== indexes[0]! + at);
  if (broken < 0) return;
  throw new DomainError(`as falas de uma parte precisam ser seguidas no vídeo (a fala ${lineIds[broken]} não vem logo depois de ${lineIds[broken - 1]})`);
}

// The part's segments, refusing an unknown line, a gap or a first line that goes on with the scene before it.
function partSegments(segments: readonly SegmentJson[], lineIds: readonly string[]): SegmentJson[] {
  if (lineIds.length === 0) throw new DomainError('a parte não tem falas');
  const indexes = lineIds.map((lineId) => indexOf(segments, lineId));
  checkFollows(lineIds, indexes);
  const first = indexes[0]!;
  if (first > 0 && segments[first - 1]!.sceneKey === segments[first]!.sceneKey) {
    throw new DomainError(`a parte precisa começar numa fala que abre cena (a fala ${lineIds[0]} continua a cena anterior)`);
  }
  return segments.slice(first, first + indexes.length);
}

function sliceOf(segments: readonly SegmentJson[]): Slice {
  const [first, last] = [segments[0]!, segments.at(-1)!];
  return { from: first.start, to: last.start + last.totalDuration, sceneKey: first.sceneKey };
}

/** A part: its lines, one after the other, and where its bed comes from (without one, the cut has no music). */
export type PartLines = Readonly<{ lineIds: readonly string[]; music?: PartMusic }>;

// The bed restarts with the part and runs to the end of its call card; it ducks under the part's own speech.
function musicOf(source: PartMusic | undefined, slice: Slice, part: Pick<VideoProps, 'segments' | 'totalFrames' | 'cut'>): Pick<VideoProps, 'music'> {
  const clock = VideoClock.forProps(part);
  const speech = part.segments.map(({ start, lineDuration }) => ({ from: start, to: start + lineDuration }));
  const music = source?.({ from: slice.from, to: slice.to, cutEnd: clock.toTimeline(clock.durationInFrames()) }, speech);
  return music === undefined ? {} : { music };
}

// Shots and gauges only when the full video has them: a cut of a video without them has no such keys.
function tracksOf(full: VideoProps, slice: Slice): Pick<VideoProps, 'shots' | 'gauges'> {
  const gauges = full.gauges && sliceGauges(full.gauges, slice);
  return { ...(full.shots ? { shots: sliceShots(full.shots, slice) } : {}), ...(gauges ? { gauges } : {}) };
}

// The full video's fields that the cut remakes (or leaves out when the full video has none).
function withoutTracks(full: VideoProps): VideoProps {
  const copy = { ...full };
  delete copy.shots;
  delete copy.gauges;
  delete copy.music;
  delete copy.cut;
  return copy;
}

/**
 * A part of an episode as its own video: the same segments (voices, words, timing) of the full timeline, rebased to the
 * part's first line, with the shot and the gauges on screen there, its sound effects, its own music bed and its cards.
 * The part's first line must open a scene, so the stage there is whole.
 */
export function partCut(full: VideoProps, part: PartLines, cut: CutJson): VideoProps {
  const own = partSegments(full.segments, part.lineIds);
  const slice = sliceOf(own);
  const timed = { segments: rebaseSegments(own, slice), totalFrames: slice.to - slice.from, cut };
  return { ...withoutTracks(full), ...timed, soundEffects: sliceEffects(full.soundEffects, slice), ...tracksOf(full, slice), ...musicOf(part.music, slice, timed) };
}
