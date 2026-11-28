import { useCallback, useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { AiDraft } from '../../shared/scriptAi.ts';

/** The AI drafts of the projects folder (empty while they load), shown in the file manager or moved to the trash. */
export function useDrafts(api: GizzyApi) {
  const [drafts, setDrafts] = useState<readonly AiDraft[]>([]);
  const reload = useCallback(() => void api.drafts.list().then((listed) => listed.ok && setDrafts(listed.value)), [api]);
  useEffect(reload, [reload]);
  const open = useCallback((folder: string) => void api.drafts.open(folder), [api]);
  const trash = useCallback(async (folder: string) => {
    await api.drafts.trash(folder);
    reload();
  }, [api, reload]);
  return { drafts, open, trash: (folder: string) => void trash(folder) };
}
