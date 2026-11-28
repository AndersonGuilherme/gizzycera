import { GenerationFailure } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';

/** What a text AI run that did not end well answers: cancelled, or failed with the problems and the draft kept. */
export function failureOfGeneration(error: unknown, signal: AbortSignal): unknown {
  if (signal.aborted) return new StudioError('cancelled', translate('errors.generationCancelled'));
  if (!(error instanceof GenerationFailure)) return error;
  return new StudioError('failed', translate('errors.scriptNotValid'), { details: error.problems, path: error.draft });
}

// A cancel answers at once: the call in flight is aborted on its own, and core saves nothing after the abort.
export function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  const aborted = new Promise<never>((_done, fail) => signal.addEventListener('abort', () => fail(signal.reason), { once: true }));
  return Promise.race([work, aborted]);
}

/**
 * One text AI run at a time, until core has settled (a cancelled one too): the wizard's and the editor's. `onDraft` is
 * told where a failed run kept its draft (so that exact folder may be opened).
 */
export class OneRun {
  #running: AbortController | undefined;
  readonly #onDraft: (path: string) => void;

  constructor(onDraft: (path: string) => void = () => undefined) {
    this.#onDraft = onDraft;
  }

  /** Runs `work` with its own signal; `busy` while another run has not settled; a cancel answers at once. */
  async run<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.#running) throw new StudioError('busy', translate('errors.generationBusy'));
    const controller = new AbortController();
    this.#running = controller;
    const running = work(controller.signal);
    void running.catch(() => undefined).then(() => (this.#running === controller ? (this.#running = undefined) : undefined));
    try {
      return await untilAborted(running, controller.signal);
    } catch (error) {
      throw this.#failure(error, controller.signal);
    }
  }

  #failure(error: unknown, signal: AbortSignal): unknown {
    if (error instanceof GenerationFailure) this.#onDraft(error.draft);
    return failureOfGeneration(error, signal);
  }

  cancel(): boolean {
    this.#running?.abort();
    return this.#running !== undefined;
  }
}
