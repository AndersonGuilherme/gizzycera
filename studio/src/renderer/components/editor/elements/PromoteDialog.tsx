import { useState } from 'react';
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { Failure } from '../../../../shared/contract.ts';
import type { EditorCastMember } from '../../../../shared/script.ts';
import { useTranslate } from '../../../i18n.ts';
import {
  castFileChoice, crowdedLimit, plainIdOf, promotedScript, promotionDefaults, promotionStanding, type CastFileChoice, type Named, type PromotionContext, type Standing,
} from '../../../editor/promotion.ts';
import { idOf, isScenario, listOf, namesLanguageOf, takenIdsAt, type ElementItem } from '../../../editor/sceneElements.ts';
import { FailurePanel } from '../../FailurePanel.tsx';
import { Modal } from '../../common/Modal.tsx';
import { TextField } from '../../common/TextField.tsx';
import { useLine } from '../lineAccess.ts';

type Asking = Readonly<{ entry: LibraryEntry; extraId: string; language: 'pt-BR' | 'en'; context: PromotionContext; crowded?: Readonly<{ limit: number; aspect: string }> }>;
type DialogProps = Asking & Readonly<{ busy: boolean; failure: Failure | null; onClose: () => void; onPromote: (named: Named, standing: Standing) => void }>;
type Translate = ReturnType<typeof useTranslate>;

// The name and the id: the id follows the name (unless it started as the extra's own) until the person types one.
function useNamed({ entry, extraId, language, context }: Asking) {
  const [start] = useState(() => promotionDefaults({ entry, extraId, language, look: castFileChoice(entry, extraId, '') }, context));
  const [name, setName] = useState(start.name);
  const [ownId, setOwnId] = useState<string | undefined>();
  const followed = start.id === plainIdOf(start.name) ? plainIdOf(name) : start.id;
  return { name, id: ownId ?? followed, setName, setId: setOwnId };
}

const memberName = (cast: readonly EditorCastMember[], id: string) => cast.find((member) => member.id === id)?.name ?? id;

// What the id field says under it, for each standing.
const ID_HINTS: Readonly<Record<Standing, (translate: Translate, named: Named, cast: readonly EditorCastMember[]) => string | undefined>> = {
  new: (translate, { id }) => translate('cast.newId', { id }),
  reuse: (translate, { id }, cast) => translate('editor.promoteReuse', { name: memberName(cast, id) }),
  badId: (translate) => translate('cast.badId'),
  idTaken: (translate, { id }) => translate('editor.promoteIdTaken', { id }),
  noName: (translate, { id }) => translate('cast.newId', { id }),
  nameTaken: (translate, { id }) => translate('cast.newId', { id }),
};
const READY: ReadonlySet<Standing> = new Set(['new', 'reuse']);

function Actions({ standing, named, busy, onClose, onPromote, cast }: Readonly<{ standing: Standing; named: Named; busy: boolean; cast: readonly EditorCastMember[] }> & Pick<DialogProps, 'onClose' | 'onPromote'>) {
  const translate = useTranslate();
  const label = standing === 'reuse' ? translate('editor.promoteReuseConfirm', { name: memberName(cast, named.id) }) : translate('editor.promote');
  return (
    <div className="dialog-actions">
      <button type="button" className="chalk-button quiet" onClick={onClose}>{translate('common.cancel')}</button>
      <button type="button" className="chalk-button" data-testid="promote-confirm" disabled={!READY.has(standing) || busy} onClick={() => onPromote({ name: named.name.trim(), id: named.id }, standing)}>{label}</button>
    </div>
  );
}

