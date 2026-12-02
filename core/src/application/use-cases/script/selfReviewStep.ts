import type { KnowledgeBase, KnowledgePlace } from '../../ports/KnowledgeBase.ts';
import type { ProjectFiles } from '../../ports/ProjectFolder.ts';
import type { TextAnswer, TextRequest, TokenUsage } from '../../ports/TextProvider.ts';
import { knowledgeSection } from '../../../domain/knowledge/knowledgeSection.ts';
import { craftAudit, type CraftFinding } from '../craft/craftAudit.ts';
import type { Reviewers } from './draftReview.ts';
import { selfReviewRequest, splitReview, type SelfReview } from './selfReview.ts';

/** The prompt section of the knowledge for a place, or `undefined` without a knowledge base. */
export async function knowledgeText(knowledge: KnowledgeBase | undefined, place: KnowledgePlace): Promise<string | undefined> {
  return knowledge === undefined ? undefined : knowledgeSection(await knowledge.forProject(place));
}

/** The app's craft measures of a draft, loaded from a scratch folder (a draft that does not load has none). */
export function measuredDraft(files: ProjectFiles, reviewers: Reviewers): Promise<CraftFinding[]> {
  return reviewers.folder.staged(files, async (path) => craftAudit(await reviewers.repository.load(path)));
}

/** A valid script, with the answer it came from. */
export type ValidScript = Readonly<{ files: ProjectFiles; answer: string }>;

/** What the self-review needs from the generator: the first request, the call, the usual validation and the reviewers. */
export type ReviewStep = Readonly<{
  base: TextRequest;
  call: (request: TextRequest) => Promise<TextAnswer>;
  validate: (text: string) => Promise<Readonly<{ files?: ProjectFiles; problems: readonly string[] }>>;
  reviewers: Reviewers;
}>;

/** The script after the self-review (the revised one when it is valid, else the first) and the call's usage. */
export type Reviewed = Readonly<{ files: ProjectFiles; review: SelfReview; usage: TokenUsage }>;

/**
 * One more call: the AI checks its valid script against the checklist and lessons (the knowledge base is in the first
 * request), with the app's measures, fixes what fails and says what is still open. A revision that breaks the check
 * is not used: the first valid script stays, and the problems are reported.
 */
export async function selfReviewed(step: ReviewStep, valid: ValidScript): Promise<Reviewed> {
  const findings = await measuredDraft(valid.files, step.reviewers);
  const answer = await step.call(selfReviewRequest(step.base, { answer: valid.answer, maxTokens: step.base.maxTokens ?? 0 }, findings));
  const { answer: revised, items } = splitReview(answer.text);
  const checked = await step.validate(revised);
  const files = checked.files ?? valid.files;
  const review = { applied: checked.files !== undefined, items, findings: await measuredDraft(files, step.reviewers), problems: checked.problems };
  return { files, review, usage: answer.usage };
}
