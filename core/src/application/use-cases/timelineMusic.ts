import { musicCues, type MusicCueJson } from '../../domain/music/MusicPlan.ts';
import { recutChanges, type PartMusic } from '../../domain/music/recutMusic.ts';
import type { MusicChange, MusicChoice } from '../../domain/music/MusicSettings.ts';
import type { MusicTrack } from '../../domain/music/MusicTrack.ts';
import type { Project } from '../../domain/project/Project.ts';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';
import { Fps } from '../../domain/values/Time.ts';
import { VideoClock } from '../../domain/video/VideoClock.ts';
import type { MusicLibrary } from '../ports/MusicLibrary.ts';

/** The folder of the video reserved for the pack: an own file is never staged there, so the two never swap. */
export const PACK_FOLDER = 'music-pack';
/** Where the video finds a pack track: the render stages it there (`music-pack/<id>.ogg`) from the music library. */
export const stagedMusicPath = (track: MusicTrack): string => `${PACK_FOLDER}/${track.id}.ogg`;
const resolvedParts = (parts: readonly string[], part: string): readonly string[] => {
  if (part === '..') return parts.slice(0, -1);
  return part === '.' || part === '' ? parts : [...parts, part];
};

/** Whether a file path lands in the pack folder once `.`/`..` segments are resolved, whatever the letter case. */
export const inPackFolder = (file: string): boolean => file.split(/[/\\]/).reduce(resolvedParts, [] as readonly string[])[0]?.toLowerCase() === PACK_FOLDER;

type Settings = Exclude<MusicChoice, false>;

type Timed = Readonly<{ segments: readonly SegmentJson[]; totalFrames: number }>;

// The project choice plays from frame 0; each line that sets music changes it from its start (a line at frame 0 wins).
function changesOf(project: Project, segments: readonly SegmentJson[]): MusicChange[] {
  const own = project.music();
  const lines = project.script().lines().each();
  const fromLines = lines.flatMap((line, index) => {
    const choice = line.music();
    return choice === undefined ? [] : [{ frame: segments[index]!.start, choice }];
  });
  return inheriting([...(own === undefined ? [] : [{ frame: 0, choice: own }]), ...fromLines]);
}

const volumeOnly = (choice: MusicChoice): choice is Settings => choice !== false && choice.track === undefined && choice.file === undefined;

// A choice with only a volume keeps the bed playing (the track or file of the change before it), louder or quieter;
// after `false` or with nothing before, it is the audience default at that volume.
function inheriting(changes: readonly MusicChange[]): MusicChange[] {
  return changes.reduce<MusicChange[]>((done, change) => {
    const previous = done.at(-1)?.choice;
    const choice = volumeOnly(change.choice) && previous ? { ...previous, volume: change.choice.volume } : change.choice;
    return [...done, { ...change, choice }];
  }, []);
}

// A pack track by id, or, without one, the audience default (general without an audience).
function trackOf(project: Project, library: MusicLibrary, id: string | undefined): MusicTrack | undefined {
  return id === undefined ? library.defaultFor(project.audience() ?? 'general') : library.track(id);
}

// An own file plays from its project path (never from the pack folder: the check names it); a pack track from its staged path; without the pack, only an own file plays.
function resolverOf(project: Project, library: MusicLibrary | undefined) {
  return (choice: Settings): string | undefined => {
    if (choice.file !== undefined) return inPackFolder(choice.file) ? undefined : choice.file;
    const track = library && trackOf(project, library, choice.track);
    return track ? stagedMusicPath(track) : undefined;
  };
}

// The bed plays to the end of the video, the still tail after the last word included, so its fade out ends with the
// video; its frames count from the timeline start (the lead-in before it stays silent, the fade in starts with the first word).
function framesToVideoEnd(timelineFrames: number): number {
  const clock = VideoClock.of(timelineFrames);
  return clock.toTimeline(clock.durationInFrames());
}

/** The music cues of the video: none for a project without audience nor music (as before the option). */
export function timelineMusic(project: Project, timed: Timed, library?: MusicLibrary): MusicCueJson[] {
  const speech = timed.segments.map((segment) => ({ from: segment.start, to: segment.start + segment.lineDuration }));
  const input = { changes: changesOf(project, timed.segments), speech, totalFrames: framesToVideoEnd(timed.totalFrames), fps: Fps.DEFAULT.value() };
  return musicCues({ ...input, audience: project.audience(), resolve: resolverOf(project, library) });
}

/**
 * The bed of a part cut of the full timeline `timed`: the same changes (track, audience base level, volume) seen from the
 * part, so the cut plays the same track from its own start, faded in and out and ducked under its own speech.
 */
export function partMusic(project: Project, timed: Timed, library?: MusicLibrary): PartMusic {
  const changes = changesOf(project, timed.segments);
  return (range, speech) => musicCues({
    changes: recutChanges(changes, range), speech, totalFrames: range.cutEnd, fps: Fps.DEFAULT.value(), audience: project.audience(), resolve: resolverOf(project, library),
  });
}
