import { musicCues, type MusicCueJson } from '../../domain/music/MusicPlan.ts';
import type { MusicChange, MusicChoice } from '../../domain/music/MusicSettings.ts';
import type { MusicTrack } from '../../domain/music/MusicTrack.ts';
import type { Project } from '../../domain/project/Project.ts';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';
import { Fps } from '../../domain/values/Time.ts';
import type { MusicLibrary } from '../ports/MusicLibrary.ts';

/** Where the video finds a pack track: the render stages it there (`music/<id>.ogg`) from the music library. */
export const stagedMusicPath = (track: MusicTrack): string => `music/${track.id}.ogg`;

type Timed = Readonly<{ segments: readonly SegmentJson[]; totalFrames: number }>;

// The project choice plays from frame 0; each line that sets music changes it from its start (a line at frame 0 wins).
function changesOf(project: Project, segments: readonly SegmentJson[]): MusicChange[] {
  const own = project.music();
  const lines = project.script().lines().each();
  const fromLines = lines.flatMap((line, index) => {
    const choice = line.music();
    return choice === undefined ? [] : [{ frame: segments[index]!.start, choice }];
  });
  return [...(own === undefined ? [] : [{ frame: 0, choice: own }]), ...fromLines];
}

// A pack track by id, or, without one, the audience default (general without an audience).
function trackOf(project: Project, library: MusicLibrary, id: string | undefined): MusicTrack | undefined {
  return id === undefined ? library.defaultFor(project.audience() ?? 'general') : library.track(id);
}

// An own file plays from its project path; a pack track from its staged path; without the pack, only an own file plays.
function resolverOf(project: Project, library: MusicLibrary | undefined) {
  return (choice: Exclude<MusicChoice, false>): string | undefined => {
    if (choice.file !== undefined) return choice.file;
    const track = library && trackOf(project, library, choice.track);
    return track ? stagedMusicPath(track) : undefined;
  };
}

/** The music cues of the video: none for a project without audience nor music (as before the option). */
export function timelineMusic(project: Project, timed: Timed, library?: MusicLibrary): MusicCueJson[] {
  const speech = timed.segments.map((segment) => ({ from: segment.start, to: segment.start + segment.lineDuration }));
  const input = { changes: changesOf(project, timed.segments), speech, totalFrames: timed.totalFrames, fps: Fps.DEFAULT.value() };
  return musicCues({ ...input, audience: project.audience(), resolve: resolverOf(project, library) });
}
