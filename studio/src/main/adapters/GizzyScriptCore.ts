import type { IdeaFields, Presets, ScriptEstimate, StageBrief } from '../../shared/projects.ts';
import type { SceneProblem, Vocabulary } from '../../shared/script.ts';
import { seriesPathOf } from '../../shared/series.ts';
import type { RevisedScript, RevisionRequest } from '../../shared/scriptAi.ts';
import type { StandInNow } from '../ports/MediaCore.ts';
import { GenerationFailure, type Generation, type GenerationJob, type RevisionJob, type ScriptCore, type TextProviderName, type Validation } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';
import { coreComposition, coreCost, coreEditing, coreGeneration, coreIdea, coreScript, coreStatus } from './coreModules.ts';
import { drawnPortraits } from './portraitsFile.ts';
import { RehearsalTextProvider } from './rehearsal/RehearsalTextProvider.ts';
import { singleKey } from './singleKey.ts';
import { revisedScript, revisionEstimate } from './revisionCore.ts';
import { validationOf } from './validation.ts';

type Generator = Awaited<ReturnType<typeof generatorOf>>;

// Core's idea (idea.json), and who watches and the series' path for project.json (when chosen): never in the idea.
async function coreIdeaOf({ viewers, series, ...fields }: IdeaFields) {
  const { Idea } = await coreIdea();
  const target = { ...(viewers === undefined ? {} : { audience: viewers }), ...(series === undefined ? {} : { series: seriesPathOf(series) }) };
  return { idea: Idea.fromJson(fields), target };
}

/** `rehearsal`: a pretend text AI answers (no network, no key), as the rest of rehearsal mode. */
async function generatorOf(idea: IdeaFields, provider: TextProviderName, options: Readonly<{ key?: string; rehearsal: boolean }>) {
  const script = await coreScript();
  if (!options.rehearsal) return script.scriptGenerator(provider, { keys: singleKey(provider, options.key) });
  const text = new RehearsalTextProvider({ idea }, (await coreCost()).CostEstimate);
  return { generate: script.scriptGeneratorWith(text), model: translate('ideas.rehearsalModel') };
}

const isGenerationError = (error: unknown): error is Error & { problems: readonly string[]; draft: string } =>
  error instanceof Error && error.name === 'ScriptGenerationError';

/** Core's script stage, through core's composition point (loaded on first use, like GizzyCore). */
// The vector background a ready scene opens on (scene.background.vector), for its thumbnail in the wizard.
function vectorOf(scene: unknown): Readonly<{ vector?: string }> {
  const background = (scene as { background?: { vector?: unknown } } | null)?.background;
  return typeof background?.vector === 'string' ? { vector: background.vector } : {};
}

/** `freeVoice`: the paid voices the free local voice stands in for now (its lines count as made, as on the Voices stage). */
export class GizzyScriptCore implements ScriptCore {
  readonly #rehearsal: boolean;
  readonly #freeVoice: StandInNow | undefined;

  constructor(options: Readonly<{ rehearsal: boolean; freeVoice?: StandInNow }>) {
    this.#rehearsal = options.rehearsal;
    this.#freeVoice = options.freeVoice;
  }

  async stages(folder: string): Promise<readonly StageBrief[]> {
    const localStandIn = this.#freeVoice && (await this.#freeVoice());
    const { stages } = await (await coreStatus()).projectStages({ localStandIn }).run(folder);
    return stages.each().map(({ stage, state, problems, stale, missing, blocked }) => ({ stage, state, problems: problems.length + stale.length + missing.length + blocked.length }));
  }

  async validate(folder: string): Promise<Validation> {
    return validationOf(folder, await coreComposition(), await coreEditing());
  }

  async start(fields: IdeaFields, folder: string): Promise<void> {
    const { idea, target } = await coreIdeaOf(fields);
    await (await coreScript()).startScript().run(idea, { folder, ...target });
  }

  async presets(): Promise<Presets> {
    const materials = (await coreScript()).scriptMaterials();
    const [cast, scenes] = await Promise.all([materials.castPresets(), materials.scenePresets()]);
    const backgrounds = [...(await coreEditing()).scriptVocabulary().backgrounds];
    return {
      cast: cast.map(({ id, name, personality, rig }) => ({ id, name, personality, rig: rig ?? null })),
      scenes: scenes.map(({ id, name, description, scene }) => ({ id, name, description, ...vectorOf(scene) })),
      backgrounds,
    };
  }

  async portraits(folder: string) {
    const presets = await (await coreScript()).scriptMaterials().castPresets();
    return drawnPortraits(folder, presets, (await coreComposition()).castPortraits());
  }

  // The self-review (one more call, against the knowledge base) is counted: the script, its repairs and the review.
  async estimate(fields: IdeaFields, provider: TextProviderName): Promise<ScriptEstimate> {
    const { idea, target } = await coreIdeaOf(fields);
    const { generate, model } = await generatorOf(fields, provider, { rehearsal: this.#rehearsal });
    const { firstCall, maximum } = await generate.estimate(idea, { ...target, review: true });
    const repairs = (await coreGeneration()).MAX_REPAIRS;
    return { provider, model, firstCall: firstCall.dollars() ?? null, maximum: maximum.dollars() ?? null, calls: repairs + 2, repairs };
  }

  async generate(fields: IdeaFields, job: GenerationJob): Promise<Generation> {
    const { idea, target } = await coreIdeaOf(fields);
    const { generate } = await generatorOf(fields, job.provider, { key: job.key, rehearsal: this.#rehearsal });
    return run(generate, { idea, target }, job);
  }

  reviseEstimate(request: RevisionRequest, provider: TextProviderName): Promise<ScriptEstimate> {
    return revisionEstimate(request, provider, this.#rehearsal);
  }

  revise(request: RevisionRequest, job: RevisionJob): Promise<RevisedScript> {
    return revisedScript(request, job, this.#rehearsal);
  }

  async rigsWithHands(): Promise<readonly string[]> {
    return [...(await coreEditing()).rigsWithHands()];
  }

  async vocabulary(): Promise<Vocabulary> {
    return structuredClone((await coreEditing()).scriptVocabulary());
  }

  async checkScene(scene: unknown): Promise<readonly SceneProblem[]> {
    return (await coreEditing()).checkScene(scene).map(({ path, message }) => ({ path, message }));
  }
}

type CoreIdea = Awaited<ReturnType<typeof coreIdeaOf>>;

// The self-review checks the valid script against the knowledge base; its report goes to output/revisao-do-roteiro.md.
async function reviewed(generate: Generator['generate'], { idea, target }: CoreIdea, job: GenerationJob): Promise<Generation> {
  const { repairs, usage, review } = await generate.run(idea, { folder: job.folder, onCall: job.onCall, signal: job.signal, ...target, review: true });
  if (review) await (await coreScript()).saveReviewReport(job.folder, review);
  return { repairs, calls: usage.calls };
}

async function run(generate: Generator['generate'], idea: CoreIdea, job: GenerationJob): Promise<Generation> {
  try {
    return await reviewed(generate, idea, job);
  } catch (error) {
    throw isGenerationError(error) ? new GenerationFailure(error.problems, error.draft) : error;
  }
}
