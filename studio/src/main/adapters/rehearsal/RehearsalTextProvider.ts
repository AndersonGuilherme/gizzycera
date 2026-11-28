import type { TextAnswer, TextCallOptions, TextProvider, TextRequest } from 'gizzycera-core/src/application/ports/TextProvider.ts';
import type { CoreCost } from '../coreModules.ts';
import type { IdeaFields } from '../../../shared/projects.ts';
import type { RevisionRequest } from '../../../shared/scriptAi.ts';
import { rehearsalAnswer } from './rehearsalAnswer.ts';
import { rehearsalRevision } from './rehearsalRevision.ts';

/** A theme with this mark never gets a valid answer: the rehearsal of a generation that fails. */
export const REHEARSAL_FAILURE = 'ensaio-falha';
const PAUSE = 900;
// A pause the signal cuts short, like a real call that is aborted.
function later(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    signal?.throwIfAborted();
    const timer = setTimeout(done, milliseconds);
    signal?.addEventListener('abort', () => [clearTimeout(timer), fail(signal.reason)], { once: true });
  });
}

// What the pretend AI answers: a new project for an idea, or a revision of the script in the editor.
export type Asked = Readonly<{ idea: IdeaFields }> | Readonly<{ revision: RevisionRequest }>;

function answerOf(asked: Asked, request: TextRequest, broken: (failing: boolean) => boolean): unknown {
  if ('idea' in asked) return rehearsalAnswer(asked.idea, broken(asked.idea.theme.includes(REHEARSAL_FAILURE)));
  const { script, revision } = asked.revision;
  const failing = (revision.instruction ?? '').includes(REHEARSAL_FAILURE);
  return rehearsalRevision(script, revision, { english: request.system.includes('English (en)'), broken: broken(failing) });
}

/**
 * The pretend text AI of rehearsal mode: no network, no key. Its first answer has an invalid pose (core repairs it on
 * the second call), so the progress shows "call 2 of 4"; each call takes a moment, so it can be watched and cancelled.
 */
export class RehearsalTextProvider implements TextProvider {
  readonly #asked: Asked;
  readonly #cost: CoreCost['CostEstimate'];
  #calls = 0;

  /** `asked`: the idea of a new project, or the revision of a script (an instruction with the mark never gets valid). */
  constructor(asked: Asked, cost: CoreCost['CostEstimate']) {
    this.#asked = asked;
    this.#cost = cost;
  }

  async generate(request: TextRequest, options: TextCallOptions = {}): Promise<TextAnswer> {
    await later(PAUSE, options.signal);
    this.#calls += 1;
    const answer = answerOf(this.#asked, request, (failing) => this.#calls === 1 || failing);
    return { text: JSON.stringify(answer), usage: { inputTokens: 9000, outputTokens: 1200 } };
  }

  /** Three dollars per million characters in, fifteen per million tokens out: a believable figure. */
  estimate(request: TextRequest) {
    const input = (request.system.length + request.prompt.length) * 3;
    return this.#cost.ofDollars((input + (request.maxTokens ?? 0) * 15) / 1_000_000);
  }
}
