import type { Aspect, Failure, RenderCut, RenderedFiles, RenderJobStatus } from '../../shared/contract.ts';

/** A render's name: its folder, its aspect and, for an episode, its cut (a part or the full episode). */
export type Named = Readonly<{ folder: string; aspect: Aspect; cut?: RenderCut }>;

/** The render of the window: none, running (`fraction` null while it prepares), or how it ended. */
export type RenderJob =
  | Readonly<{ status: 'none' }>
  | (Named & Readonly<{ status: 'running'; fraction: number | null }>)
  | (Named & Readonly<{ status: 'done'; files: RenderedFiles }>)
  | (Named & Readonly<{ status: 'cancelled' }>)
  | (Named & Readonly<{ status: 'failed'; failure: Failure }>);

/** `ended`: which folder's render ended last and how many have ended, so a screen reloads once per end. */
export type RenderJobState = Readonly<{ job: RenderJob; ended: Readonly<{ folder: string; count: number }> }>;

/** What a project's render card shows: its own render (the one of another folder is not its own). */
export type RenderView =
  | Readonly<{ status: 'idle'; failure?: Failure }>
  | Readonly<{ status: 'running'; aspect: Aspect; fraction: number | null }>
  | Readonly<{ status: 'done'; aspect: Aspect; files: RenderedFiles }>
  | Readonly<{ status: 'cancelled'; aspect: Aspect }>;

export type RenderEvent =
  | (Named & Readonly<{ type: 'started' }>)
  | (Named & Readonly<{ type: 'progress'; fraction: number }>)
  | Readonly<{ type: 'attached'; status: RenderJobStatus | null }>
  | (Named & Readonly<{ type: 'rendered'; files: RenderedFiles }>)
  | (Named & Readonly<{ type: 'cancelled' }>)
  | (Named & Readonly<{ type: 'failed'; failure: Failure }>)
  | Readonly<{ type: 'vanished' }>;

export const NO_RENDER: RenderJobState = { job: { status: 'none' }, ended: { folder: '', count: 0 } };

type EventOf<Type extends RenderEvent['type']> = Extract<RenderEvent, { type: Type }>;
type Reducers = { readonly [Type in RenderEvent['type']]: (state: RenderJobState, event: EventOf<Type>) => RenderJobState };

// Only the name of an event (not its type, files or fraction); no `cut` key when the render has none.
const nameOf = ({ folder, aspect, cut }: Named): Named => (cut ? { folder, aspect, cut } : { folder, aspect });
const running = (state: RenderJobState, named: Named, fraction: number | null): RenderJobState => ({ ...state, job: { status: 'running', ...nameOf(named), fraction } });
const ended = (state: RenderJobState, job: Exclude<RenderJob, { status: 'none' | 'running' }>): RenderJobState => ({ job, ended: { folder: job.folder, count: state.ended.count + 1 } });
// A late step of the render that ended last (it may arrive after its end, or after it vanished) changes nothing.
const isLate = ({ job, ended }: RenderJobState, { folder }: Named) => job.status !== 'running' && ended.count > 0 && ended.folder === folder;
// Progress of the running render, or of one this window did not start (after a reload).
const progressed = (state: RenderJobState, event: EventOf<'progress'>) => (isLate(state, event) ? state : running(state, event, event.fraction));

function vanished(state: RenderJobState): RenderJobState {
  if (state.job.status !== 'running') return state;
  return { job: { status: 'none' }, ended: { folder: state.job.folder, count: state.ended.count + 1 } };
}

// One entry per event: a new event is one more entry, never one more `case`.
const REDUCERS: Reducers = {
  started: (state, event) => running(state, event, null),
  progress: progressed,
  attached: (state, { status }) => (status ? running(state, status, status.fraction) : state),
  rendered: (state, event) => ended(state, { status: 'done', ...nameOf(event), files: event.files }),
  cancelled: (state, event) => ended(state, { status: 'cancelled', ...nameOf(event) }),
  failed: (state, event) => ended(state, { status: 'failed', ...nameOf(event), failure: event.failure }),
  vanished,
};

export function reduceRender(state: RenderJobState, event: RenderEvent): RenderJobState {
  const reducer = REDUCERS[event.type] as (state: RenderJobState, event: RenderEvent) => RenderJobState;
  return reducer(state, event);
}

const VIEWS: { readonly [Status in RenderJob['status']]: (job: Extract<RenderJob, { status: Status }>) => RenderView } = {
  none: () => ({ status: 'idle' }),
  running: ({ aspect, fraction }) => ({ status: 'running', aspect, fraction }),
  done: ({ aspect, files }) => ({ status: 'done', aspect, files }),
  cancelled: ({ aspect }) => ({ status: 'cancelled', aspect }),
  failed: ({ failure }) => ({ status: 'idle', failure }),
};

/** One key per render of a folder: the video as it is, a part, or the full episode. */
const cutKey = (cut: RenderCut | undefined) => (cut === undefined ? 'video' : JSON.stringify(cut));
const isOf = (job: Named, folder: string, cut: RenderCut | undefined) => job.folder === folder && cutKey(job.cut) === cutKey(cut);

/** The render as the card of `folder` (and `cut`: a part or the full episode) shows it: idle unless the render is that one. */
export function renderOf({ job }: RenderJobState, folder: string, cut?: RenderCut): RenderView {
  if (job.status === 'none' || !isOf(job, folder, cut)) return { status: 'idle' };
  return (VIEWS[job.status] as (job: RenderJob) => RenderView)(job);
}

/** The running render that is not the card's own (another project, or another cut of this one), which blocks it; or null. */
export function otherRender({ job }: RenderJobState, folder: string, cut?: RenderCut): Named | null {
  if (job.status !== 'running' || isOf(job, folder, cut)) return null;
  return nameOf(job);
}
