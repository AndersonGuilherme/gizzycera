import { currentRigId } from 'gizzycera-core/src/domain/cast/formerRigIds.ts';
import type { MusicChoice } from '../../shared/music.ts';
import type { EditorCastMember, EditorReport, SceneProblem, ScriptDocument, ScriptJson, Vocabulary } from '../../shared/script.ts';
import type { ProjectDisk } from '../ports/ProjectDisk.ts';
import type { ScriptCore } from '../ports/ScriptCore.ts';
import { editorProblemOf, movesOf } from './editorProblems.ts';
import type { FolderQueue } from './FolderQueue.ts';
import { SCRIPT_FILE, scriptIn } from './scriptFile.ts';
import type { FolderGrants } from './FolderGrants.ts';

/** `saves`: the writes of each folder, one after the other (shared with the Cast, Scenarios and Voices stages). */
type Dependencies = Readonly<{ core: ScriptCore; disk: ProjectDisk; grants: FolderGrants; saves: FolderQueue }>;
type Json = Readonly<Record<string, unknown>>;

// A cast id names a file (cast/<id>.json): only a plain name is read, never a path.
const PLAIN_ID = /^[a-z0-9][a-z0-9_-]*$/i;
const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The script editor's files: it reads a project as JSON (a broken one still opens), saves the script and checks it. */
// What the line pause comes from (who watches, the project's own pause) and the music bed, when the project says them.
const AUDIENCES: readonly unknown[] = ['general', 'kids'];
// Where core's self-review of a generated script goes (core's REVIEW_REPORT).
const REVIEW_FILE = 'output/revisao-do-roteiro.md';

function pacingOf(project: Json): Pick<ScriptDocument, 'audience' | 'linePause' | 'music'> {
  const voice = isObject(project.voice) ? project.voice : {};
  const audience = AUDIENCES.includes(project.audience) ? { audience: project.audience as 'general' | 'kids' } : {};
  const music = project.music === false || isObject(project.music) ? { music: project.music as MusicChoice } : {};
  return { ...audience, ...(typeof voice.linePause === 'number' ? { linePause: voice.linePause } : {}), ...music };
}

export class ScriptService {
  readonly #dependencies: Dependencies;
  // The folders whose script.json was already kept as .bak in this run.
  readonly #backedUp = new Set<string>();

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async read(folder: string): Promise<ScriptDocument> {
    const { disk, grants } = this.#dependencies;
    const path = grants.require(folder);
    const project = (await disk.readJson(path, 'project.json')) as Json;
    const script = await scriptIn(disk, path);
    const profile = { title: textOf(project.title), format: textOf(project.format), aspect: textOf(project.aspect), language: textOf(project.language) };
    const review = await disk.readText(path, REVIEW_FILE);
    return { folder: path, ...profile, ...pacingOf(project), cast: await this.#cast(path, project.cast), script, ...(review === undefined ? {} : { review }) };
  }

  /**
   * script.json is replaced atomically, then the project is checked as it is now on disk. The writes of a folder run one
   * after the other (the newest always lands last); the first save of a run keeps the file as script.json.bak, and a
   * file that is not a script is never saved over.
   */
  async save(folder: string, script: ScriptJson): Promise<EditorReport> {
    const path = this.#dependencies.grants.require(folder);
    return this.#dependencies.saves.run(path, () => this.#save(path, script));
  }

  /** Waits for every write in flight of every stage (the app waits for them before it quits). */
  settled(): Promise<void> {
    return this.#dependencies.saves.settled();
  }

  async check(folder: string): Promise<EditorReport> {
    const path = this.#dependencies.grants.require(folder);
    return this.#report(path, await scriptIn(this.#dependencies.disk, path));
  }

  vocabulary(): Promise<Vocabulary> {
    return this.#dependencies.core.vocabulary();
  }

  checkScene(scene: unknown): Promise<readonly SceneProblem[]> {
    return this.#dependencies.core.checkScene(scene);
  }

  async #save(folder: string, script: ScriptJson): Promise<EditorReport> {
    const { disk } = this.#dependencies;
    if (!this.#backedUp.has(folder)) {
      await scriptIn(disk, folder);
      await disk.backup(folder, SCRIPT_FILE);
      this.#backedUp.add(folder);
    }
    await disk.writeJson(folder, SCRIPT_FILE, script);
    return this.#report(folder, script);
  }

  async #report(folder: string, script: ScriptJson): Promise<EditorReport> {
    const { core } = this.#dependencies;
    const [validation, stages] = await Promise.all([core.validate(folder), core.stages(folder)]);
    const place = (problems: typeof validation.errors) => problems.map((problem) => editorProblemOf(problem, script));
    return { errors: place(validation.errors), warnings: place(validation.warnings), stages, moves: movesOf(validation, script) };
  }

  async #cast(folder: string, ids: unknown): Promise<readonly EditorCastMember[]> {
    const plain = (Array.isArray(ids) ? ids : []).map(textOf).filter((id) => PLAIN_ID.test(id));
    const handed = await this.#dependencies.core.rigsWithHands();
    return Promise.all(plain.map((id) => this.#member(folder, id, handed)));
  }

  async #member(folder: string, id: string, handed: readonly string[]): Promise<EditorCastMember> {
    const json = (await this.#dependencies.disk.readJson(folder, `cast/${id}.json`).catch(() => ({}))) as Json;
    const body = typeof json.rig === 'string' || isObject(json.parameters);
    // A file written before the rename (rig "giz") is drawn as the rig it is now, with its hands.
    const rig = currentRigId(textOf(json.rig));
    const look = typeof json.rig === 'string' ? { rig, parameters: isObject(json.parameters) ? json.parameters : {} } : {};
    return { id, name: textOf(json.name) || id, body, hands: body && handed.includes(rig), ...look } as EditorCastMember;
  }
}
