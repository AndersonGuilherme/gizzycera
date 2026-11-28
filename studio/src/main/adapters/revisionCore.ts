import type { ScriptEstimate } from '../../shared/projects.ts';
import type { ScriptJson } from '../../shared/script.ts';
import type { RevisedScript, RevisionRequest } from '../../shared/scriptAi.ts';
import { GenerationFailure, type RevisionJob, type TextProviderName } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';
import { coreCost, coreGeneration, coreRevision, coreScript, coreText } from './coreModules.ts';
import { RehearsalTextProvider } from './rehearsal/RehearsalTextProvider.ts';

type Options = Readonly<{ key?: string; rehearsal: boolean }>;

// Only the one key of this call; nothing from the CLI's environment or key files.
const keysWith = (provider: TextProviderName, key: string | undefined) => ({
  get: (service: string) => (service === provider ? key : undefined),
  hint: () => translate('keys.hint'),
});

/** Core's ReviseScript with the chosen provider (rehearsal mode: a pretend one), and its model for the estimate. */
async function reviserOf(request: RevisionRequest, provider: TextProviderName, options: Options) {
  const script = await coreScript();
  if (options.rehearsal) {
    const text = new RehearsalTextProvider({ revision: request }, (await coreCost()).CostEstimate);
    return { revise: script.scriptReviserWith(text), model: translate('ideas.rehearsalModel') };
  }
  const text = (await coreText()).textProviderOf(provider, { keys: keysWith(provider, options.key) });
  return { revise: script.scriptReviserWith(text), model: text.model() };
}

const revisionOf = async (request: RevisionRequest) => (await coreRevision()).ScriptRevision.fromJson(request.revision);
const targetOf = (request: RevisionRequest) => ({ folder: request.folder, script: request.script });

/** The cost of a revision, as the new-project wizard shows it. */
export async function revisionEstimate(request: RevisionRequest, provider: TextProviderName, rehearsal: boolean): Promise<ScriptEstimate> {
  const { revise, model } = await reviserOf(request, provider, { rehearsal });
  const { firstCall, maximum } = await revise.estimate(await revisionOf(request), targetOf(request));
  const repairs = (await coreGeneration()).MAX_REPAIRS;
  return { provider, model, firstCall: firstCall.dollars() ?? null, maximum: maximum.dollars() ?? null, calls: repairs + 1, repairs };
}

const isGenerationError = (error: unknown): error is Error & { problems: readonly string[]; draft: string } =>
  error instanceof Error && error.name === 'ScriptGenerationError';

/** The revised script (never saved); a GenerationFailure with the draft when it never became valid. */
export async function revisedScript(request: RevisionRequest, job: RevisionJob, rehearsal: boolean): Promise<RevisedScript> {
  const { revise } = await reviserOf(request, job.provider, { key: job.key, rehearsal });
  const target = { ...targetOf(request), onCall: job.onCall, signal: job.signal, ...(job.draftNear ? { draftNear: job.draftNear } : {}) };
  try {
    const { script, repairs, usage } = await revise.run(await revisionOf(request), target);
    return { script: script as unknown as ScriptJson, repairs, calls: usage.calls };
  } catch (error) {
    throw isGenerationError(error) ? new GenerationFailure(error.problems, error.draft) : error;
  }
}
