import { useCallback, useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { AiDraft } from '../../shared/scriptAi.ts';

/**
 * The AI drafts of the projects folder (empty while they load), shown in the file manager or moved to the trash;
 * `failure`: why the last open or trash did not happen (shown, never silent).
 */
export function useDrafts(api: GizzyApi) {
  const [drafts, setDrafts] = useState<readonly AiDraft[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const reload = useCallback(() => void api.drafts.list().then((listed) => listed.ok && setDrafts(listed.value)), [api]);
  useEffect(reload, [reload]);
  const open = useCallback(async (folder: string) => {
    const opened = await api.drafts.open(folder);
    setFailure(opened.ok ? null : opened.failure.message);
  }, [api]);
  const trash = useCallback(async (folder: string) => {
    const trashed = await api.drafts.trash(folder);
    setFailure(trashed.ok ? null : trashed.failure.message);
    reload();
  }, [api, reload]);
  return { drafts, failure, open: (folder: string) => void open(folder), trash: (folder: string) => void trash(folder) };
}
