import { useState } from 'react';
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { Failure } from '../../../../shared/contract.ts';
import { useTranslate } from '../../../i18n.ts';
import { castFileChoice, crowdedLimit, plainIdOf, promotedExtra, promotedName } from '../../../editor/promotion.ts';
import { idOf, isScenario, listOf, namesLanguageOf, takenIdsAt, type ElementItem } from '../../../editor/sceneElements.ts';
import { FailurePanel } from '../../FailurePanel.tsx';
import { Modal } from '../../common/Modal.tsx';
import { TextField } from '../../common/TextField.tsx';
import { useLine } from '../lineAccess.ts';

type Named = Readonly<{ name: string; id: string }>;
type DialogProps = Readonly<{ entry: LibraryEntry; language: 'pt-BR' | 'en'; taken: readonly string[]; crowded?: Readonly<{ limit: number; aspect: string }>; busy: boolean; failure: Failure | null; onClose: () => void; onPromote: (named: Named) => void }>;

const PLAIN = /^[a-z0-9][a-z0-9_-]*$/;

// The name and the id: the id follows the name until the person types one of their own.
function useNamed(entry: LibraryEntry, language: 'pt-BR' | 'en') {
  const [name, setName] = useState(() => promotedName(entry, language).name);
  const [ownId, setOwnId] = useState<string | undefined>();
  return { name, id: ownId ?? plainIdOf(name), setName, setId: setOwnId };
}

// An id already in the cast or on stage is refused before it is sent; so is an empty name or an id that is no plain name.
const standingOf = ({ name, id }: Named, taken: readonly string[]) => {
  const used = taken.includes(id);
  return { used, valid: PLAIN.test(id) && !used && name.trim() !== '' };
};

/** Asks the name and the id of the new cast member (the animal's name in the project language at first). */
export function PromoteDialog({ entry, language, taken, crowded, busy, failure, onClose, onPromote }: DialogProps) {
  const translate = useTranslate();
  const named = useNamed(entry, language);
  const { used, valid } = standingOf(named, taken);
  const idHint = used ? translate('cast.alreadyIn', { id: named.id }) : translate('cast.newId', { id: named.id });
  return (
    <Modal title={translate('editor.promoteTitle', { name: entry.names[language] })} testId="promote-dialog">
      <p className="muted small">{translate('editor.promoteHint')}</p>
      {crowded && <p className="small warning-text" data-testid="promote-crowded">{translate('editor.promoteCrowded', { count: crowded.limit, aspect: crowded.aspect })}</p>}
      <TextField label={translate('cast.newName')} value={named.name} onChange={named.setName} testId="promote-name" />
      <TextField label={translate('editor.promoteId')} value={named.id} onChange={named.setId} testId="promote-id" invalid={used || !PLAIN.test(named.id)} hint={idHint} />
      {failure && <FailurePanel failure={failure} />}
      <div className="dialog-actions">
        <button type="button" className="chalk-button quiet" onClick={onClose}>{translate('common.cancel')}</button>
        <button type="button" className="chalk-button" data-testid="promote-confirm" disabled={!valid || busy} onClick={() => onPromote({ name: named.name.trim(), id: named.id })}>{translate('editor.promote')}</button>
      </div>
    </Modal>
  );
}

// The cast file first (its own save); only when it is written does the extra stand as the character, in one step to
// undo, and the editor read the cast again. A failure (an id in use, a problem core finds) changes nothing.
function usePromotion(index: number, extraId: string) {
  const { api, document, update, castChanged } = useLine(index);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const promote = async (entry: LibraryEntry, { id, name }: Named): Promise<boolean> => {
    setBusy(true);
    const added = await api.cast.add(document.folder, castFileChoice(entry, id, name));
    setBusy(false);
    if (!added.ok) {
      setFailure(added.failure);
      return false;
    }
    update((line) => promotedExtra(line, extraId, id));
    await castChanged();
    return true;
  };
  return { busy, failure, promote, clear: () => setFailure(null) };
}

// Only the line that opens the scene stands characters: an animal it places there can be made to talk.
const placedHere = (scene: unknown, id: string): boolean => isScenario(scene) && listOf(scene, 'animal').some((extra) => idOf('animal', extra) === id);

/** "Fazer falar" on an extra's row: the animal becomes a cast member that talks, standing where it was. */
export function PromoteButton({ index, item, entry }: Readonly<{ index: number; item: ElementItem; entry: LibraryEntry }>) {
  const translate = useTranslate();
  const { line, script, document } = useLine(index);
  const [asking, setAsking] = useState(false);
  // The new id is free in the cast and on stage (the extra's own id goes with it).
  const taken = [...document.cast.map(({ id }) => id), ...takenIdsAt(script.lines, index).filter((id) => id !== item.id)];
  const promotion = usePromotion(index, item.id);
  if (entry.kind !== 'animal' || !placedHere(line.scene, item.id)) return null;
  const limit = crowdedLimit(line, document.aspect);
  const crowded = limit === undefined ? undefined : { limit, aspect: document.aspect };
  const close = () => [setAsking(false), promotion.clear()];
  const promote = (named: Named) => void promotion.promote(entry, named).then((done) => done && setAsking(false));
  return (
    <>
      <button type="button" className="chalk-button small" data-testid={`element-promote-${item.id}`} title={translate('editor.promoteTitle', { name: entry.names[namesLanguageOf(document.language)] })} onClick={() => setAsking(true)}>{translate('editor.promote')}</button>
      {asking && <PromoteDialog entry={entry} language={namesLanguageOf(document.language)} taken={taken} crowded={crowded} busy={promotion.busy} failure={promotion.failure} onClose={close} onPromote={promote} />}
    </>
  );
}
