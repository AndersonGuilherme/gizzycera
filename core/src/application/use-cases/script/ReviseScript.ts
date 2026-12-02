import { DomainError } from '../../../domain/DomainError.ts';
import type { EpisodeJson } from '../../../domain/episode/episodeTypes.ts';
import { Idea, type IdeaJson } from '../../../domain/idea/Idea.ts';
import type { ScriptRevision } from '../../../domain/idea/ScriptRevision.ts';
import type { Format } from '../../../domain/project/Project.ts';
import { knowledgeKindOf } from '../../../domain/knowledge/KnowledgeKind.ts';
import { Language } from '../../../domain/values/Language.ts';
import type { KnowledgeBase } from '../../ports/KnowledgeBase.ts';
import type { StoredProject } from '../../ports/ProjectFolder.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { ScriptMaterials } from '../../ports/ScriptMaterials.ts';
import type { TextAnswer, TextProvider, TextRequest, TokenUsage } from '../../ports/TextProvider.ts';
import { draftReview, type DraftReview, type Reviewers } from './draftReview.ts';
import { partSources, revisionEpisode, revisionGuide } from './episodeContext.ts';
import { episodeEntry } from './episodeDraft.ts';
import type { ScriptEstimate, ScriptUsage } from './GenerateScript.ts';
import { libraryReference } from './libraryReference.ts';
import { audienceOf, musicProblems, musicReference, offeredTracks } from './musicReference.ts';
import { afterCut, MAX_REPAIRS, worstCalls } from './repairRounds.ts';
import { revisedScript, scriptShapeOf, type Revised, type RevisionContext, type ScriptShape } from './revisionMerge.ts';
import { readableProblems, requireLoadable } from './revisionProblems.ts';
import { revisionRequest } from './revisionPrompt.ts';
import { jsonText } from './scriptDraft.ts';
import { knowledgeText } from './selfReviewStep.ts';
import { ScriptGenerationError, shownProblems } from './ScriptGenerationError.ts';
import { repairRequest } from './scriptPrompt.ts';

/** `knowledge`: the knowledge base the prompt carries (absent: none, as before it existed). */
type Dependencies = Reviewers & Readonly<{ text: TextProvider; materials: ScriptMaterials; library: SceneLibrary; music: MusicLibrary; knowledge?: KnowledgeBase }>;
/**
 * `script`: the script as the person is editing it (maybe not saved yet); `episode`: its episode.json as edited (the
 * saved one when absent; only a part or the blocks use it); `draftNear`: where a failed run's last answer goes
 * (`<draftNear>.draft`; the project folder when absent); `onCall` and `signal` as in GenerateScript.
 */
export type RevisionTarget = Readonly<{ folder: string; script: unknown; episode?: unknown; draftNear?: string; onCall?: (call: number, most: number) => void; signal?: AbortSignal }>;
/** `episode`: the new episode.json, for a part or the blocks. */
export type RevisionResult = Readonly<{ script: ScriptShape; episode?: EpisodeJson; repairs: number; usage: ScriptUsage }>;

/** `before`: the check errors the script already had (a partial revision does not answer for them). */
type Prepared = Readonly<{ request: TextRequest; stored: StoredProject; current: ScriptShape; episode?: EpisodeJson; before: readonly string[]; offered: readonly string[] }>;
type Context = Prepared & Readonly<{ revision: ScriptRevision; target: RevisionTarget }>;
type Attempt = Readonly<{ request: TextRequest; repairs: number; usage: ScriptUsage }>;

const NO_USAGE: ScriptUsage = { calls: 0, inputTokens: 0, outputTokens: 0 };
const added = (usage: ScriptUsage, call: TokenUsage): ScriptUsage => ({ calls: usage.calls + 1, inputTokens: usage.inputTokens + call.inputTokens, outputTokens: usage.outputTokens + call.outputTokens });

// The idea is what "write it all again" writes from; the other kinds use it as context when there is one. An idea.json
// that is there but invalid is a readable error for every kind.
function ideaOf(stored: StoredProject, revision: ScriptRevision): Idea | undefined {
  if (stored.idea !== undefined) return Idea.fromJson(stored.idea);
  if (revision.kind() === 'whole') throw new DomainError('este projeto não tem idea.json: a IA escreve o roteiro inteiro a partir da ideia; escolha outra opção');
  return undefined;
}

/** Changes the script of a project with a text AI, checked as `gizzy check` does, with up to 3 repairs; never saves. */
export class ReviseScript {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async estimate(revision: ScriptRevision, target: RevisionTarget): Promise<ScriptEstimate> {
    const { request } = await this.#prepared(revision, target);
    const [firstCall, ...repairs] = worstCalls(request).map((call) => this.#dependencies.text.estimate(call));
    return { firstCall: firstCall!, maximum: repairs.reduce((sum, repair) => sum.plus(repair), firstCall!) };
  }

