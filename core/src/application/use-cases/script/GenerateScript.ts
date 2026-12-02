import type { Idea } from '../../../domain/idea/Idea.ts';
import type { ProjectVoice } from '../../../domain/project/Project.ts';
import { knowledgeKindOf } from '../../../domain/knowledge/KnowledgeKind.ts';
import type { KnowledgeBase } from '../../ports/KnowledgeBase.ts';
import type { ProjectFiles } from '../../ports/ProjectFolder.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { ScriptMaterials } from '../../ports/ScriptMaterials.ts';
import type { TextAnswer, TextProvider, TextRequest, TokenUsage } from '../../ports/TextProvider.ts';
import { afterCut, MAX_REPAIRS, worstCalls } from './repairRounds.ts';
import { draftErrors, type Reviewers } from './draftReview.ts';
import { episodeGuideOf } from './episodeDraft.ts';
import { keptPublished } from './keptPublished.ts';
import { withSeries } from './seriesEntry.ts';
import { checkIdeaChoices } from './ideaChoices.ts';
import { libraryReference } from './libraryReference.ts';
import { musicProblems, musicReference, offeredTracks } from './musicReference.ts';
import { rigReference } from './rigReference.ts';
import { draftOf, jsonText, type DraftContext } from './scriptDraft.ts';
import { ScriptGenerationError, shownProblems } from './ScriptGenerationError.ts';
import { repairRequest, scriptRequest } from './scriptPrompt.ts';
import { knowledgeText, selfReviewed, type ValidScript } from './selfReviewStep.ts';
import type { EstimateTarget, ScriptEstimate, ScriptResult, ScriptTarget, ScriptUsage } from './scriptTypes.ts';

export { MAX_REPAIRS } from './repairRounds.ts';
// A new project speaks with the local voice; `gizzy script` keeps the voice the project already has.
const DEFAULT_VOICE: ProjectVoice = { provider: 'qwen' };

/** `knowledge`: the knowledge base the prompt carries (absent: the prompt has none, as before it existed). */
type Dependencies = Reviewers & Readonly<{ text: TextProvider; materials: ScriptMaterials; rigs: RigCatalog; library: SceneLibrary; music: MusicLibrary; knowledge?: KnowledgeBase }>;
export type { EstimateTarget, ScriptEstimate, ScriptResult, ScriptTarget, ScriptUsage } from './scriptTypes.ts';

type Prepared = Readonly<{ request: TextRequest; draft: Omit<DraftContext, 'voice' | 'audience' | 'kept'>; offered: readonly string[] }>;
type Context = Readonly<{ base: TextRequest; draft: DraftContext; target: ScriptTarget; offered: readonly string[] }>;
type Attempt = Readonly<{ request: TextRequest; repairs: number; usage: ScriptUsage }>;
type Review = Readonly<{ files?: ProjectFiles; problems: readonly string[] }>;

const NO_USAGE: ScriptUsage = { calls: 0, inputTokens: 0, outputTokens: 0 };

function added(usage: ScriptUsage, call: TokenUsage): ScriptUsage {
  return { calls: usage.calls + 1, inputTokens: usage.inputTokens + call.inputTokens, outputTokens: usage.outputTokens + call.outputTokens };
}

