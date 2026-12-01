import type { CostEstimate } from '../../../domain/ai/CostEstimate.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../../domain/project/Project.ts';
import type { KeptSettings, ProjectFiles } from '../../ports/ProjectFolder.ts';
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

export { MAX_REPAIRS } from './repairRounds.ts';
// A new project speaks with the local voice; `gizzy script` keeps the voice the project already has.
const DEFAULT_VOICE: ProjectVoice = { provider: 'qwen' };

type Dependencies = Reviewers & Readonly<{ text: TextProvider; materials: ScriptMaterials; rigs: RigCatalog; library: SceneLibrary; music: MusicLibrary }>;
/**
 * `onCall(call, most)` is told before each call to the AI (1 of 4, then 2 of 4 for a repair...); an aborted `signal`
 * stops before the next call and before anything is saved (the answer of a call already made is then thrown away).
 * `audience`: who watches, when the person chose it (written to project.json); `series`: its series file's path (in the
 * saved project.json only); `kept`: the settings a regenerated project keeps from its project.json.
 */
export type ScriptTarget = Readonly<{ folder: string; voice?: ProjectVoice; audience?: Audience; series?: string; kept?: KeptSettings; onCall?: (call: number, most: number) => void; signal?: AbortSignal }>;
export type ScriptUsage = Readonly<{ calls: number; inputTokens: number; outputTokens: number }>;
export type ScriptResult = Readonly<{ files: ProjectFiles; repairs: number; usage: ScriptUsage }>;
/** Before calling: the first call, and the most it can cost with every repair round (each resends the answer). */
export type ScriptEstimate = Readonly<{ firstCall: CostEstimate; maximum: CostEstimate }>;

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

  async estimate(idea: Idea): Promise<ScriptEstimate> {
    const { text } = this.#dependencies;
    const { request } = await this.#prepared(idea);
    const [firstCall, ...repairs] = worstCalls(request).map((call) => text.estimate(call));
    return { firstCall: firstCall!, maximum: repairs.reduce((sum, repair) => sum.plus(repair), firstCall!) };
  }

  /** The valid project is saved into `target.folder`; nothing is written there while the answers are invalid. */
  async run(idea: Idea, target: ScriptTarget): Promise<ScriptResult> {
    const audience = target.audience ?? target.kept?.audience;
    const { request, draft, offered } = await this.#prepared(idea, audience);
    const context = { base: request, draft: { ...draft, voice: target.voice ?? DEFAULT_VOICE, audience, kept: target.kept }, target, offered };
    return this.#attempt(context, { request, repairs: 0, usage: NO_USAGE });
  }

  async #prepared(idea: Idea, audience?: Audience): Promise<Prepared> {
    const { materials, rigs, library, music } = this.#dependencies;
    const [guide, castPresets, scenePresets, episodeGuide] = await Promise.all([materials.guide(idea.format(), idea.language()), materials.castPresets(), materials.scenePresets(), episodeGuideOf(materials, idea, audience)]);
    checkIdeaChoices(idea, { cast: castPresets, scenes: scenePresets });
    const tracks = offeredTracks(music, audience);
    const offered = tracks.map(({ id }) => id);
    const references = { reference: materials.answerReference(offered, { episode: idea.episode()?.mode === 'whole' }), rigs: rigReference(rigs), library: libraryReference(library, idea.language()), music: musicReference(tracks, audience, idea.language()) };
    const sources = { guide, episodeGuide, ...references, castPresets, scenePresets, voices: materials.voices() };
    return { request: scriptRequest(idea, sources), draft: { idea, presets: castPresets }, offered };
  }

  async #attempt(context: Context, attempt: Attempt): Promise<ScriptResult> {
    const answer = await this.#called(context.target, attempt);
    const usage = added(attempt.usage, answer.usage);
    const review = await this.#reviewed(answer.text, context);
    if (review.files) return this.#saved(context.target, { files: review.files, repairs: attempt.repairs, usage });
    const { problems, maxTokens } = afterCut(answer, attempt.request.maxTokens ?? 0, review.problems);
    if (attempt.repairs >= MAX_REPAIRS) return this.#failed(context.target.folder, { answer: answer.text, problems, repairs: attempt.repairs });
    const request = repairRequest(context.base, { answer: answer.text, maxTokens }, shownProblems(problems));
    return this.#attempt(context, { request, repairs: attempt.repairs + 1, usage });
  }

  async #called(target: ScriptTarget, attempt: Attempt): Promise<TextAnswer> {
    target.onCall?.(attempt.repairs + 1, MAX_REPAIRS + 1);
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
