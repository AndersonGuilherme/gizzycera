import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type Dispatch } from 'react';
import type { RevisionKind, RevisionRequest } from '../../shared/scriptAi.ts';
import type { EditorReport, ScriptJson } from '../../shared/script.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { EditorTools } from '../components/editor/EditorContext.ts';
import { landerOf, type AiApplied, type Land } from '../editor/aiLander.ts';
import type { EpisodeStep } from '../editor/episodeUndo.ts';
import { choiceOf, revisionOf, withKind, type AiChoice } from '../editor/scriptAiChoice.ts';
import { IDLE, reduceGeneration, type GenerationEvent } from '../idea/generation.ts';
import { useAiEpisode } from './useAiEpisode.ts';
import { useEpisodeUndo } from './useEpisodeUndo.ts';

export type { AiApplied } from '../editor/aiLander.ts';

const requestOf = (tools: EditorTools, choice: AiChoice): RevisionRequest => ({ folder: tools.document.folder, script: tools.script, revision: revisionOf(choice, tools.script) });

/** The estimate, then the run: the AI's script lands (`land`), or the failure or cancel is shown. */
function useCalls(tools: EditorTools, dispatch: Dispatch<GenerationEvent>, land: Land) {
  const { api } = tools;
  const estimate = useCallback(async (chosen: AiChoice) => {
    dispatch({ type: 'estimate' });
    const estimated = await api.scriptAi.estimate(requestOf(tools, chosen));
    dispatch(estimated.ok ? { type: 'estimated', estimate: estimated.value } : { type: 'failed', failure: estimated.failure });
  }, [api, tools, dispatch]);
  const run = useCallback(async (chosen: AiChoice) => {
    dispatch({ type: 'start' });
    const request = requestOf(tools, chosen);
    const revised = await api.scriptAi.run(request);
    if (revised.ok) return land(request, revised.value);
    dispatch(revised.failure.code === 'cancelled' ? { type: 'cancelled' } : { type: 'failed', failure: revised.failure });
  }, [api, tools, dispatch, land]);
  return { estimate, run };
}

/** The script as it is now, for what is said after landing (the edit itself lands on the history's current script). */
function useLatest(script: ScriptJson) {
  const latest = useRef(script);
  useEffect(() => void (latest.current = script), [script]);
  return latest;
}

/**
 * The notice of the last AI step, gone as soon as the script is no longer that step's (an edit, an undo). The same
 * object is that step's; another one is compared by its text only when the script or the notice changes, never per
 * render.
 */
function useApplied(script: ScriptJson) {
  const [applied, setApplied] = useState<AiApplied | null>(null);
  const appliedText = useMemo(() => (applied === null ? null : JSON.stringify(applied.script)), [applied]);
  const stale = useMemo(() => applied !== null && applied.script !== script && JSON.stringify(script) !== appliedText, [applied, script, appliedText]);
  useEffect(() => void (stale && setApplied(null)), [stale]);
  return { applied: stale ? null : applied, setApplied };
}

type Landing = Readonly<{ setApplied: (applied: AiApplied) => void; close: () => void; episode: (step: EpisodeStep) => void }>;

// The AI's script lands on the current script as one step to undo, a line says what it changed, and the episode of a
// part or the blocks is saved after the script (landerOf, tested under Node).
function useLand(tools: EditorTools, { setApplied, close, episode }: Landing): Land {
  const latest = useLatest(tools.script);
  const { edit } = tools;
  return useMemo(() => landerOf({ edit, current: () => latest.current, applied: setApplied, close, episode }), [edit, latest, setApplied, close, episode]);
}

// The episode of the project: whether it has one, and the save (and undo) of the one a part or the blocks bring.
function useEpisode(tools: EditorTools, checked: (report: EditorReport) => void) {
  const { api, document, script } = tools;
  return { ...useAiEpisode(api, document.folder), ...useEpisodeUndo(api, document.folder, { script, checked }) };
}

// "Abrir a pasta do rascunho": null when it opened, else the reason (shown under the button, never silent).
const draftOpener = (api: GizzyApi) => async (folder: string) => {
  const opened = await api.drafts.open(folder);
  return opened.ok ? null : opened.failure.message;
};

/**
 * "Gerar com IA" in the Script tab: the choice (null while the dialog is closed), the estimate and confirmation, the
 * calls with their progress; the AI's script lands on the current script as one step to undo, and a line says what it
 * changed. `episode`: the project has one (the next part and the blocks are offered); `openKind` opens on a kind;
 * `checked`: puts the check made after an episode is saved in the editor.
 */
export function useScriptAi(tools: EditorTools, checked: (report: EditorReport) => void) {
  const { api } = tools;
  const [choice, setChoice] = useState<AiChoice | null>(null);
  const [generation, dispatch] = useReducer(reduceGeneration, IDLE);
  const { applied, setApplied } = useApplied(tools.script);
  const { episode, readFailure, failure: episodeFailure, land, forget } = useEpisode(tools, checked);
  useEffect(() => api.script.onProgress((progress) => dispatch({ type: 'progress', progress })), [api]);
  const openKind = useCallback((kind?: RevisionKind) => {
    const chosen = choiceOf(tools.script, tools.selected);
    return [setChoice(kind ? withKind(chosen, kind) : chosen), setApplied(null), forget(), dispatch({ type: 'close' })];
  }, [tools.script, tools.selected, setApplied, forget]);
  const close = useCallback(() => [setChoice(null), dispatch({ type: 'close' })], []);
  const calls = useCalls(tools, dispatch, useLand(tools, { setApplied, close, episode: land }));
  const asked = (work: (chosen: AiChoice) => Promise<void>) => () => void (choice && work(choice));
  const desktop = { cancel: () => void api.scriptAi.cancel(), openDraft: draftOpener(api) };
  const shown = { choice, generation, applied, episode, readFailure, episodeFailure };
  return { ...shown, open: () => void openKind(), openKind, close, change: setChoice, estimate: asked(calls.estimate), run: asked(calls.run), back: () => dispatch({ type: 'close' }), dismiss: () => setApplied(null), ...desktop };
}

export type ScriptAi = ReturnType<typeof useScriptAi>;
