import type { MusicTrack } from '../../../domain/music/MusicTrack.ts';
import { AUDIENCES, type Audience } from '../../../domain/project/Audience.ts';
import type { Language } from '../../../domain/values/Language.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';

type Fields = Readonly<Record<string, unknown>>;

/** The audience a project file names, when it is one of ours (an old or hand-edited file may say anything). */
export const audienceOf = (value: unknown): Audience | undefined => AUDIENCES.find((audience) => audience === value);

/** The tracks the AI may use: those whose tone suits the audience (a kids' video never gets a tense bed), all without one. */
export function offeredTracks(library: MusicLibrary, audience: Audience | undefined): readonly MusicTrack[] {
  return audience === undefined ? library.tracks() : library.tracksFor(audience);
}

const trackLine = (track: MusicTrack, language: Language) => `- ${track.id} (${track.names[language.code()]}; moods: ${track.moods.join(', ')})`;

/** The music the AI may choose, by id with its mood, and how to choose it; empty when no track is offered. */
export function musicReference(tracks: readonly MusicTrack[], audience: Audience | undefined, language: Language): string {
  if (tracks.length === 0) return '';
  return [
    `# Music tracks (use only these ids; they suit ${audience === undefined ? 'any audience' : `the "${audience}" audience`})`,
    ...tracks.map((track) => trackLine(track, language)),
    'Choose the music by the tone of the video and of each scene, from the moods above. Set "project.music" to {"track": id} for the opening bed (or leave it out for none).',
    'A line may change the bed from its start with "music": {"track": id}, or stop it with "music": false: only at a turn of mood, at most once every 60 seconds and never on two consecutive lines. Never set "file" (the person chooses their own music) or "volume".',
  ].join('\n');
}

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

function shapeProblem(choice: Fields): string | undefined {
  if (typeof choice.track !== 'string') return 'use só "track" (um id da lista de músicas) ou false';
  const extra = Object.keys(choice).filter((key) => key !== 'track');
  return extra.length > 0 ? `a IA só escolhe "track" (sem ${extra.join(', ')})` : undefined;
}

function choiceProblem(choice: unknown, offered: readonly string[]): string | undefined {
  if (choice === undefined || choice === false) return undefined;
  if (!isObject(choice)) return 'use só "track" (um id da lista de músicas) ou false';
  const wrong = shapeProblem(choice);
  if (wrong) return wrong;
  return offered.includes(choice.track as string) ? undefined : `a trilha "${String(choice.track)}" não está na lista oferecida (use: ${offered.join(', ')})`;
}

/** What is answered: the project's music (a generated project's), the script's lines, and the lines the answer may echo as they were. */
type Answered = Readonly<{ project?: unknown; lines: readonly Fields[]; kept?: readonly Fields[] }>;

/** What music an answer carries that the AI was not offered (an own file, an unlisted or unsuited track). */
export function musicProblems({ project, lines, kept = [] }: Answered, offered: readonly string[]): string[] {
  const before = new Map(kept.map((line) => [line.id, JSON.stringify(line.music)]));
  const own = isObject(project) ? choiceProblem(project.music, offered) : undefined;
  // A choice the person made and the answer echoes (an own file, say) is theirs, not the AI's.
  const changed = lines.filter((line) => before.get(line.id) !== JSON.stringify(line.music));
  const fromLines = changed.flatMap((line) => {
    const problem = choiceProblem(line.music, offered);
    return problem ? [`fala ${String(line.id)}: music: ${problem}`] : [];
  });
  return [...(own ? [`project.music: ${own}`] : []), ...fromLines];
}
