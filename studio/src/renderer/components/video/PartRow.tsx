import { useTranslate } from '../../i18n.ts';
import type { PartRowView } from '../../video/episodeParts.ts';

/** `blocked`: no render may start now (one is running, or the video cannot be put together); `publishing`: a publish request runs. */
type Props = Readonly<{ row: PartRowView; blocked: boolean; publishing: boolean; onPublish: () => void; onRender: () => void; onWatch: (url: string) => void }>;

// "Marcar como publicada", or "Publicar de novo" once it changed; nothing while it is published and unchanged.
function PublishButton({ row, publishing, onPublish }: Pick<Props, 'row' | 'publishing' | 'onPublish'>) {
  const translate = useTranslate();
  if (!row.publishKey) return null;
  return <button type="button" className="chalk-button small" data-testid={`episode-publish-${row.number}`} disabled={publishing} onClick={onPublish}>{translate(row.publishKey)}</button>;
}

function WatchButton({ row, onWatch }: Pick<Props, 'row' | 'onWatch'>) {
  const translate = useTranslate();
  const { url } = row;
  if (!url) return null;
  return <button type="button" className="chalk-button small" data-testid={`episode-watch-${row.number}`} onClick={() => onWatch(url)}>{translate('episode.watch')}</button>;
}

/** One part of the episode: "Parte N · falas a–b · ~78 s", its status chip, the "changed since published" badge and its buttons. */
export function PartRow({ row, blocked, publishing, onPublish, onRender, onWatch }: Props) {
  const translate = useTranslate();
  const { number, from, to, seconds, statusKey, badgeKey } = row;
  return (
    <li className="part-row" data-testid={`episode-part-${number}`}>
      <div className="part-head">
        <span>{translate('episode.part', { number, from, to, seconds })}</span>
        <span className={`badge ${statusKey === 'episode.status.published' ? 'state-done' : 'quiet'}`} data-testid={`episode-status-${number}`}>{translate(statusKey)}</span>
        {badgeKey && <span className="badge state-stale" data-testid={`episode-changed-${number}`}>{translate(badgeKey)}</span>}
      </div>
      <div className="output-buttons">
        <PublishButton row={row} publishing={publishing} onPublish={onPublish} />
        <button type="button" className="chalk-button small" data-testid={`episode-render-${number}`} disabled={blocked} onClick={onRender}>{translate('episode.renderPart')}</button>
        <WatchButton row={row} onWatch={onWatch} />
      </div>
    </li>
  );
}
