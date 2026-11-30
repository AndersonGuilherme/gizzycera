import { useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import { useTranslate } from '../../i18n.ts';
import { ConfirmDialog } from '../common/ConfirmDialog.tsx';

type Props = Readonly<{ api: GizzyApi; folder: string; pressed: boolean; onFile: (file: string) => void; testId: string }>;

// The projects whose person already confirmed the notice in this run of the Studio: it is asked before the first use.
const confirmed = new Set<string>();

// The notice once asked and the copy made: its path in the project goes to `onFile` (nothing when the dialog was closed).
function useOwnMusic({ api, folder, onFile }: Pick<Props, 'api' | 'folder' | 'onFile'>) {
  const [asking, setAsking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const pick = async () => {
    setAsking(false);
    confirmed.add(folder);
    const answer = await api.music.importFile(folder);
    setFailure(answer.ok ? null : answer.failure.message);
    if (answer.ok && answer.value !== null) onFile(answer.value);
  };
  return { asking, setAsking, failure, pick };
}

/** "Usar minha música…": the responsibility notice (before the first use), then the dialog; the copy stays in the project's music/. */
export function OwnMusicButton({ api, folder, pressed, onFile, testId }: Props) {
  const translate = useTranslate();
  const { asking, setAsking, failure, pick } = useOwnMusic({ api, folder, onFile });
  return (
    <>
      <button type="button" className="chalk-button small" aria-pressed={pressed} data-testid={`${testId}-own`} onClick={() => (confirmed.has(folder) ? void pick() : setAsking(true))}>{translate('music.own')}</button>
      {failure && <p className="warning-text" role="alert" data-testid={`${testId}-own-failed`}>{failure}</p>}
      {asking && (
        <ConfirmDialog title={translate('music.noticeTitle')} confirm={translate('music.noticeConfirm')} onConfirm={() => void pick()} onCancel={() => setAsking(false)}>
          <p data-testid="music-notice">{translate('music.notice')}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
