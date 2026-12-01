// The history of the editor keeps only the script: the episode.json of the last part or blocks the AI wrote follows it
// here. Back at the script before that step (undo), the episode before it is written again; at the script after it
// (redo), the new one. Each save is the script first, then its episode, one after the other.
import type { ScriptJson } from '../../shared/script.ts';
import { savedEpisode, type EpisodeSaved, type EpisodeSaves, type LandedEpisode } from './episodeLanding.ts';

/** The last AI step that wrote an episode: the script and episode before it (when known) and after it. */
export type EpisodeStep = Readonly<{ before?: LandedEpisode; after: LandedEpisode }>;
type Side = 'before' | 'after';

const SIDES: readonly Side[] = ['before', 'after'];

// The same script: the very version (undo and redo give it back) or one with the same content.
function same(script: ScriptJson, other: ScriptJson | undefined): boolean {
  if (other === undefined || script === other) return script === other;
  return script.lines.length === other.lines.length && JSON.stringify(script) === JSON.stringify(other);
}

export class EpisodeUndo {
  readonly #api: EpisodeSaves;
  readonly #folder: string;
  readonly #answer: (saved: EpisodeSaved) => void;
  #step: EpisodeStep | null = null;
  #side: Side = 'after';
  #saving: Promise<void> = Promise.resolve();

  /** `answer`: what each save said (its failure, and the check made after it). */
  constructor(api: EpisodeSaves, folder: string, answer: (saved: EpisodeSaved) => void) {
    this.#api = api;
    this.#folder = folder;
    this.#answer = answer;
  }

  /** A part or the blocks landed: their script and episode are saved, and the step is kept for undo and redo. */
  land(step: EpisodeStep): Promise<void> {
    [this.#step, this.#side] = [step, 'after'];
    return this.#save(step.after);
  }

  /** The editor's script now: back at one side of the step, that side's episode is written (once per change). */
  follow(script: ScriptJson): Promise<void> {
    const side = SIDES.find((each) => same(script, this.#step?.[each]?.script));
    if (side === undefined || side === this.#side) return this.#saving;
    this.#side = side;
    return this.#save(this.#step![side]!);
  }

  #save(landed: LandedEpisode): Promise<void> {
    this.#saving = this.#saving.then(async () => this.#answer(await savedEpisode(this.#api, this.#folder, landed)));
    return this.#saving;
  }
}