  /** The revised script, valid where it changed (an error the script already had is left to the person). */
  async run(revision: ScriptRevision, target: RevisionTarget): Promise<RevisionResult> {
    const prepared = await this.#prepared(revision, target);
    const context = { ...prepared, revision, target };
    return this.#attempt(context, { request: prepared.request, repairs: 0, usage: NO_USAGE });
  }

  async #prepared(revision: ScriptRevision, target: RevisionTarget): Promise<Prepared> {
    const { folder, materials, library, music } = this.#dependencies;
    const current = scriptShapeOf(target.script);
    revision.requireLines(current.lines.map(({ id }) => id));
    const stored = await folder.storedProject(target.folder);
    const idea = ideaOf(stored, revision);
    const episode = revisionEpisode(revision.kind(), target.episode ?? stored.episode);
    const review = await this.#review(stored, { script: current, ...episodeEntry(episode) });
    requireLoadable(review, revision.kind(), current);
    const [language, audience] = [Language.of(String(stored.project.language)), audienceOf(stored.project.audience)];
    const place = { kind: knowledgeKindOf(stored.project.format as Format, audience), project: target.folder, series: stored.project.series as string | undefined };
    const [guide, scenePresets, knowledge] = await Promise.all([revisionGuide(materials, revision.kind(), { format: stored.project.format as Format, language, audience }), materials.scenePresets(), knowledgeText(this.#dependencies.knowledge, place)]);
    const tracks = offeredTracks(music, audience);
    const offered = tracks.map(({ id }) => id);
    const references = { guide, reference: materials.answerReference(offered), scenePresets, library: libraryReference(library, language), music: musicReference(tracks, audience, language), ...(knowledge ? { knowledge } : {}) };
    const sources = { project: stored.project, cast: stored.cast, script: current, ...references, ...partSources(revision, current, episode) };
    const before = revision.kind() === 'whole' ? [] : review.check;
    return { request: revisionRequest(revision, idea ? { ...sources, idea } : sources), stored, current, ...episodeEntry(episode), before, offered };
  }

  async #attempt(context: Context, attempt: Attempt): Promise<RevisionResult> {
    const answer = await this.#called(context.target, attempt);
    const usage = added(attempt.usage, answer.usage);
    const review = await this.#reviewed(answer.text, context);
    context.target.signal?.throwIfAborted();
    if (review.script) return { script: review.script, ...episodeEntry(review.episode), repairs: attempt.repairs, usage };
    const { problems, maxTokens } = afterCut(answer, attempt.request.maxTokens ?? 0, review.problems);
    if (attempt.repairs >= MAX_REPAIRS) return this.#failed(context.target, { answer: answer.text, problems, repairs: attempt.repairs });
    const request = repairRequest(context.request, { answer: answer.text, maxTokens }, shownProblems(problems));
    return this.#attempt(context, { request, repairs: attempt.repairs + 1, usage });
  }

  async #called(target: RevisionTarget, attempt: Attempt): Promise<TextAnswer> {
    target.onCall?.(attempt.repairs + 1, MAX_REPAIRS + 1);
    target.signal?.throwIfAborted();
    const answer = await this.#dependencies.text.generate(attempt.request, { signal: target.signal });
    target.signal?.throwIfAborted();
    return answer;
  }

  async #reviewed(text: string, context: Context): Promise<Revised> {
    const revised = revisedScript(text, context.revision, { script: context.current, ...episodeEntry(context.episode) });
    if (!revised.script) return revised;
    const unoffered = musicProblems({ lines: revised.script.lines, kept: context.current.lines }, context.offered);
    if (unoffered.length > 0) return { problems: unoffered };
    const review = await this.#review(context.stored, { script: revised.script, ...episodeEntry(revised.episode) });
    // A load problem is always new (the script loaded before); a check error counts unless the script already had it.
    const problems = review.load.length > 0 ? review.load : review.check.filter((problem) => !context.before.includes(problem));
    return problems.length > 0 ? { problems: readableProblems(problems, revised.script) } : revised;
  }

  // The script (and the episode of a part or the blocks) with the project's own project.json, cast and series file,
  // loaded and checked from a scratch folder.
  #review(stored: StoredProject, draft: RevisionContext): Promise<DraftReview> {
    const idea = stored.idea === undefined ? {} : { idea: stored.idea as IdeaJson };
    const series = stored.series === undefined ? {} : { series: stored.series };
    return draftReview({ ...idea, ...series, ...episodeEntry(draft.episode), project: stored.project, cast: stored.cast, script: draft.script }, this.#dependencies);
  }

  async #failed(target: RevisionTarget, last: Readonly<{ answer: string; problems: readonly string[]; repairs: number }>): Promise<never> {
    const draft = await this.#dependencies.folder.keepFailed(target.draftNear ?? target.folder, { answer: jsonText(last.answer), problems: last.problems });
    throw new ScriptGenerationError(last.repairs, { problems: last.problems, draft });
  }
}
