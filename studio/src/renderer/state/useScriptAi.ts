import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type Dispatch } from 'react';
import type { RevisedScript, RevisionKind, RevisionRequest } from '../../shared/scriptAi.ts';
import type { ScriptJson } from '../../shared/script.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { EditorTools } from '../components/editor/EditorContext.ts';
import { landedScript, landsWhole } from '../editor/aiLanding.ts';
import type { LandedEpisode } from '../editor/episodeLanding.ts';
import { appliedSummary, choiceOf, revisionOf, withKind, type AiChoice } from '../editor/scriptAiChoice.ts';
import { IDLE, reduceGeneration, type GenerationEvent } from '../idea/generation.ts';
import { useAiEpisode } from './useAiEpisode.ts';

/** What the notice says, the script the AI's step made (the notice goes once the person changes it) and whether the
 * script changed while the AI worked. */
export type AiApplied = ReturnType<typeof appliedSummary> & Readonly<{ script: ScriptJson; changed: boolean; whole: boolean }>;
type Land = (request: RevisionRequest, revised: RevisedScript) => void;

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

type Landing = Readonly<{ setApplied: (applied: AiApplied) => void; close: () => void; save: (landed: LandedEpisode) => Promise<void> }>;

// The AI's script lands on the current script as one step to undo, a line says what it changed, and the episode of a
// part or the blocks is saved after the script.
function useLand(tools: EditorTools, { setApplied, close, save }: Landing): Land {
  const latest = useLatest(tools.script);
  const { edit } = tools;
  return useCallback<Land>(({ script: sent, revision }, { script: revised, episode }) => {
    edit((current) => landedScript(revision, { sent, current, revised }).script);
    const landed = landedScript(revision, { sent, current: latest.current, revised });
    setApplied({ ...appliedSummary(revision.kind, latest.current, landed.script), script: landed.script, changed: landed.changed, whole: landsWhole(revision.kind) });
    close();
    void save(episode === undefined ? { script: landed.script } : { script: landed.script, episode });
  }, [edit, close, latest, setApplied, save]);
}

// "Abrir a pasta do rascunho": null when it opened, else the reason (shown under the button, never silent).
const draftOpener = (api: GizzyApi) => async (folder: string) => {
  const opened = await api.drafts.open(folder);
  return opened.ok ? null : opened.failure.message;
};

/**
 * "Gerar com IA" in the Script tab: the choice (null while the dialog is closed), the estimate and confirmation, the
 * calls with their progress; the AI's script lands on the current script as one step to undo, and a line says what it
 * changed. `episode`: the project has one (the next part and the blocks are offered); `openKind` opens on a kind.
 */
export function useScriptAi(tools: EditorTools) {
  const { api } = tools;
  const [choice, setChoice] = useState<AiChoice | null>(null);
  const [generation, dispatch] = useReducer(reduceGeneration, IDLE);
  const { applied, setApplied } = useApplied(tools.script);
  const { episode, failure: episodeFailure, save, forget } = useAiEpisode(api, tools.document.folder);
  useEffect(() => api.script.onProgress((progress) => dispatch({ type: 'progress', progress })), [api]);
  const openKind = useCallback((kind?: RevisionKind) => {
    const chosen = choiceOf(tools.script, tools.selected);
    return [setChoice(kind ? withKind(chosen, kind) : chosen), setApplied(null), forget(), dispatch({ type: 'close' })];
  }, [tools.script, tools.selected, setApplied, forget]);
  const close = useCallback(() => [setChoice(null), dispatch({ type: 'close' })], []);
  const calls = useCalls(tools, dispatch, useLand(tools, { setApplied, close, save }));
  const asked = (work: (chosen: AiChoice) => Promise<void>) => () => void (choice && work(choice));
  const desktop = { cancel: () => void api.scriptAi.cancel(), openDraft: draftOpener(api) };
  const shown = { choice, generation, applied, episode, episodeFailure };
  return { ...shown, open: () => void openKind(), openKind, close, change: setChoice, estimate: asked(calls.estimate), run: asked(calls.run), back: () => dispatch({ type: 'close' }), dismiss: () => setApplied(null), ...desktop };
}

export type ScriptAi = ReturnType<typeof useScriptAi>;
