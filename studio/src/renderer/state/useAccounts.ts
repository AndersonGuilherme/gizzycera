import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyProvider, KeysStatus } from '../../shared/accounts.ts';
import type { Failure, Result } from '../../shared/contract.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import { pendingKeys, type KeyDrafts } from './keyDrafts.ts';

/** The last answer of a key row: a test that worked (with its numbers) or a failure to show. */
export type KeyOutcome = Readonly<{ ok: true; model: string; inputTokens: number; outputTokens: number }> | Readonly<{ ok: false; failure: Failure }>;
type Rows = Readonly<Partial<Record<KeyProvider, Readonly<{ busy: boolean; outcome?: KeyOutcome }>>>>;

// The rows: busy while a call runs, then its outcome (nothing for a save or a remove that worked).
function useRows() {
  const [rows, setRows] = useState<Rows>({});
  const begin = useCallback((provider: KeyProvider) => setRows((all) => ({ ...all, [provider]: { busy: true } })), []);
  const settle = useCallback((provider: KeyProvider, outcome?: KeyOutcome) => setRows((all) => ({ ...all, [provider]: { busy: false, outcome } })), []);
  return { rows, begin, settle };
}

// What each key field holds, kept here (not in the field) so a move in the wizard or leaving Settings can save it.
function useDrafts() {
  const [drafts, setDrafts] = useState<KeyDrafts>({});
  const latest = useRef(drafts);
  latest.current = drafts;
  const setDraft = useCallback((provider: KeyProvider, key: string) => setDrafts((all) => ({ ...all, [provider]: key })), []);
  return { drafts, latest, setDraft };
}

// The keys' status, and one call of a row: busy, then its outcome, then the status asked again.
function useKeyCalls(api: GizzyApi) {
  const [status, setStatus] = useState<KeysStatus | null>(null);
  const { rows, begin, settle } = useRows();
  const refresh = useCallback(() => void api.keys.status().then((result) => result.ok && setStatus(result.value)), [api]);
  useEffect(refresh, [refresh]);
  // A save or remove shows only its failure; a test shows its answer either way. The status is asked again after each.
  const act = useCallback(async <T,>(provider: KeyProvider, call: () => Promise<Result<T>>, shown: (value: T) => KeyOutcome | undefined) => {
    begin(provider);
    const result = await call();
    settle(provider, result.ok ? shown(result.value) : result);
    refresh();
    return result.ok;
  }, [begin, settle, refresh]);
  return { status, rows, act };
}

/** The AI accounts: where each key is (never its value), what is typed, and the save / test / remove of each row. */
export function useAccounts(api: GizzyApi) {
  const { status, rows, act } = useKeyCalls(api);
  const { drafts, latest, setDraft } = useDrafts();
  // A saved key leaves its field; a refused one stays there, with the reason under it.
  const save = useCallback(async (provider: KeyProvider, key: string) => {
    if (await act(provider, () => api.keys.set(provider, key), () => undefined)) setDraft(provider, '');
  }, [api, act, setDraft]);
  const savePending = useCallback(async () => void (await Promise.all(pendingKeys(latest.current).map(([provider, key]) => save(provider, key)))), [latest, save]);
  const test = useCallback((provider: KeyProvider) => void act(provider, () => api.keys.test(provider), (check) => ({ ok: true, ...check })), [api, act]);
  const remove = useCallback((provider: KeyProvider) => void act(provider, () => api.keys.remove(provider), () => undefined), [api, act]);
  // The service's official key page, opened by main in the browser (the window names only the service).
  const openPage = useCallback((provider: KeyProvider) => void api.app.openKeyPage(provider), [api]);
  return { status, rows, drafts, setDraft, save, savePending, test, remove, openPage };
}

export type Accounts = ReturnType<typeof useAccounts>;
