import type { CatalogItem, CatalogNames } from '../../application/ports/Catalog.ts';

type Json = Readonly<Record<string, unknown>>;
type Spec = Readonly<{ id: string; names: CatalogNames; group: 'touch' | 'pair' | 'gesture'; fixture: string; frame: number; tags: readonly [string, string] }>;

const GROUPS: Readonly<Record<Spec['group'], CatalogNames>> = {
  touch: { 'pt-BR': 'toques', en: 'touches' },
  pair: { 'pt-BR': 'em dupla', en: 'in pairs' },
  gesture: { 'pt-BR': 'gestos', en: 'gestures' },
};

// One entry per interaction kind, drawn at the frame where the reach is done (the contact sheet's own frame).
const SPECS: readonly Spec[] = [
  { id: 'tickle', names: { 'pt-BR': 'cócegas', en: 'tickle' }, group: 'touch', fixture: 'tickle-gizzy-gizzy', frame: 55, tags: ['cócegas', 'tickle'] },
  { id: 'poke', names: { 'pt-BR': 'cutucar', en: 'poke' }, group: 'touch', fixture: 'poke-gizzy-gizzy', frame: 55, tags: ['cutucar', 'poke'] },
  { id: 'touch', names: { 'pt-BR': 'tocar', en: 'touch' }, group: 'touch', fixture: 'touch-gizzy-gizzy', frame: 55, tags: ['tocar', 'touch'] },
  { id: 'pat', names: { 'pt-BR': 'afago', en: 'pat' }, group: 'touch', fixture: 'pat-gizzy-gizzy', frame: 55, tags: ['afagar', 'pat'] },
  { id: 'high-five', names: { 'pt-BR': 'toca aqui', en: 'high five' }, group: 'pair', fixture: 'high-five', frame: 40, tags: ['toca aqui', 'high five'] },
  { id: 'hold-hands', names: { 'pt-BR': 'de mãos dadas', en: 'holding hands' }, group: 'pair', fixture: 'hold-hands-still', frame: 60, tags: ['mãos dadas', 'holding hands'] },
  { id: 'hug', names: { 'pt-BR': 'abraço', en: 'hug' }, group: 'pair', fixture: 'hug-gizzy-gizzy', frame: 60, tags: ['abraço', 'hug'] },
  // A pose (`sneeze-elbow`), shown on Nina, Fofo and Pino.
  { id: 'sneeze-elbow', names: { 'pt-BR': 'espirro no braço', en: 'sneeze into the elbow' }, group: 'gesture', fixture: 'sneeze-elbow', frame: 45, tags: ['espirro', 'sneeze'] },
];

/** The interaction kinds, each drawn from its stage fixture (`readFixture(name)`: the `ScenePreview` props JSON). */
export function interactionItems(readFixture: (name: string) => Json): CatalogItem[] {
  return SPECS.map(({ id, names, group, fixture, frame, tags }) => ({
    kind: 'interaction', id, names, group, groupNames: GROUPS[group], tags: { 'pt-BR': [tags[0], GROUPS[group]['pt-BR']], en: [tags[1], GROUPS[group].en] },
    colors: [], look: { preview: readFixture(fixture), frame },
  }));
}
