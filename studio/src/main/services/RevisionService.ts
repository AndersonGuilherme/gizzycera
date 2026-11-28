import { basename, join } from 'node:path';
import type { ScriptEstimate, ScriptProgress } from '../../shared/projects.ts';
import type { RevisedScript, RevisionRequest } from '../../shared/scriptAi.ts';
import type { ScriptCore, TextProviderName } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';
import type { FolderGrants } from './FolderGrants.ts';
import { StudioError } from './StudioError.ts';
import { OneRun } from './textAiRuns.ts';

/**
 * `provider`: the text AI chosen in Settings; `keyOf` reads its key in the main process; `needsKey` false in rehearsal
 * mode; `projectsFolder`: where a failed run's draft is kept, listed on the home screen (null: next to the project).
 */
type Dependencies = Readonly<{
  core: ScriptCore;
  grants: FolderGrants;
  provider: () => Promise<TextProviderName>;
  keyOf: (provider: TextProviderName) => Promise<string | undefined>;
  needsKey: boolean;
  projectsFolder: () => Promise<string | null>;
  progress: (progress: ScriptProgress) => void;
}>;

/** "Gerar com IA" inside the Script tab: the cost, then the revised script (never saved here: the editor saves it). */
export class RevisionService {
  readonly #dependencies: Dependencies;
  readonly #runs: OneRun;

  /** `runs`: shared with the new-project wizard's generation (one text AI run at a time). */
  constructor(dependencies: Dependencies, runs: OneRun = new OneRun()) {
    this.#dependencies = dependencies;
    this.#runs = runs;
  }

  async estimate(request: RevisionRequest): Promise<ScriptEstimate> {
    const { core, grants, provider } = this.#dependencies;
    return core.reviseEstimate({ ...request, folder: grants.require(request.folder) }, await provider());
  }

  async run(request: RevisionRequest): Promise<RevisedScript> {
    const folder = this.#dependencies.grants.require(request.folder);
    return this.#runs.run((signal) => this.#revised({ ...request, folder }, signal));
  }

  cancel(): boolean {
    return this.#runs.cancel();
  }

  async #revised(request: RevisionRequest, signal: AbortSignal): Promise<RevisedScript> {
    const { core, progress } = this.#dependencies;
    const provider = await this.#dependencies.provider();
    const key = await this.#key(provider);
    const draftNear = await this.#draftNear(request.folder);
    const onCall = (call: number, most: number) => progress({ call, most });
    return core.revise(request, { provider, key, signal, onCall, ...(draftNear ? { draftNear } : {}) });
  }

  async #key(provider: TextProviderName): Promise<string | undefined> {
    const { keyOf, needsKey } = this.#dependencies;
    const key = await keyOf(provider);
    if (needsKey && key === undefined) throw new StudioError('invalid-request', translate('errors.noTextKey', { provider }));
    return key;
  }

  // In the projects folder, named after the project: the home screen lists it (a project from elsewhere too).
  async #draftNear(folder: string): Promise<string | undefined> {
    const root = await this.#dependencies.projectsFolder();
    return root === null ? undefined : join(root, basename(folder));
  }
}
