import type { CraftReport } from '../composition/knowledge.ts';
import { KIND_NAMES } from '../../../domain/knowledge/KnowledgeKind.ts';
import { findingLine } from './reviewReport.ts';

/** `gizzy qa craft`, as lines: the measures, the review items to judge and how many lessons apply. */
export function craftLines({ kind, findings, knowledge }: CraftReport): string[] {
  const review = knowledge.checklist.filter(({ mode }) => mode === 'revisao');
  const failed = findings.filter(({ status }) => status === 'falha').length;
  const series = knowledge.series ? ` da série ${knowledge.series.name}` : '';
  return [
    `projeto ${KIND_NAMES[kind]}${series}: medições automáticas`,
    ...findings.map(findingLine),
    '',
    `revisão (julgue você, ou a IA na autorrevisão de gizzy script): ${review.length} item(ns)`,
    ...review.map(({ id, question }) => `- [ ] ${question} (${id})`),
    '',
    `${knowledge.lessons.length} lição(ões) valem para este projeto: gizzy learn list${knowledge.series ? ' --serie <series.json>' : ''}`,
    `${failed} medição(ões) reprovada(s)`,
  ];
}
