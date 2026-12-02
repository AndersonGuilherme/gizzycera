import { blocksOf, type Block } from '../guide/markdown.ts';

/**
 * The AI's self-review of a script (core's output/revisao-do-roteiro.md, in pt-BR): whether the revised script was kept,
 * the checklist items still open and the app's measures that failed, what the AI fixed, what was fine, and why a
 * revision was not kept.
 */
export type ReviewReport = Readonly<{ applied: boolean | undefined; open: readonly string[]; failed: readonly string[]; fixed: readonly string[]; ok: readonly string[]; problems: readonly string[] }>;
type Section = Exclude<keyof ReviewReport, 'applied'> | 'measures' | 'other';

// The headings core writes, and the section each one starts.
const SECTIONS: Readonly<Record<string, Section>> = {
  'Em aberto': 'open', 'Corrigido pela IA': 'fixed', 'Conferido sem problema': 'ok',
  'Medições do app (gizzy qa craft)': 'measures', 'Por que a versão revisada não foi usada': 'problems',
};
const FAILED = /^\[falha\]\s*/;
const APPLIED = /^Versão revisada aplicada: (sim|não)/;

type State = Readonly<{ section: Section; report: ReviewReport }>;
const EMPTY: ReviewReport = { applied: undefined, open: [], failed: [], fixed: [], ok: [], problems: [] };

// A list's items go to its section; a failed measure is open too (the passed ones are left out).
function withItems(report: ReviewReport, section: Section, items: readonly string[]): ReviewReport {
  if (section === 'measures') return { ...report, failed: [...report.failed, ...items.filter((item) => FAILED.test(item)).map((item) => item.replace(FAILED, ''))] };
  if (section === 'other') return report;
  return { ...report, [section]: [...report[section], ...items] };
}

// A known heading starts its section; another top heading ends the one before; a smaller one keeps it.
const sectionAfter = (heading: Extract<Block, { kind: 'heading' }>, section: Section): Section => SECTIONS[heading.text] ?? (heading.level <= 2 ? 'other' : section);

function step({ section, report }: State, block: Block): State {
  if (block.kind === 'heading') return { section: sectionAfter(block, section), report };
  if (block.kind === 'list') return { section, report: withItems(report, section, block.items) };
  const applied = block.kind === 'paragraph' ? APPLIED.exec(block.text) : null;
  return { section, report: applied ? { ...report, applied: applied[1] === 'sim' } : report };
}

export const reviewOf = (markdown: string): ReviewReport => blocksOf(markdown).reduce(step, { section: 'other', report: EMPTY }).report;
