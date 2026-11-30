import type { PaidVoice, CastCatalog, CastChoice, CastDocument, CharacterFile, CharacterProblem, CharacterSaved, CharacterVoice, ProjectVoice, VoiceSample } from '../../../shared/cast.ts';
import type { MediaCore, MediaFiles, SampleVoice } from '../../ports/MediaCore.ts';
import type { ProjectDisk } from '../../ports/ProjectDisk.ts';
import { translate } from '../../text.ts';
import type { FolderGrants } from '../FolderGrants.ts';
import type { FolderQueue } from '../FolderQueue.ts';
import { StudioError } from '../StudioError.ts';
import { blankCharacter, refuseLeftOver } from './blankCharacter.ts';
import { languageOf, memberOf, presetFile, presetsOf, projectVoiceOf, savedFile, voiceTuningOf } from './castFiles.ts';
import { castIdsOf, isObject, projectOf, scriptOf, type Json } from './projectJson.ts';
import { modelNeeded, type LocalVoiceReady } from './localVoice.ts';
import { SampleShelf } from './samples.ts';

/**
 * `saves`: the writes of each folder, one after the other (shared with the script editor); `keyOf`: a voice service's
 * key, read in main; `samples`: where the samples are kept (a folder the media scheme serves).
 */
type Dependencies = Readonly<{
  core: MediaCore; disk: ProjectDisk; files: MediaFiles; grants: FolderGrants; saves: FolderQueue;
  keyOf: (service: PaidVoice) => Promise<string | undefined>;
  /** False in rehearsal: no key is needed, so the Gemini voice is always choosable. */
  needsKey: boolean;
  samples: string;
  /** Whether the voices are being made now: the voice worker runs one job at a time, so a sample waits for it. */
  voicesBusy: () => boolean;
  localVoiceReady: LocalVoiceReady;
}>;

/** The Cast stage: the project's characters, checked by core's rig catalog before each save, and their voice samples. */
export class CastService {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  catalog(): Promise<CastCatalog> {
    return this.#dependencies.core.catalog();
  }

  async read(folder: string): Promise<CastDocument> {
    const { disk, core, grants } = this.#dependencies;
    const path = grants.require(folder);
    const [project, script] = await Promise.all([projectOf(disk, path), scriptOf(disk, path)]);
    const members = await Promise.all(castIdsOf(project).map((id) => memberOf({ disk, folder: path }, id, script.lines)));
    const [presets, items] = await Promise.all([presetsOf(core, languageOf(project)), core.items(path)]);
    const voicesGenerating = this.#dependencies.voicesBusy();
    const geminiKey = !this.#dependencies.needsKey || (await this.#dependencies.keyOf('gemini')) !== undefined;
    return { folder: path, language: languageOf(project), voice: projectVoiceOf(project), members, presets, stages: items.stages, voicesGenerating, geminiKey };
  }

  check(character: CharacterFile): Promise<readonly CharacterProblem[]> {
    return this.#dependencies.core.checkCharacter(savedFile(character));
  }

