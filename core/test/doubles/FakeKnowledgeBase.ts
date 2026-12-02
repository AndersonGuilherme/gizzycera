import type { KnowledgeBase, KnowledgePlace } from '../../src/application/ports/KnowledgeBase.ts';
import type { ProjectKnowledge } from '../../src/domain/knowledge/knowledgeSection.ts';

/** A knowledge base with one fixed document, checklist item and lesson; keeps every place it was asked about. */
export class FakeKnowledgeBase implements KnowledgeBase {
  readonly places: KnowledgePlace[] = [];

  async forProject(place: KnowledgePlace): Promise<ProjectKnowledge> {
    this.places.push(place);
    return {
      kind: place.kind,
      documents: [{ file: 'oficio.md', text: '# Ofício\nMostrar, não contar.' }],
      checklist: [{ id: 'ritmo-reticencias', area: 'Ritmo', question: 'Nenhuma reticência de efeito?', kinds: [place.kind], mode: 'auto', craft: 'ellipsis' }],
      lessons: [{ id: 'L001', date: '2026-12-01', origin: 'EP001', kinds: [place.kind], outcome: 'erro', what: 'x', rule: 'Pausa curta entre falas.', why: 'y', check: 'medida', checkMode: 'auto', severity: 'alta', status: 'ativa' }],
    };
  }
}
