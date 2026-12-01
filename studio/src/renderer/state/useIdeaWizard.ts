import { useCallback, useEffect, useReducer, useState } from 'react';
import type { Failure } from '../../shared/contract.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { Portraits, Presets } from '../../shared/projects.ts';
import { IDLE, reduceGeneration } from '../idea/generation.ts';
import { emptyDraft, ideaOf, type IdeaDraft } from '../idea/ideaDraft.ts';
import { patched, withSeries } from '../idea/seriesDraft.ts';
import type { SeriesEntry } from '../../shared/series.ts';

/** The ready characters and scenes, and the portraits (they take a moment the first time: the picker waits for them). */
function usePresets(api: GizzyApi) {
  const [presets, setPresets] = useState<Presets | null>(null);
  const [portraits, setPortraits] = useState<Portraits | null>(null);
  useEffect(() => {
    void api.ideas.presets().then((answer) => answer.ok && setPresets(answer.value));
    void api.ideas.portraits().then((answer) => answer.ok && setPortraits(answer.value));
  }, [api]);
  return { presets, portraits };
}

/** "Gerar com IA": the estimate, the confirmation, the calls (with progress) and their end. */
function useGeneration(api: GizzyApi, draft: IdeaDraft, onCreated: (folder: string) => void) {
  const [generation, dispatch] = useReducer(reduceGeneration, IDLE);
  useEffect(() => api.script.onProgress((progress) => dispatch({ type: 'progress', progress })), [api]);
  const estimate = useCallback(async () => {
    dispatch({ type: 'estimate' });
    const estimated = await api.script.estimate(ideaOf(draft));
    dispatch(estimated.ok ? { type: 'estimated', estimate: estimated.value } : { type: 'failed', failure: estimated.failure });
  }, [api, draft]);
  const generate = useCallback(async () => {
    dispatch({ type: 'start' });
    const generated = await api.script.generate(ideaOf(draft));
    if (generated.ok) return onCreated(generated.value.folder);
    dispatch(generated.failure.code === 'cancelled' ? { type: 'cancelled' } : { type: 'failed', failure: generated.failure });
  }, [api, draft, onCreated]);
  const openDraft = async (folder: string) => {
    const opened = await api.drafts.open(folder);
    return opened.ok ? null : opened.failure.message;
  };
  return { generation, estimate: () => void estimate(), generate: () => void generate(), cancel: () => void api.script.cancel(), close: () => dispatch({ type: 'close' }), openDraft };
}

const IDLE_STATES: readonly string[] = ['idle', 'failed', 'cancelled'];

/** The draft as the person types it, the ready characters and scenes, and the series picked. */
function useDraft(api: GizzyApi, language: IdeaDraft['language']) {
  const [draft, setDraft] = useState(() => emptyDraft(language));
  const change = useCallback((patch: Partial<IdeaDraft>) => setDraft((current) => patched(current, patch)), []);
  const shelf = usePresets(api);
  // A series fills who watches and the cast the person has not chosen (with the ready characters the wizard knows).
  const pickSeries = useCallback((entry: SeriesEntry | undefined) => {
    const known = shelf.presets?.cast.map(({ id }) => id) ?? [];
    setDraft((current) => withSeries(current, entry, known));
  }, [shelf.presets]);
  return { draft, change, pickSeries, ...shelf };
}

/** The new-project wizard: the draft, the presets, the series, "write it myself" and "generate with AI". */
export function useIdeaWizard(api: GizzyApi, language: IdeaDraft['language'], onCreated: (folder: string) => void) {
  const form = useDraft(api, language);
  const { draft } = form;
  const [failure, setFailure] = useState<Failure | null>(null);
  const [creating, setCreating] = useState(false);
  const writeMyself = useCallback(async () => {
    setCreating(true);
    const created = await api.projects.create(ideaOf(draft));
    setCreating(false);
    return created.ok ? onCreated(created.value) : setFailure(created.failure);
  }, [api, draft, onCreated]);
  const ai = useGeneration(api, draft, onCreated);
  // While a project is being made, neither way can start another one.
  const busy = creating || !IDLE_STATES.includes(ai.generation.status);
  return { ...form, failure, busy, writeMyself: () => void (busy || writeMyself()), ai };
}

export type IdeaWizard = ReturnType<typeof useIdeaWizard>;
