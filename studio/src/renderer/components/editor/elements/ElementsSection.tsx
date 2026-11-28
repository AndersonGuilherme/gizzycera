import { useState } from 'react';
import { LIBRARY_ENTRIES, type LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { elementsOf, namesLanguageOf, sceneAt, takenIdsAt, withElementAmong, withElementPatch, withoutElement, type ElementItem } from '../../../editor/sceneElements.ts';
import { isScene } from '../../../editor/sceneTemplates.ts';
import { useEditorTools } from '../EditorContext.ts';
import { useLine } from '../lineAccess.ts';
import { ElementGallery } from './ElementGallery.tsx';
import { ElementRow } from './ElementRow.tsx';
import { ScenePlacer } from './ScenePlacer.tsx';

const entryOf = (item: ElementItem): LibraryEntry | undefined => LIBRARY_ENTRIES.find(({ kind, id }) => kind === item.kind && id === item.libraryId);
// Where a picked item first stands: a prop in the middle, an animal at the far left (it walks in from there).
const START: Readonly<Record<LibraryEntry['kind'], string>> = { prop: 'center', animal: 'far-left' };

// The chosen element (dragged on the preview): the one clicked, else the last of the list.
function useChosen(items: readonly ElementItem[]) {
  const [clicked, choose] = useState<string | undefined>();
  const chosen = items.find(({ id }) => id === clicked) ?? items.at(-1);
  return { chosen, choose };
}

function useElementEdits(index: number) {
  const { line, script, document, update } = useLine(index);
  const taken = [...takenIdsAt(script.lines, index), ...document.cast.map(({ id }) => id)];
  return {
    add: (entry: LibraryEntry) => update((current) => withElementAmong(current, { entry, place: START[entry.kind], taken })),
    change: (id: string, patch: Readonly<Record<string, unknown>>, key = Object.keys(patch).join()) => update((current) => withElementPatch(current, id, patch), `${index}.element.${id}.${key}`),
    remove: (id: string) => update((current) => withoutElement(current, id)),
    opensScene: isScene(line.scene),
  };
}

type Edits = ReturnType<typeof useElementEdits>;
type ListProps = Readonly<{ index: number; items: readonly ElementItem[]; chosen?: ElementItem; choose: (id: string | undefined) => void; nameOf: (item: ElementItem) => string; edits: Edits; language: 'pt-BR' | 'en' }>;

// "+ Adicionar" and the gallery it opens; the item picked becomes the chosen element.
function AddElement({ index, edits, choose, language }: ListProps) {
  const translate = useTranslate();
  const [adding, setAdding] = useState(false);
  const pick = (entry: LibraryEntry) => [edits.add(entry), setAdding(false), choose(undefined)];
  return (
    <>
      <button type="button" className="chalk-button small" data-testid={`add-element-${index}`} onClick={() => setAdding(true)}>{translate('editor.addElement')}</button>
      {adding && <ElementGallery language={language} onClose={() => setAdding(false)} onPick={pick} />}
    </>
  );
}

// The rows of the line's elements and the button that opens the gallery.
function ElementList(props: ListProps) {
  const translate = useTranslate();
  const { items, chosen, choose, nameOf, edits } = props;
  return (
    <div className="elements-side">
      {items.length === 0 && <p className="muted small">{translate('editor.elementsNone')}</p>}
      <ul className="element-list">{items.map((item) => <ElementRow key={`${item.kind}-${item.id}`} item={item} entry={entryOf(item)} name={nameOf(item)} selected={item === chosen} select={() => choose(item.id)} change={(patch, key) => edits.change(item.id, patch, key)} remove={() => edits.remove(item.id)} />)}</ul>
      <AddElement {...props} />
    </div>
  );
}

function ElementsFold({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { line, document } = useLine(index);
  const items = elementsOf(line);
  const { chosen, choose } = useChosen(items);
  const edits = useElementEdits(index);
  const language = namesLanguageOf(document.language);
  const nameOf = (item: ElementItem) => entryOf(item)?.names[language] ?? item.id;
  return (
    <details className="fold elements" open={items.length > 0} data-testid={`elements-${index}`}>
      <summary>{translate('editor.elementsCount', { count: items.length })}</summary>
      {!edits.opensScene && <p className="muted small">{translate('editor.elementsChanges')}</p>}
      <div className="elements-body">
        <ScenePlacer index={index} name={chosen && nameOf(chosen)} place={(point) => chosen && edits.change(chosen.id, { position: point })} />
        <ElementList index={index} items={items} chosen={chosen} choose={choose} nameOf={nameOf} edits={edits} language={language} />
      </div>
    </details>
  );
}

/** "Elementos da cena" of an open line in a scenario: the small preview to drag on, a row per element and the gallery. */
export function ElementsSection({ index }: Readonly<{ index: number }>) {
  const { script } = useEditorTools();
  return sceneAt(script.lines, index)?.scene.type === 'scenario' ? <ElementsFold index={index} /> : null;
}
