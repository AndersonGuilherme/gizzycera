import type { GeneratedScript, IdeaFields, Portraits, Presets, ScriptEstimate, ScriptProgress } from '../../shared/projects.ts';
import type { ScriptCore, TextProviderName } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';
import { OneRun } from './textAiRuns.ts';

/**
 * `provider`: the text AI chosen in Settings; `keyOf` reads its key inside the main process (undefined: none saved);
 * `needsKey` false in rehearsal mode; `newFolder` a free folder for the theme in the projects folder; `portraitsFolder`
 * where the drawn portraits are kept.
 */
type Dependencies = Readonly<{
  core: ScriptCore;
  provider: () => Promise<TextProviderName>;
  keyOf: (provider: TextProviderName) => Promise<string | undefined>;
  needsKey: boolean;
  newFolder: (theme: string) => Promise<string>;
  /** Removes a reserved folder that stayed empty (the run was cancelled or failed). */
  release: (folder: string) => Promise<void>;
  portraitsFolder: string;
  progress: (progress: ScriptProgress) => void;
}>;

/** The Idea stage: the ready characters and scenes, their portraits, and the script written by the text AI. */
export class IdeaService {
  readonly #dependencies: Dependencies;
  #portraits: Promise<Portraits | null> | undefined;
  readonly #runs: OneRun;

  /** `runs`: shared with the Script tab's AI, so one text AI run goes at a time (the progress event is shared too). */
  constructor(dependencies: Dependencies, runs: OneRun = new OneRun()) {
    this.#dependencies = dependencies;
    this.#runs = runs;
  }

  presets(): Promise<Presets> {
    return this.#dependencies.core.presets();
  }

  /** Drawn once per run (and kept on disk between runs); null when they cannot be drawn: the picker shows initials. */
  portraits(): Promise<Portraits | null> {
    const { core, portraitsFolder } = this.#dependencies;
    this.#portraits ??= core.portraits(portraitsFolder).catch(() => null);
    return this.#portraits;
  }

  async estimate(idea: IdeaFields): Promise<ScriptEstimate> {
    const { core, provider } = this.#dependencies;
    return core.estimate(idea, await provider());
  }

  /**
   * One generation at a time, until core has settled (a cancelled one too); `cancel` aborts the call in flight and
   * answers at once, and nothing is saved.
   */
  generate(idea: IdeaFields): Promise<GeneratedScript> {
    return this.#runs.run((signal) => this.#generate(idea, signal));
  }

  cancel(): boolean {
    return this.#runs.cancel();
  }

  async #generate(idea: IdeaFields, signal: AbortSignal): Promise<GeneratedScript> {
    const { core, progress, newFolder } = this.#dependencies;
    const provider = await this.#dependencies.provider();
    const key = await this.#key(provider);
    const folder = await newFolder(idea.theme);
    const onCall = (call: number, most: number) => progress({ call, most });
    const { repairs, calls } = await core.generate(idea, { folder, provider, key, signal, onCall }).catch(async (error: unknown) => {
      await this.#dependencies.release(folder);
      throw error;
    });
    return { folder, repairs, calls };
  }

  async #key(provider: TextProviderName): Promise<string | undefined> {
    const { keyOf, needsKey } = this.#dependencies;
    const key = await keyOf(provider);
    if (needsKey && key === undefined) throw new StudioError('invalid-request', translate('errors.noTextKey', { provider }));
    return key;
  }
}
