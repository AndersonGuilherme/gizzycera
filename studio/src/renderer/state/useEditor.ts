import { useCallback, useEffect, useState } from 'react';
import type { Failure } from '../../shared/contract.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { EditorReport, ScriptDocument, ScriptJson, Vocabulary } from '../../shared/script.ts';
import { edited, historyOf, redone, throughout, undone, type History } from '../editor/editorHistory.ts';
import { withImageOnDisk } from '../editor/linkedImages.ts';
import { useAutosave } from './useAutosave.ts';

type Loaded = Readonly<{ document: ScriptDocument; vocabulary: Vocabulary; report: EditorReport }>;

type SetLoaded = (change: (current: Loaded | null) => Loaded | null) => void;

// The cast changed on disk (a character added from the editor): only the cast is read again; the script opened, and so
// the history of its edits, stays. A read that fails is kept to be shown (the editor goes on with the cast it had).
function useCastReading(api: GizzyApi, folder: string, setLoaded: SetLoaded) {
  const [castFailure, setCastFailure] = useState<Failure | null>(null);
  const castChanged = useCallback(async (): Promise<void> => {
    const read = await api.script.read(folder);
    setCastFailure(read.ok ? null : read.failure);
    if (read.ok) setLoaded((current) => current && { ...current, document: { ...current.document, cast: read.value.cast } });
  }, [api, folder, setLoaded]);
  return { castChanged, castFailure };
}

/** Opens the project: its document, the pickers' lists and the first check (nothing is saved by opening). */
function useLoaded(api: GizzyApi, folder: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  useEffect(() => {
    void Promise.all([api.script.read(folder), api.script.vocabulary(), api.script.check(folder)]).then(([document, vocabulary, report]) => {
      const failed = [document, vocabulary, report].find((result) => !result.ok);
      if (failed && !failed.ok) return setFailure(failed.failure);
      if (document.ok && vocabulary.ok && report.ok) setLoaded({ document: document.value, vocabulary: vocabulary.value, report: report.value });
    });
  }, [api, folder]);
  const { castChanged, castFailure } = useCastReading(api, folder, setLoaded);
  return { loaded, failure, castChanged, castFailure };
}

/** The history of the script: every change is one step to undo (or the same step, while one field is typed). */
function useHistory(loaded: Loaded | null) {
  const [history, setHistory] = useState<History | null>(null);
  const opened = loaded?.document.script;
  useEffect(() => void (opened && setHistory(historyOf(opened))), [opened]);
  const edit = useCallback((change: (script: ScriptJson) => ScriptJson, key?: string) => {
    const mark = key ? { key, at: Date.now() } : undefined;
    setHistory((current) => current && edited(current, change(current.present), mark));
  }, []);
  const undo = useCallback(() => setHistory((current) => current && undone(current)), []);
  const redo = useCallback(() => setHistory((current) => current && redone(current)), []);
  // A change core made on disk: in every version, as no step to undo.
  const relink = useCallback((change: (script: ScriptJson) => ScriptJson) => setHistory((current) => current && throughout(current, change)), []);
  return { history, edit, undo, redo, relink };
}

const shownOf = (history: History | null, loaded: Loaded | null) => ({ script: history?.present ?? null, opened: loaded?.document.script ?? null });
// The check of the last save; before any save, the one made when the project opened.
const latestReport = (saved: EditorReport | null, loaded: Loaded | null) => saved ?? loaded?.report ?? null;

type Relink = ReturnType<typeof useHistory>['relink'];

// A scenario image made while the script is open is linked on disk by core: the script is read again and that link
// enters the edited one (and every version of its history: it is no step to undo, and undo never drops it), so the
// next save keeps it instead of writing the old background back.
function useImageLinks(api: GizzyApi, folder: string, relink: Relink): void {
  useEffect(() => api.scenarios.onProgress(({ lineId, phase }) => {
    if (phase !== 'done') return;
    void api.script.read(folder).then((read) => (read.ok ? relink((script) => withImageOnDisk(script, read.value.script, lineId)) : undefined));
  }), [api, folder, relink]);
}

/** The script being edited, saved (and checked) a moment after the typing stops. */
export function useEditor(api: GizzyApi, folder: string) {
  const { loaded, failure, castChanged, castFailure } = useLoaded(api, folder);
  const { history, ...changes } = useHistory(loaded);
  useImageLinks(api, folder, changes.relink);
  const save = useAutosave(api, folder, shownOf(history, loaded));
  return { loaded, failure, history, ...changes, castChanged, castFailure, report: latestReport(save.report, loaded), saving: save.status, saveFailure: save.failure, checked: save.checked };
}

export type Editor = ReturnType<typeof useEditor>;
