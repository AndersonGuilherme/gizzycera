import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import type { CastFile, FailedDraft, KeptSettings, ProjectFiles, ProjectFolder, StoredProject } from '../../application/ports/ProjectFolder.ts';
import { MOTION_MODES } from '../../domain/camera/MotionMode.ts';
import { AUDIENCES } from '../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../domain/project/Project.ts';
import type { MusicChoice } from '../../domain/music/MusicSettings.ts';
import { CharacterId } from '../../domain/values/CharacterId.ts';
import { musicChoiceSchema } from '../schema/musicChoiceSchema.ts';
import { storedSeries, writeDraftSeries } from './draftSeries.ts';
import { realPathInside } from './insideProject.ts';
import { optionalJsonIn, readJson } from './projectJsonFiles.ts';

const IDEA = 'idea.json';
const EPISODE = 'episode.json';

const asJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

// A missing or broken project.json keeps nothing: the regenerated project is validated anyway.
async function storedJson(folder: string): Promise<Readonly<Record<string, unknown>>> {
  const reading = Promise.resolve(folder)
    .then((project) => readFile(realPathInside(project, 'project.json'), 'utf8'))
    .then((text) => JSON.parse(text) as unknown);
  const json = await reading.catch(() => undefined);
  return typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
}

// The first `<folder>.draft`, `<folder>-2.draft`… that does not exist yet: a draft never overwrites an earlier one.
async function freeDraft(base: string, attempt = 1): Promise<string> {
  const target = `${base}${attempt === 1 ? '' : `-${attempt}`}.draft`;
  const taken = await access(target).then(() => true, () => false);
  return taken ? freeDraft(base, attempt + 1) : target;
}

const castIdsOf = (project: Readonly<Record<string, unknown>>) => (Array.isArray(project.cast) ? project.cast.filter((id): id is string => typeof id === 'string') : []);

// Defence in depth: the id becomes a file name, so only a valid character id (no "/", no "..") is ever written.
function castPath(folder: string, character: CastFile): string {
  return join(folder, 'cast', `${CharacterId.of(character.id).text()}.json`);
}

async function writeFiles(folder: string, files: ProjectFiles): Promise<void> {
  const castPaths = files.cast.map((character) => castPath(folder, character));
  await mkdir(join(folder, 'cast'), { recursive: true });
  const cast = files.cast.map((character, index) => writeFile(castPaths[index]!, asJson(character)));
  const optional = ([[IDEA, files.idea], [EPISODE, files.episode]] as const).flatMap(([file, json]) => (json === undefined ? [] : [writeFile(join(folder, file), asJson(json))]));
  const main = [...optional, writeFile(join(folder, 'project.json'), asJson(files.project))];
  await Promise.all([...main, writeFile(join(folder, 'script.json'), asJson(files.script)), ...cast]);
}

// A JSON answer is kept indented (readable); anything else as the text that came.
function answerFile(answer: string): Readonly<{ name: string; content: string }> {
  try {
    return { name: 'answer.json', content: asJson(JSON.parse(answer)) };
  } catch {
    return { name: 'answer.txt', content: answer };
  }
}

/** Project folders on disk; the drafts go to a temporary folder, a failed one next to the project. */
export class DiskProjectFolder implements ProjectFolder {
  async readIdea(folder: string): Promise<unknown> {
    return readJson(realPathInside(folder, IDEA));
  }

  // The cast ids name files: only valid character ids are read (a "../" never leaves the folder), each at its real path
  // inside the project (a link out of it is refused: what is read here goes to the text AI).
  async storedProject(folder: string): Promise<StoredProject> {
    const inside = async (path: string) => readJson(realPathInside(folder, relative(folder, path)));
    const project = (await inside(join(folder, 'project.json'))) as Readonly<Record<string, unknown>>;
    const cast = (await Promise.all(castIdsOf(project).map((id) => inside(castPath(folder, { id }))))) as CastFile[];
    const [idea, episode, series] = await Promise.all([optionalJsonIn(folder, IDEA), optionalJsonIn(folder, EPISODE), storedSeries(folder, project)]);
    const optional = Object.entries({ idea, episode, series }).filter(([, json]) => json !== undefined);
    return { ...Object.fromEntries(optional), project, cast };
  }

  storedEpisode(folder: string): Promise<unknown> {
    return optionalJsonIn(folder, EPISODE).catch(() => undefined);
  }

  async storedVoice(folder: string): Promise<ProjectVoice | undefined> {
    return ((await storedJson(folder)) as { voice?: ProjectVoice }).voice;
  }

  // Only a known audience, motion or well-formed music choice is kept: anything else is left out, never guessed.
  async storedSettings(folder: string): Promise<KeptSettings> {
    const { audience, motion, music } = await storedJson(folder);
    const parsed = musicChoiceSchema.safeParse(music);
    const kept = { audience: AUDIENCES.find((known) => known === audience), motion: MOTION_MODES.find((known) => known === motion), music: parsed.success ? (parsed.data as MusicChoice) : undefined };
    return Object.fromEntries(Object.entries(kept).filter(([, value]) => value !== undefined)) as KeptSettings;
  }

  // The draft is one folder down in the scratch folder: a series file `../` up from it lands inside the scratch too.
  async staged<T>(files: ProjectFiles, use: (folder: string) => Promise<T>): Promise<T> {
    const root = await mkdtemp(join(tmpdir(), 'gizzy-draft-'));
    const folder = join(root, 'project');
    try {
      await writeFiles(folder, files);
      await writeDraftSeries(root, folder, files);
      return await use(folder);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }

  save(folder: string, files: ProjectFiles): Promise<void> {
    return writeFiles(folder, files);
  }

  /** `<folder>.draft/` (or `<folder>-2.draft/`…): the last answer (answer.json, or answer.txt when it is not JSON) and problems.txt. */
  async keepFailed(folder: string, draft: FailedDraft): Promise<string> {
    const target = await freeDraft(folder.replace(/[/\\]+$/, ''));
    const answer = answerFile(draft.answer);
    await mkdir(target, { recursive: true });
    await writeFile(join(target, answer.name), answer.content);
    await writeFile(join(target, 'problems.txt'), `${draft.problems.join('\n')}\n`);
    return target;
  }
}
