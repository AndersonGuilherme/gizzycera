import type { UpdateNotice } from '../../shared/updates.ts';
import { useTranslate } from '../i18n.ts';

type Props = Readonly<{ notice: UpdateNotice | null; download: () => void; dismiss: () => void }>;

/** "Nova versão X disponível — o que mudou: …": once per run, until "Baixar atualização" or "Lembrar depois". */
export function UpdateBanner({ notice, download, dismiss }: Props) {
  const translate = useTranslate();
  if (!notice) return null;
  return (
    <aside className="update-banner" role="status" data-testid="update-banner">
      <strong>{translate('update.available', { version: notice.version })}</strong>
      {notice.notes.length > 0 && <span className="muted"> — {translate('update.changes')}</span>}
      {notice.notes.length > 0 && <ul>{notice.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      <p className="muted small">{translate('update.howTo')}</p>
      <div className="row">
        <button type="button" className="chalk-button small primary" data-testid="update-download" onClick={download}>{translate('update.download')}</button>
        <button type="button" className="chalk-button small quiet" data-testid="update-later" onClick={dismiss}>{translate('update.later')}</button>
      </div>
    </aside>
  );
}
