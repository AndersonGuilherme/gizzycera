import { useState, type SyntheticEvent } from 'react';
import { LIBRARY_ENTRIES, positionPointOf, type LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { elementAddition, elementEditKey } from '../../../editor/elementEdits.ts';
import { elementsOf, namesLanguageOf, sceneAt, withElementPatch, withoutElement, type ElementItem } from '../../../editor/sceneElements.ts';
import { isScene } from '../../../editor/sceneTemplates.ts';
import { useEditorTools } from '../EditorContext.ts';
import { useLine } from '../lineAccess.ts';
import { ContactFields } from './ContactFields.tsx';
import { ElementGallery } from './ElementGallery.tsx';
import { ElementRow } from './ElementRow.tsx';
import { InteractionFields } from './InteractionFields.tsx';
import { MoveFields } from './MoveFields.tsx';
import { ReactionFields } from './ReactionFields.tsx';
import { ScenePlacer } from './ScenePlacer.tsx';
import { ShotFields } from './ShotFields.tsx';
import { useStageMoment } from './useStageMoment.ts';

const entryOf = (item: ElementItem): LibraryEntry | undefined => LIBRARY_ENTRIES.find(({ kind, id }) => kind === item.kind && id === item.libraryId);
// Where a picked item first stands: a prop in the middle, an animal at the far left (it walks in from there).
const START: Readonly<Record<LibraryEntry['kind'], string>> = { prop: 'center', animal: 'far-left' };

// The chosen element (dragged on the preview): the one clicked, else the last of the list.
function useChosen(items: readonly ElementItem[]) {
  const [clicked, choose] = useState<string | undefined>();
  const chosen = items.find(({ id }) => id === clicked) ?? items.at(-1);
  return { chosen, choose };
}

// Each edit is one step to undo; a change is keyed by its element and field (a drag or a run of nudges is one step).
function useElementEdits(index: number) {
  const { line, script, document, update } = useLine(index);
  const cast = document.cast.map(({ id }) => id);
  return {
    /** Adds the item and answers the id it got. */
    add: (entry: LibraryEntry): string => {
      const { id, change } = elementAddition(script, index, { entry, place: START[entry.kind], cast });
      update(change);
      return id;
    },
    change: (id: string, patch: Readonly<Record<string, unknown>>, key = Object.keys(patch).join()) => update((current) => withElementPatch(current, id, patch), elementEditKey(index, id, key)),
    remove: (item: ElementItem) => update((current) => withoutElement(current, item.id, item.kind)),
    opensScene: isScene(line.scene),
  };
}

type Aspect = Parameters<typeof positionPointOf>[1];
// Where the chosen element stands now, as a point of the frame (a named place: its point), for the arrow keys.
function pointOf(place: unknown, aspect: Aspect, positions: readonly string[]): Readonly<{ x: number; y: number }> | undefined {
  if (typeof place === 'string') return positions.includes(place) ? positionPointOf(place as Parameters<typeof positionPointOf>[0], aspect) : undefined;
  return typeof place === 'object' && place !== null ? (place as { x: number; y: number }) : undefined;
}

// The fold opens by itself only once, when the first element is added; after that the person opens and closes it.
function useFoldOpen(count: number) {
  const [open, setOpen] = useState(count > 0);
  return { open, opened: () => setOpen(true), toggled: (event: SyntheticEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open) };
}

type Edits = ReturnType<typeof useElementEdits>;
type ListProps = Readonly<{ index: number; items: readonly ElementItem[]; chosen?: ElementItem; choose: (id: string) => void; nameOf: (item: ElementItem) => string; edits: Edits; language: 'pt-BR' | 'en'; added: () => void }>;

// "+ Adicionar" and the gallery it opens; the item picked becomes the chosen element.
function AddElement({ index, edits, choose, language, added }: ListProps) {
  const translate = useTranslate();
  const [adding, setAdding] = useState(false);
  const pick = (entry: LibraryEntry) => [choose(edits.add(entry)), setAdding(false), added()];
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
  const { index, items, chosen, choose, nameOf, edits } = props;
  return (
    <div className="elements-side">
      {items.length === 0 && <p className="muted small">{translate('editor.elementsNone')}</p>}
      <ul className="element-list">{items.map((item) => <ElementRow key={`${item.kind}-${item.id}`} index={index} item={item} entry={entryOf(item)} name={nameOf(item)} selected={item === chosen} select={() => choose(item.id)} change={(patch, key) => edits.change(item.id, patch, key)} remove={() => edits.remove(item)} />)}</ul>
      <AddElement {...props} />
    </div>
  );
}

const MOMENT_FIELDS = ['moves', 'hold', 'give', 'throw', 'point', 'wind', 'lights', 'open', 'touch', 'highFive', 'holdHands', 'release', 'hug', 'shot'];

// "Neste momento": starts open on a line that already makes something happen; then the person opens and closes it.
function MomentFold({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const moment = useStageMoment(index);
  const [open, setOpen] = useState(() => MOMENT_FIELDS.some((field) => moment.line[field] !== undefined));
  return (
    <details className="fold moment" open={open} onToggle={(event) => setOpen(event.currentTarget.open)} data-testid={`moment-${index}`}>
      <summary>{translate('editor.moment')}</summary>
      <p className="muted small">{translate('editor.momentHint')}</p>
      <div className="moment-groups">
        <MoveFields moment={moment} index={index} />
        <InteractionFields moment={moment} index={index} />
        <ContactFields moment={moment} index={index} />
        <ReactionFields moment={moment} index={index} />
        <ShotFields moment={moment} index={index} />
      </div>
    </details>
  );
}

function ElementsFold({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { line, document, vocabulary } = useLine(index);
  const items = elementsOf(line);
  const { chosen, choose } = useChosen(items);
  const edits = useElementEdits(index), fold = useFoldOpen(items.length);
  const language = namesLanguageOf(document.language);
  const nameOf = (item: ElementItem) => entryOf(item)?.names[language] ?? item.id;
  const point = chosen && pointOf(chosen.place, document.aspect === '16:9' ? '16:9' : '9:16', vocabulary.elementPositions);
  return (
    <details className="fold elements" open={fold.open} onToggle={fold.toggled} data-testid={`elements-${index}`}>
      <summary>{translate('editor.elementsCount', { count: items.length })}</summary>
      {!edits.opensScene && <p className="muted small">{translate('editor.elementsChanges')}</p>}
      <div className="elements-body">
        <ScenePlacer index={index} name={chosen && nameOf(chosen)} point={point} place={(next) => chosen && edits.change(chosen.id, { position: next })} />
        <ElementList index={index} items={items} chosen={chosen} choose={choose} nameOf={nameOf} edits={edits} language={language} added={fold.opened} />
      </div>
    </details>
  );
}

/**
 * "Elementos da cena" of an open line in a scenario: the small preview to drag on, a row per element and the gallery;
 * then "Neste momento", what the line makes happen on stage (its own fold, open even when the elements are folded).
 */
export function ElementsSection({ index }: Readonly<{ index: number }>) {
  const { script } = useEditorTools();
  if (sceneAt(script.lines, index)?.scene.type !== 'scenario') return null;
  return (
    <>
      <ElementsFold index={index} />
      <MomentFold index={index} />
    </>
  );
}
