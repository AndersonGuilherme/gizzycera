import { join } from 'node:path';
import { MAXIMUM_RECORDING_BYTES, type VoiceLine, type VoiceProgress, type VoicesDocument, type VoiceState } from '../../../shared/voices.ts';
import type { MediaCore, MediaFiles, StageItems } from '../../ports/MediaCore.ts';
import type { ProjectDisk } from '../../ports/ProjectDisk.ts';
import { translate } from '../../text.ts';
import type { FolderGrants } from '../FolderGrants.ts';
import type { FolderQueue } from '../FolderQueue.ts';
import { StudioError } from '../StudioError.ts';
import { characterOf, projectVoiceOf } from './castFiles.ts';
import { refuseWithoutModel, type LocalVoiceReady } from './localVoice.ts';
import { mediaUrlOf } from './mediaUrls.ts';
import { OneJob } from './OneJob.ts';
import { voiceProgress } from './voiceProgress.ts';
import type { VoiceSource } from './voiceSource.ts';
import { castIdsOf, lineIn, projectOf, scriptOf, type ScriptLine } from './projectJson.ts';

/**
 * `saves`: each folder's writes in turn (shared with the script editor); `source`: what a project voice speaks with now
 * (a paid voice's key, read in main, or the free local voice in its place; a take is used whatever the voice).
 */
type Dependencies = Readonly<{
  core: MediaCore; disk: ProjectDisk; files: MediaFiles; grants: FolderGrants; saves: FolderQueue;
  source: (provider: string) => Promise<VoiceSource>;
  localVoiceReady: LocalVoiceReady;
  progress: (progress: VoiceProgress) => void;
}>;

const takeOf = (lineId: string) => `recordings/${lineId}.wav`;

function stateOf(lineId: string, items: StageItems['voices']): VoiceState {
  if (items.stale.includes(lineId)) return 'stale';
  return items.missing.includes(lineId) ? 'missing' : 'done';
}

/** The Voices stage: every line's audio, made by the project voice or taken from the person's own recording. */
export class VoiceService {
  readonly #dependencies: Dependencies;
  readonly #job = new OneJob();

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async read(folder: string): Promise<VoicesDocument> {
    const { disk, core, grants } = this.#dependencies;
    const path = grants.require(folder);
    const [project, script, items] = await Promise.all([projectOf(disk, path), scriptOf(disk, path), core.items(path)]);
    const [names, { provider }] = [await this.#names(path, castIdsOf(project)), projectVoiceOf(project)];
    const lines = await Promise.all(script.lines.map((line, index) => this.#lineOf(path, { line, number: index + 1, names, items: items.voices })));
    const pending = lines.filter(({ state }) => state !== 'done').length;
    const [generating, { freeVoice }] = [this.#job.running(), await this.#dependencies.source(provider)];
    return { folder: path, provider, lines, pending, dollars: items.voiceDollars, stages: items.stages, generating, freeVoice };
  }

  /** Every pending line (`lineId` absent) or that one line, made again; one job at a time, cancellable between lines. */
  generate(folder: string, lineId?: string): Promise<VoicesDocument> {
    const path = this.#dependencies.grants.require(folder);
    return this.#job.run(async (signal) => {
      if (lineId !== undefined) lineIn((await scriptOf(this.#dependencies.disk, path)).lines, lineId);
      const ids = lineId === undefined ? await this.#pending(path) : [lineId];
      await refuseWithoutModel(this.#dependencies, path, { ids, takes: true, standIn: (await this.#source(path)).freeVoice !== null });
      return this.#made(path, lineId, signal);
    });
  }

  cancel(): boolean {
    return this.#job.cancel();
  }

  /** On quit: the job in flight is cancelled and waited for, at most `milliseconds`. */
  stop(milliseconds: number): Promise<void> {
    return this.#job.stop(milliseconds);
  }

  /** Whether a voice job (all pending, one line, a take) is running now. */
  generating(): boolean {
    return this.#job.running();
  }

  /** Resolves when the job in flight (if any) has really ended, even after a cancel answered at once (the render waits for it). */
  ended(): Promise<void> {
    return this.#job.ended();
  }

  /** The take must be a 16-bit PCM WAV; it is saved as recordings/<id>.wav and the line is made from it at once. */
  record(folder: string, lineId: string, wav: Uint8Array): Promise<VoicesDocument> {
    const { disk, grants, core, files, saves } = this.#dependencies;
    const path = grants.require(folder);
    return this.#job.run(async (signal) => {
      lineIn((await scriptOf(disk, path)).lines, lineId);
      if (wav.byteLength > MAXIMUM_RECORDING_BYTES) throw new StudioError('invalid-request', translate('voices.tooLong'));
      await core.checkWav(wav).catch((error: unknown) => {
        throw new StudioError('invalid-request', translate('voices.notAWav'), [error instanceof Error ? error.message : String(error)]);
      });
      await saves.run(path, () => files.write(path, takeOf(lineId), wav));
      return this.#made(path, lineId, signal);
    });
  }

  /** Without its take, the line goes back to the project voice. */
  unrecord(folder: string, lineId: string): Promise<VoicesDocument> {
    const { disk, grants, files, saves } = this.#dependencies;
    const path = grants.require(folder);
    return this.#job.run(async (signal) => {
      lineIn((await scriptOf(disk, path)).lines, lineId);
      await refuseWithoutModel(this.#dependencies, path, { ids: [lineId], takes: false, standIn: (await this.#source(path)).freeVoice !== null });
      await saves.run(path, () => files.remove(path, takeOf(lineId)));
      return this.#made(path, lineId, signal);
    });
  }

  // Inside the job: the lines made, with progress; the end is told once the work really ends (a screen opened later reloads).
  async #made(path: string, lineId: string | undefined, signal: AbortSignal): Promise<VoicesDocument> {
    const progress = voiceProgress(this.#dependencies.progress, lineId ?? '');
    try {
      const { key, freeVoice } = await this.#source(path);
      await this.#dependencies.core.generateVoices(path, { only: lineId, key, localStandIn: freeVoice !== null, signal, onLine: progress.line });
      return await this.read(path);
    } finally {
      progress.ended();
    }
  }

  async #pending(folder: string): Promise<readonly string[]> {
    const { voices } = await this.#dependencies.core.items(folder);
    return [...voices.stale, ...voices.missing];
  }

  async #lineOf(folder: string, context: Readonly<{ line: ScriptLine; number: number; names: ReadonlyMap<string, string>; items: StageItems['voices'] }>): Promise<VoiceLine> {
    const { line, number, names, items } = context;
    const { files } = this.#dependencies;
    const [version, recorded] = await Promise.all([files.modified(folder, `voice/${line.id}.wav`), files.exists(folder, takeOf(line.id))]);
    const audio = version === undefined ? null : mediaUrlOf(join(folder, 'voice', `${line.id}.wav`), version);
    const speaker = String(line.speaker);
    return { lineId: line.id, number, speaker, speakerName: names.get(speaker) ?? speaker, text: String(line.text), state: stateOf(line.id, items), recorded, audio };
  }

  async #names(folder: string, ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const read = (id: string) => this.#dependencies.disk.readJson(folder, `cast/${id}.json`).catch(() => ({}));
    const files = await Promise.all(ids.map(async (id) => characterOf(id, await read(id))));
    return new Map(files.map(({ id, name }) => [id, name]));
  }

  async #source(folder: string): Promise<VoiceSource> {
    return this.#dependencies.source(projectVoiceOf(await projectOf(this.#dependencies.disk, folder)).provider);
  }
}
