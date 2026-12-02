import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CraftFinding } from '../../../application/use-cases/craft/craftAudit.ts';
import type { ReviewItem, ReviewStatus, SelfReview } from '../../../application/use-cases/script/selfReview.ts';

/** Where the self-review report of a project goes. */
export const REVIEW_REPORT = join('output', 'revisao-do-roteiro.md');

const STATUS_TITLES: Readonly<Record<ReviewStatus, string>> = { open: 'Em aberto', fixed: 'Corrigido pela IA', ok: 'Conferido sem problema' };

// Up to ten line ids, then how many more.
const LISTED = 10;
const linesOf = (lines: readonly string[]) => (lines.length > LISTED ? `${lines.slice(0, LISTED).join(', ')} e mais ${lines.length - LISTED}` : lines.join(', '));
/** One measure as a report line: its status, the measure and the lines it failed on. */
export const findingLine = (finding: CraftFinding) =>
  `- [${finding.status}] ${finding.check}: ${finding.message}${finding.lines.length > 0 ? ` (falas ${linesOf(finding.lines)})` : ''}`;

function itemsOf(items: readonly ReviewItem[], status: ReviewStatus): string[] {
  const chosen = items.filter((item) => item.status === status);
  return chosen.length === 0 ? [] : ['', `### ${STATUS_TITLES[status]}`, ...chosen.map(({ item, note }) => `- ${item}: ${note}`)];
}

function problemsOf(review: SelfReview): string[] {
  if (review.applied || review.problems.length === 0) return [];
  return ['', '## Por que a versão revisada não foi usada', ...review.problems.map((problem) => `- ${problem}`)];
}

/** The self-review as Markdown (pt-BR): whether the revision was kept, the app's measures and the AI's verdicts. */
export function reviewMarkdown(review: SelfReview): string {
  const applied = review.applied ? 'sim: o roteiro salvo é o revisado' : 'não: o roteiro salvo é o primeiro que passou no check';
  return [
    '# Revisão do roteiro', '', 'Depois de passar no check, a IA conferiu o roteiro contra o checklist e as lições da base de conhecimento.', '',
    `Versão revisada aplicada: ${applied}.`, '', '## Medições do app (gizzy qa craft)', ...review.findings.map(findingLine), '', '## O que a IA conferiu',
    ...itemsOf(review.items, 'open'), ...itemsOf(review.items, 'fixed'), ...itemsOf(review.items, 'ok'), ...problemsOf(review), '',
  ].join('\n');
}

/** Writes the report into the project's output/ and says where. */
export async function saveReviewReport(folder: string, review: SelfReview): Promise<string> {
  const file = join(folder, REVIEW_REPORT);
  await mkdir(join(folder, 'output'), { recursive: true });
  await writeFile(file, reviewMarkdown(review), 'utf8');
  return file;
}

/** The lines the CLI prints: what is still open and what the measures failed. */
export function reviewSummary(review: SelfReview, file: string): string[] {
  const open = review.items.filter(({ status }) => status === 'open');
  const failed = review.findings.filter(({ status }) => status === 'falha');
  const head = `autorrevisão: ${review.applied ? 'aplicada' : 'não aplicada (a versão revisada não passou no check)'}; ${open.length} item(ns) em aberto, ${failed.length} medição(ões) reprovada(s) → ${file}`;
  return [head, ...open.map(({ item, note }) => `  em aberto ${item}: ${note}`), ...failed.map(findingLine).map((line) => `  ${line}`)];
}
