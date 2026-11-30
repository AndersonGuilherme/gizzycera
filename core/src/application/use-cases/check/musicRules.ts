import type { MusicChoice } from '../../../domain/music/MusicSettings.ts';
import { isMusicFile, MUSIC_FILE_EXTENSIONS, VOLUME_FACTOR_RANGE } from '../../../domain/music/MusicSettings.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { closeMatches } from '../../../domain/stage/closeMatches.ts';
import { ProjectPath } from '../../../domain/values/ProjectPath.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';
import { inPackFolder, PACK_FOLDER } from '../timelineMusic.ts';
import { refusalMessage, type Problem, type ProjectRule } from './CheckRule.ts';

type Settings = Exclude<MusicChoice, false>;
/** A music choice and where it is written: `line` empty for project.json. */
type Placed = Readonly<{ line: string; settings: Settings }>;
type Context = Readonly<{ library: MusicLibrary; project: Project }>;

const AUDIENCE_NAMES: Readonly<Record<Audience, string>> = { general: 'geral', kids: 'infantil' };

function choicesOf(project: Project): Placed[] {
  const own = project.music();
  const lines = project.script().lines().each();
  const fromLines = lines.flatMap((line) => {
    const settings = line.music();
    return settings ? [{ line: line.id(), settings }] : [];
  });
  return [...(own ? [{ line: '', settings: own }] : []), ...fromLines];
}

function trackProblem(library: MusicLibrary, id: string | undefined): string[] {
  if (id === undefined || library.track(id)) return [];
  const close = closeMatches(id, library.tracks().map((track) => track.id));
  const hint = close.length > 0 ? ` (parecidas: ${close.join(', ')})` : '';
  return [`a trilha "${id}" não existe no pacote de músicas${hint}`];
}

function pathProblem(file: string): string[] {
  try {
    ProjectPath.of(file);
    return [];
  } catch (error) {
    return [`music.file: ${refusalMessage(error)}`];
  }
}

const FORMATS = `${MUSIC_FILE_EXTENSIONS.slice(0, -1).join(', ')} ou ${MUSIC_FILE_EXTENSIONS.at(-1)}`;
const formatProblem = (file: string): string[] => (isMusicFile(file) ? [] : [`music.file: ${file} não é um formato de áudio aceito (use ${FORMATS})`]);

function fileProblem({ project }: Context, file: string | undefined): string[] {
  if (file === undefined) return [];
  const refused = [...pathProblem(file), ...formatProblem(file)];
  if (refused.length > 0) return refused;
  if (project.absentFiles().includes(file)) return [`music.file: ${file} não foi encontrado na pasta do projeto`];
  return inPackFolder(file) ? [`music.file: a pasta ${PACK_FOLDER}/ é reservada às trilhas do pacote; mova "${file}" para outra pasta`] : [];
}

function volumeProblem(volume: number | undefined): string[] {
  const { min, max } = VOLUME_FACTOR_RANGE;
  if (volume === undefined || (volume >= min && volume <= max)) return [];
  return [`music.volume ${volume} fora do intervalo ${min}–${max}`];
}

function problemsOf(context: Context, { track, file, volume }: Settings): string[] {
  const both = track !== undefined && file !== undefined ? ['use "track" ou "file", não os dois'] : [];
  return [...both, ...trackProblem(context.library, track), ...fileProblem(context, file), ...volumeProblem(volume)];
}

// A line problem is tagged with the line id; a project.json one names its file and field, as the load errors do.
const inProjectFile = (message: string): string => `project.json › ${message.startsWith('music') ? message : `music: ${message}`}`;
const asProblems = (placed: Placed, messages: readonly string[]): Problem[] =>
  messages.map((message) => ({ line: placed.line, message: placed.line ? message : inProjectFile(message) }));

/** Errors: an unknown pack track (with the close ids), an own file outside the project, missing or of another format, a volume out of range. */
export function musicErrorRule(library: MusicLibrary): ProjectRule {
  return (project) => choicesOf(project).flatMap((placed) => asProblems(placed, problemsOf({ library, project }, placed.settings)));
}

/** Warning: a pack track whose tone does not suit the project audience (no horror bed under a kids' cartoon). */
export function musicAudienceRule(library: MusicLibrary): ProjectRule {
  return (project) => {
    const audience = project.audience();
    if (!audience) return [];
    const unsuited = (placed: Placed) => {
      const track = placed.settings.track === undefined ? undefined : library.track(placed.settings.track);
      return track && !track.audiences.includes(audience) ? [`a trilha "${track.id}" não combina com o público ${AUDIENCE_NAMES[audience]}`] : [];
    };
    return choicesOf(project).flatMap((placed) => asProblems(placed, unsuited(placed)));
  };
}