/** Writes a project from an idea with a text AI: prompt, validation as `gizzy check` does, and up to 3 repairs. */
export class GenerateScript {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async estimate(idea: Idea, target: Partial<EstimateTarget> = {}): Promise<ScriptEstimate> {
    const { text } = this.#dependencies;
    const { request } = await this.#prepared(idea, target);
    const [firstCall, ...repairs] = worstCalls(request, { review: this.#reviews(target) }).map((call) => text.estimate(call));
    return { firstCall: firstCall!, maximum: repairs.reduce((sum, repair) => sum.plus(repair), firstCall!) };
  }

  /** The valid project is saved into `target.folder`; nothing is written there while the answers are invalid. */
  async run(idea: Idea, target: ScriptTarget): Promise<ScriptResult> {
    const audience = target.audience ?? target.kept?.audience;
    const { request, draft, offered } = await this.#prepared(idea, target);
    const context = { base: request, draft: { ...draft, voice: target.voice ?? DEFAULT_VOICE, audience, kept: target.kept }, target, offered };
    return this.#attempt(context, { request, repairs: 0, usage: NO_USAGE });
  }

  async #prepared(idea: Idea, target: Partial<EstimateTarget>): Promise<Prepared> {
    const { materials, rigs, library, music } = this.#dependencies;
    const audience = target.audience ?? target.kept?.audience;
    const place = { kind: knowledgeKindOf(idea.format(), audience), project: target.folder, series: target.series };
    const [guide, castPresets, scenePresets, episodeGuide, knowledge] = await Promise.all([materials.guide(idea.format(), idea.language()), materials.castPresets(), materials.scenePresets(), episodeGuideOf(materials, idea, audience), knowledgeText(this.#dependencies.knowledge, place)]);
    checkIdeaChoices(idea, { cast: castPresets, scenes: scenePresets });
    const tracks = offeredTracks(music, audience);
    const offered = tracks.map(({ id }) => id);
    const references = { reference: materials.answerReference(offered, { episode: idea.episode()?.mode === 'whole' }), rigs: rigReference(rigs), library: libraryReference(library, idea.language()), music: musicReference(tracks, audience, idea.language()) };
    const sources = { guide, episodeGuide, ...references, castPresets, scenePresets, voices: materials.voices(), ...(knowledge === undefined ? {} : { knowledge }) };
    return { request: scriptRequest(idea, sources), draft: { idea, presets: castPresets }, offered };
  }

  async #attempt(context: Context, attempt: Attempt): Promise<ScriptResult> {
    const answer = await this.#called(context.target, attempt);
    const usage = added(attempt.usage, answer.usage);
    const review = await this.#reviewed(answer.text, context);
    if (review.files) return this.#finished(context, { files: review.files, answer: answer.text }, { repairs: attempt.repairs, usage });
    const { problems, maxTokens } = afterCut(answer, attempt.request.maxTokens ?? 0, review.problems);
    if (attempt.repairs >= MAX_REPAIRS) return this.#failed(context.target.folder, { answer: answer.text, problems, repairs: attempt.repairs });
    const request = repairRequest(context.base, { answer: answer.text, maxTokens }, shownProblems(problems));
    return this.#attempt(context, { request, repairs: attempt.repairs + 1, usage });
  }

  // The self-review runs only with a knowledge base to review against.
  #reviews(target: Partial<EstimateTarget>): boolean {
    return target.review === true && this.#dependencies.knowledge !== undefined;
  }

  async #finished(context: Context, valid: ValidScript, done: Omit<ScriptResult, 'files'>): Promise<ScriptResult> {
    if (!this.#reviews(context.target)) return this.#saved(context.target, { ...done, files: valid.files });
    const call = (request: TextRequest) => this.#called(context.target, { request, repairs: done.repairs + 1, usage: done.usage });
    const step = { base: context.base, call, validate: (text: string) => this.#reviewed(text, context), reviewers: this.#dependencies };
    const { files, review, usage } = await selfReviewed(step, { ...valid, answer: jsonText(valid.answer) });
    return this.#saved(context.target, { files, repairs: done.repairs, usage: added(done.usage, usage), review });
  }

  async #called(target: ScriptTarget, attempt: Attempt): Promise<TextAnswer> {
    target.onCall?.(attempt.repairs + 1, MAX_REPAIRS + 1 + (this.#reviews(target) ? 1 : 0));
    target.signal?.throwIfAborted();
    const answer = await this.#dependencies.text.generate(attempt.request, { signal: target.signal });
    target.signal?.throwIfAborted();
    return answer;
  }

  async #reviewed(text: string, context: Context): Promise<Review> {
    const draft = draftOf(text, context.draft);
    if (!draft.files) return draft;
    const lines = (draft.files.script as { lines?: readonly Record<string, unknown>[] }).lines ?? [];
    // The music the person kept wins over the AI's choice, so it is theirs and not checked as the AI's.
    const project = context.draft.kept?.music === undefined ? draft.files.project : undefined;
    const unoffered = musicProblems({ project, lines }, context.offered);
    const problems = [...unoffered, ...(await draftErrors(draft.files, this.#dependencies))];
    return problems.length > 0 ? { problems } : draft;
  }

  async #saved(target: ScriptTarget, result: ScriptResult): Promise<ScriptResult> {
    const files = withSeries(await keptPublished(this.#dependencies.folder, target.folder, result.files), target.series);
    target.signal?.throwIfAborted();
    await this.#dependencies.folder.save(target.folder, files);
    return { ...result, files };
  }

  // The last answer is kept next to the project folder (never inside it) for whoever wants to fix it by hand.
  async #failed(folder: string, last: Readonly<{ answer: string; problems: readonly string[]; repairs: number }>): Promise<never> {
    const draft = await this.#dependencies.folder.keepFailed(folder, { answer: jsonText(last.answer), problems: last.problems });
    throw new ScriptGenerationError(last.repairs, { problems: last.problems, draft });
  }
}
