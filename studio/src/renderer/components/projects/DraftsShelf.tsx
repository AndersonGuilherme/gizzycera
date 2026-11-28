import { useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { AiDraft } from '../../../shared/scriptAi.ts';
import { useTranslate } from '../../i18n.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { useDrafts } from '../../state/useDrafts.ts';
import { ConfirmDialog } from '../common/ConfirmDialog.tsx';
import { Icon } from '../common/Icon.tsx';

type RowProps = Readonly<{ draft: AiDraft; onOpen: (folder: string) => void; onTrash: (draft: AiDraft) => void }>;

function DraftRow({ draft, onOpen, onTrash }: RowProps) {
  const translate = useTranslate();
  const { language } = useSetup().settings;
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(draft.modified);
  return (
    <li className="draft-row" data-testid="draft" data-folder={draft.folder}>
      <strong>{translate('drafts.name', { name: draft.name })}</strong>
      <span className="muted">{translate('drafts.problems', { count: draft.problems })} · {translate('home.modified', { when })}</span>
      <button type="button" className="chalk-button small" data-testid="draft-open" onClick={() => onOpen(draft.folder)}><Icon name="folder" /> {translate('drafts.open')}</button>
      <button type="button" className="chalk-button small quiet" data-testid="draft-trash" onClick={() => onTrash(draft)}>{translate('drafts.trash')}</button>
    </li>
  );
}

/** The drafts failed AI runs left in the projects folder: named and listed, so what was paid for is never hidden. */
export function DraftsShelf({ api }: Readonly<{ api: GizzyApi }>) {
  const translate = useTranslate();
  const { drafts, failure, open, trash } = useDrafts(api);
  const [trashing, setTrashing] = useState<AiDraft | null>(null);
  if (drafts.length === 0) return null;
  return (
    <section className="drafts" data-testid="drafts">
      <h3>{translate('drafts.title')}</h3>
      <p>{translate('drafts.intro')}</p>
      <ul className="draft-list">{drafts.map((draft) => <DraftRow key={draft.folder} draft={draft} onOpen={open} onTrash={setTrashing} />)}</ul>
      {failure && <p className="warning-text" role="alert" data-testid="draft-failed">{failure}</p>}
      {trashing && (
        <ConfirmDialog title={translate('drafts.trashTitle')} confirm={translate('home.trashConfirm')} danger onCancel={() => setTrashing(null)} onConfirm={() => [trash(trashing.folder), setTrashing(null)]}>
          <p>{translate('drafts.trashQuestion', { name: trashing.name })}</p>
          <p className="folder">{trashing.folder}</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
