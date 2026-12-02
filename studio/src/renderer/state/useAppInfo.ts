import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { UpdateNotice } from '../../shared/updates.ts';

/**
 * The running version and a newer published one. The main process asks GitHub once per run; the notice shows until
 * "Baixar atualização" or "Lembrar depois" (the next run asks again). Offline or failing: no notice, nothing said.
 */
export function useAppInfo(api: GizzyApi) {
  const [version, setVersion] = useState<string | null>(null);
  const [notice, setNotice] = useState<UpdateNotice | null>(null);
  useEffect(() => {
    void api.app.version().then((result) => result.ok && setVersion(result.value));
    void api.app.update().then((result) => result.ok && setNotice(result.value));
  }, [api]);
  const dismiss = useCallback(() => setNotice(null), []);
  const download = useCallback(() => {
    void api.app.openUpdate();
    setNotice(null);
  }, [api]);
  return { version, notice, dismiss, download };
}

/** The running version, for the screens that show it (Settings, the first run). */
export const VersionContext = createContext<string | null>(null);
export const useVersion = (): string | null => useContext(VersionContext);