/** Asks the name and the id of the new cast member (the animal's name in the project language, the extra's id at first). */
export function PromoteDialog(props: DialogProps) {
  const translate = useTranslate();
  const { entry, extraId, language, context, crowded, failure } = props;
  const named = useNamed(props);
  const standing = promotionStanding(named, castFileChoice(entry, extraId, ''), context);
  return (
    <Modal title={translate('editor.promoteTitle', { name: entry.names[language] })} testId="promote-dialog">
      <p className="muted small">{translate('editor.promoteHint')}</p>
      {crowded && <p className="small warning-text" data-testid="promote-crowded">{translate('editor.promoteCrowded', { count: crowded.limit, aspect: crowded.aspect })}</p>}
      <TextField label={translate('cast.newName')} value={named.name} onChange={named.setName} testId="promote-name" invalid={standing === 'nameTaken'} hint={standing === 'nameTaken' ? translate('editor.promoteNameTaken', { name: named.name.trim() }) : undefined} />
      <TextField label={translate('editor.promoteId')} value={named.id} onChange={named.setId} testId="promote-id" invalid={standing === 'badId' || standing === 'idTaken'} hint={ID_HINTS[standing](translate, named, context.cast)} />
      {failure && <FailurePanel failure={failure} />}
      <Actions standing={standing} named={named} busy={props.busy} cast={context.cast} onClose={props.onClose} onPromote={props.onPromote} />
    </Modal>
  );
}

// The cast file first (its own save; none when a cast member drawn as this animal is used again); only then does the
// extra stand as the character, in one step to undo across its scene, and the editor read the cast again (a failure
// of that read shows in the check panel). A failure of the cast file changes nothing.
function usePromotion(index: number, extraId: string) {
  const { api, document, edit, castChanged } = useLine(index);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const added = (choice: CastFileChoice, standing: Standing) => (standing === 'reuse' ? Promise.resolve(null) : api.cast.add(document.folder, choice).then((answer) => (answer.ok ? null : answer.failure)));
  const promote = async (entry: LibraryEntry, { id, name }: Named, standing: Standing): Promise<boolean> => {
    setBusy(true);
    const refused = await added(castFileChoice(entry, id, name), standing);
    setBusy(false);
    setFailure(refused);
    if (refused) return false;
    edit((script) => promotedScript(script, { index, extraId, characterId: id }));
    await castChanged();
    return true;
  };
  return { busy, failure, promote, clear: () => setFailure(null) };
}

// Only the line that opens the scene stands characters: an animal it places there can be made to talk.
const placedHere = (scene: unknown, id: string): boolean => isScenario(scene) && listOf(scene, 'animal').some((extra) => idOf('animal', extra) === id);
const charactersIn = (scene: unknown): readonly string[] => (isScenario(scene) && Array.isArray(scene.characters) ? scene.characters.map((each) => String((each as { character?: unknown }).character)) : []);

// What the dialog weighs against: the cast, the ids in use (the extra's own goes with it), who stands in the scene.
function useAsking(index: number, item: ElementItem, entry: LibraryEntry): Asking {
  const { line, script, document } = useLine(index);
  const taken = [...document.cast.map(({ id }) => id), ...takenIdsAt(script.lines, index).filter((id) => id !== item.id)];
  const limit = crowdedLimit(line, document.aspect);
  const crowded = limit === undefined ? undefined : { limit, aspect: document.aspect };
  return { entry, extraId: item.id, language: namesLanguageOf(document.language), context: { cast: document.cast, taken, onStage: charactersIn(line.scene) }, crowded };
}

/** "Fazer falar" on an extra's row: the animal becomes a cast member that talks, standing where it was. */
export function PromoteButton({ index, item, entry }: Readonly<{ index: number; item: ElementItem; entry: LibraryEntry }>) {
  const translate = useTranslate();
  const { line } = useLine(index);
  const [open, setOpen] = useState(false);
  const asking = useAsking(index, item, entry);
  const promotion = usePromotion(index, item.id);
  if (entry.kind !== 'animal' || !placedHere(line.scene, item.id)) return null;
  const close = () => [setOpen(false), promotion.clear()];
  const promote = (named: Named, standing: Standing) => void promotion.promote(entry, named, standing).then((done) => done && setOpen(false));
  return (
    <>
      <button type="button" className="chalk-button small" data-testid={`element-promote-${item.id}`} title={translate('editor.promoteTitle', { name: entry.names[asking.language] })} onClick={() => [promotion.clear(), setOpen(true)]}>{translate('editor.promote')}</button>
      {open && <PromoteDialog {...asking} busy={promotion.busy} failure={promotion.failure} onClose={close} onPromote={promote} />}
    </>
  );
}