  /** Nothing is written while core finds a problem; the file is replaced atomically. */
  save(folder: string, character: CharacterFile): Promise<CharacterSaved> {
    return this.#serially(folder, async (path) => {
      if (!castIdsOf(await projectOf(this.#dependencies.disk, path)).includes(character.id)) throw notInCast(character.id);
      const problems = await this.check(character);
      if (problems.length === 0) await this.#dependencies.disk.writeJson(path, `cast/${character.id}.json`, savedFile(character));
      return { saved: problems.length === 0, problems, document: await this.read(path) };
    });
  }

  add(folder: string, choice: CastChoice): Promise<CastDocument> {
    return this.#serially(folder, (path) => this.#add(path, choice));
  }

  async #add(path: string, choice: CastChoice): Promise<CastDocument> {
    const project = await projectOf(this.#dependencies.disk, path);
    const file = await this.#newFile(project, choice);
    if (castIdsOf(project).includes(file.id)) throw new StudioError('invalid-request', translate('cast.alreadyIn', { id: file.id }));
    if (choice.rig) await refuseLeftOver(this.#dependencies.files, path, { id: file.id, cast: castIdsOf(project) });
    const problems = await this.check(file);
    if (problems.length > 0) throw new StudioError('invalid-request', translate('cast.invalidNew'), problems.map(({ path: field, message }) => `${field}: ${message}`));
    await this.#keepOrWrite(path, file);
    await this.#writeProject(path, { ...project, cast: [...castIdsOf(project), file.id] });
    return this.read(path);
  }

  /** The file stays in cast/: only project.json forgets it (refused while a line says it, or for the last one). */
  remove(folder: string, id: string): Promise<CastDocument> {
    return this.#serially(folder, (path) => this.#remove(path, id));
  }

  async #remove(path: string, id: string): Promise<CastDocument> {
    const { disk } = this.#dependencies;
    const [project, script] = await Promise.all([projectOf(disk, path), scriptOf(disk, path)]);
    const said = script.lines.filter(({ speaker }) => speaker === id).length;
    if (said > 0) throw new StudioError('invalid-request', translate('cast.stillSpeaks', { id, count: said }));
    const rest = castIdsOf(project).filter((member) => member !== id);
    if (rest.length === 0) throw new StudioError('invalid-request', translate('cast.lastOne'));
    await this.#writeProject(path, { ...project, cast: rest });
    return this.read(path);
  }

  voice(folder: string, voice: ProjectVoice): Promise<CastDocument> {
    return this.#serially(folder, async (path) => {
      const project = await projectOf(this.#dependencies.disk, path);
      const model = voice.provider === 'qwen' && voice.model ? { model: voice.model } : {};
      // The pace, pause and emotion stay as they were unless this change says them.
      const tuning = { ...voiceTuningOf(isObject(project.voice) ? project.voice : {}), ...voiceTuningOf(voice) };
      await this.#writeProject(path, { ...project, voice: { provider: voice.provider, ...model, ...tuning } });
      return this.read(path);
    });
  }

  /** Said once with the project's voice service and kept (the same voice, style and text plays again at once). */
  async sample(folder: string, voice: CharacterVoice, text: string): Promise<VoiceSample> {
    const { disk, grants, samples } = this.#dependencies;
    const project = await projectOf(disk, grants.require(folder));
    const service = await this.#sampleVoice(projectVoiceOf(project));
    const language = languageOf(project);
    return new SampleShelf(samples, this.#dependencies).said({ service, voice, text, language });
  }

  async #sampleVoice({ provider, model }: ProjectVoice): Promise<SampleVoice> {
    if (provider === 'recording') throw new StudioError('unavailable', translate('cast.sampleOfRecording'));
    if (provider === 'qwen' && !(await this.#dependencies.localVoiceReady(model))) throw modelNeeded();
    if (provider === 'qwen') return { provider, model };
    return { provider, key: await this.#dependencies.keyOf(provider) };
  }

  async #newFile(project: Json, choice: CastChoice): Promise<CharacterFile> {
    const language = languageOf(project);
    if (choice.preset) return presetFile(await presetsOf(this.#dependencies.core, language), choice.preset);
    return blankCharacter(choice, await this.#dependencies.core.catalog(), language);
  }

  // A character file already in cast/ (taken out of the project before) comes back as it was.
  async #keepOrWrite(folder: string, file: CharacterFile): Promise<void> {
    if (await this.#dependencies.files.exists(folder, `cast/${file.id}.json`)) return;
    await this.#dependencies.disk.writeJson(folder, `cast/${file.id}.json`, savedFile(file));
  }

  // A granted folder's write, after the folder's other writes (the script editor's and the other stages').
  #serially<T>(folder: string, write: (path: string) => Promise<T>): Promise<T> {
    const path = this.#dependencies.grants.require(folder);
    return this.#dependencies.saves.run(path, () => write(path));
  }

  #writeProject(folder: string, project: Json): Promise<void> {
    return this.#dependencies.disk.writeJson(folder, 'project.json', project);
  }
}

const notInCast = (id: string) => new StudioError('invalid-request', translate('cast.notInCast', { id }));
