import { useCallback, useEffect, useReducer, useState, type Dispatch } from 'react';
import type { RevisionRequest } from '../../shared/scriptAi.ts';
import type { ScriptJson } from '../../shared/script.ts';
import type { EditorTools } from '../components/editor/EditorContext.ts';
import { appliedSummary, choiceOf, revisionOf, type AiChoice } from '../editor/scriptAiChoice.ts';
import { IDLE, reduceGeneration, type GenerationEvent } from '../idea/generation.ts';

export type AiApplied = ReturnType<typeof appliedSummary>;
type Land = (chosen: AiChoice, before: ScriptJson, after: ScriptJson) => void;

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
    const revised = await api.scriptAi.run(requestOf(tools, chosen));
    if (revised.ok) return land(chosen, tools.script, revised.value.script);
    dispatch(revised.failure.code === 'cancelled' ? { type: 'cancelled' } : { type: 'failed', failure: revised.failure });
  }, [api, tools, dispatch, land]);
  return { estimate, run };
}

/**
 * "Gerar com IA" in the Script tab: the choice (null while the dialog is closed), the estimate and confirmation, the
 * calls with their progress; the AI's script lands as one step to undo, and a line says what it changed.
 */
export function useScriptAi(tools: EditorTools) {
  const { api, edit } = tools;
  const [choice, setChoice] = useState<AiChoice | null>(null);
  const [generation, dispatch] = useReducer(reduceGeneration, IDLE);
  const [applied, setApplied] = useState<AiApplied | null>(null);
  useEffect(() => api.script.onProgress((progress) => dispatch({ type: 'progress', progress })), [api]);
  const open = useCallback(() => [setChoice(choiceOf(tools.script, tools.selected)), setApplied(null), dispatch({ type: 'close' })], [tools.script, tools.selected]);
  const close = useCallback(() => [setChoice(null), dispatch({ type: 'close' })], []);
  const land = useCallback<Land>((chosen, before, after) => [edit(() => after), setApplied(appliedSummary(chosen.kind, before, after)), close()], [edit, close]);
  const calls = useCalls(tools, dispatch, land);
  const asked = (work: (chosen: AiChoice) => Promise<void>) => () => void (choice && work(choice));
  const desktop = { cancel: () => void api.scriptAi.cancel(), openDraft: (folder: string) => void api.drafts.open(folder) };
  return { choice, generation, applied, open, close, change: setChoice, estimate: asked(calls.estimate), run: asked(calls.run), back: () => dispatch({ type: 'close' }), dismiss: () => setApplied(null), ...desktop };
}

export type ScriptAi = ReturnType<typeof useScriptAi>;
