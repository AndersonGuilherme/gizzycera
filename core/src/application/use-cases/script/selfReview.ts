import type { TextRequest } from '../../ports/TextProvider.ts';
import type { CraftFinding } from '../craft/craftAudit.ts';
import { jsonText } from './scriptDraft.ts';
import type { PreviousAnswer } from './scriptPrompt.ts';

export const REVIEW_STATUSES = ['ok', 'fixed', 'open'] as const;
/** How the AI left an item: it passed (`ok`), it was fixed (`fixed`) or it is still open (`open`). */
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
/** One checklist item or lesson the AI judged in its self-review. */
export type ReviewItem = Readonly<{ item: string; status: ReviewStatus; note: string }>;

/**
 * The self-review after a valid script: `applied` when the revised script passed the check and was kept (else the
 * first valid one was, and `problems` say why); `items`, the AI's own verdicts; `findings`, the app's measures of the
 * script that was kept.
 */
export type SelfReview = Readonly<{ applied: boolean; items: readonly ReviewItem[]; findings: readonly CraftFinding[]; problems: readonly string[] }>;

const TASK = [
  '# Self-review',
  'Your previous answer passed the technical check. Now review it as an editor against the knowledge base above: every checklist item and every lesson that applies to this project.',
  'Fix in the script every item that fails and keep what passes (keep a line\'s id when the line stays). Answer again with the whole JSON object in the same shape, plus "review": [{ "item": <checklist id or lesson id>, "status": "ok" | "fixed" | "open", "note": <one short sentence in the language of the project> }], one entry per item or lesson you judged.',
  'Use "open" only for what cannot be fixed inside the script (it depends on art, voices or the series). Never fix an item with a spoken moral, an adult who solves the problem or narration that explains.',
];

const findingLine = (finding: CraftFinding) =>
  `- ${finding.check}: ${finding.status} — ${finding.message}${finding.lines.length > 0 ? ` (falas ${finding.lines.join(', ')})` : ''}`;

/** The first request again, then the valid answer, the app's measures of it and the self-review task. */
export function selfReviewRequest(base: TextRequest, previous: PreviousAnswer, findings: readonly CraftFinding[]): TextRequest {
  const measured = ['Measured by the app on your previous answer (check: status — measure):', ...findings.map(findingLine)];
  const review = [...TASK, '<previous-answer>', previous.answer, '</previous-answer>', ...measured];
  return { ...base, prompt: `${base.prompt}\n\n${review.join('\n')}`, maxTokens: previous.maxTokens };
}

const isItem = (value: unknown): value is ReviewItem => {
  const item = value as Partial<ReviewItem> | null;
  return typeof item?.item === 'string' && typeof item.note === 'string' && (REVIEW_STATUSES as readonly unknown[]).includes(item.status);
};

function parsed(text: string): unknown {
  try {
    return JSON.parse(jsonText(text));
  } catch {
    return undefined;
  }
}

/** The answer without its "review" (as JSON text, for the usual draft reading) and the well-formed review items. */
export function splitReview(text: string): Readonly<{ answer: string; items: readonly ReviewItem[] }> {
  const json = parsed(text);
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return { answer: text, items: [] };
  const { review, ...answer } = json as Record<string, unknown>;
  const items = Array.isArray(review) ? review.filter(isItem).map(({ item, status, note }) => ({ item, status, note })) : [];
  return { answer: JSON.stringify(answer), items };
}
