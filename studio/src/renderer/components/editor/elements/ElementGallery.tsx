import { useState } from 'react';
import { LIBRARY_ENTRIES, PROP_GROUPS, type LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import { matchesSearch } from '../../../editor/sceneElements.ts';
import { Modal } from '../../common/Modal.tsx';
import { Segmented } from '../../common/Segmented.tsx';
import { TextField } from '../../common/TextField.tsx';
import { ElementStill } from './ElementStill.tsx';

type Shelf = 'all' | 'animals' | (typeof PROP_GROUPS)[number];
type Props = Readonly<{ language: 'pt-BR' | 'en'; onPick: (entry: LibraryEntry) => void; onClose: () => void }>;

const SHELVES: readonly Shelf[] = ['all', ...PROP_GROUPS, 'animals'];
const STILL_HEIGHT = 64;

// "all" and "animals" are shelves of their own; any other shelf is a prop group.
const SPECIAL_SHELVES: Readonly<Record<string, (entry: LibraryEntry) => boolean>> = { all: () => true, animals: (entry) => entry.kind === 'animal' };
const SHELF_NAMES = { all: 'editor.galleryAll', animals: 'editor.galleryAnimals' } as const;

const onShelf = (entry: LibraryEntry, shelf: Shelf): boolean => SPECIAL_SHELVES[shelf]?.(entry) ?? (entry.kind === 'prop' && entry.group === shelf);

function useShelfName(): (shelf: Shelf) => string {
  const translate = useTranslate();
  return (shelf) => (Object.hasOwn(SHELF_NAMES, shelf) ? translate(SHELF_NAMES[shelf as keyof typeof SHELF_NAMES]) : labelOf(translate, 'group', shelf));
}

function Choice({ entry, language, pick }: Readonly<{ entry: LibraryEntry; language: 'pt-BR' | 'en'; pick: () => void }>) {
  const name = entry.names[language];
  return (
    <button type="button" className="option-choice gallery-choice" title={name} data-testid={`gallery-${entry.kind}-${entry.id}`} onClick={pick}>
      <ElementStill entry={entry} height={STILL_HEIGHT} />
      <span className="option-name">{name}</span>
    </button>
  );
}

/** "+ Adicionar": the library's props and animals, searched by name or tag and shelved by group; a click picks one. */
export function ElementGallery({ language, onPick, onClose }: Props) {
  const translate = useTranslate();
  const shelfName = useShelfName();
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<Shelf>('all');
  const shown = LIBRARY_ENTRIES.filter((entry) => onShelf(entry, shelf) && matchesSearch(entry, query, language));
  return (
    <Modal title={translate('editor.gallery')} testId="element-gallery">
      <div className="gallery-tools">
        <TextField label={translate('editor.gallerySearch')} value={query} onChange={setQuery} testId="gallery-search" />
        <Segmented label={translate('editor.galleryGroups')} value={shelf} options={SHELVES} name={shelfName} onChange={setShelf} testId="gallery-shelves" />
      </div>
      {shown.length === 0 && <p className="muted">{translate('editor.galleryEmpty')}</p>}
      <div className="option-grid gallery-grid">{shown.map((entry) => <Choice key={`${entry.kind}-${entry.id}`} entry={entry} language={language} pick={() => onPick(entry)} />)}</div>
      <div className="dialog-actions"><button type="button" className="chalk-button" data-testid="gallery-close" onClick={onClose}>{translate('editor.galleryClose')}</button></div>
    </Modal>
  );
}
