// The history of the editor keeps only the script: the episode.json of every part or blocks the AI wrote follows it
// here. Each step remembers the script and episode before it and after it; whenever the editor's script is one of
// those (undo, redo, several steps back or forth), that side's episode is written. The script itself is written first
// only while it is still the editor's script: a save left waiting in the queue writes just its episode, so it never
// puts an old script over newer typing (the autosave owns script.json).
import type { ScriptJson } from '../../shared/script.ts';
import { savedEpisode, type EpisodeSaved, type EpisodeSaves, type LandedEpisode } from './episodeLanding.ts';

/** An AI step that wrote an episode: the script and episode before it (when known) and after it. */
export type EpisodeStep = Readonly<{ before?: LandedEpisode; after: LandedEpisode }>;

// As many steps as the editor's history can go back (HISTORY_LIMIT).
const MOST_STEPS = 100;
const textOf = (value: unknown) => JSON.stringify(value);

// The same script: the very version (undo and redo give it back) or one with the same content.
function same(script: ScriptJson, other: ScriptJson | undefined): boolean {
  if (other === undefined || script === other) return script === other;
  return script.lines.length === other.lines.length && textOf(script) === textOf(other);
}

// The sides of the steps, the newest step first (its "after" before its "before").
const sidesOf = (steps: readonly EpisodeStep[]): LandedEpisode[] => [...steps].reverse().flatMap(({ after, before }) => (before ? [after, before] : [after]));

export class EpisodeUndo {
  readonly #api: EpisodeSaves;
  readonly #folder: string;
  readonly #answer: (saved: EpisodeSaved) => void;
  #steps: readonly EpisodeStep[] = [];
  #written: string | undefined;
  #present: ScriptJson | undefined;
  #saving: Promise<void> = Promise.resolve();

  /** `answer`: what each save said (its failure, and the check made after it). */
  constructor(api: EpisodeSaves, folder: string, answer: (saved: EpisodeSaved) => void) {
    this.#api = api;
    this.#folder = folder;
    this.#answer = answer;
  }

  /** A part or the blocks landed: their script and episode are saved, and the step is kept for undo and redo. */
  land(step: EpisodeStep): Promise<void> {
    this.#steps = [...this.#steps, step].slice(-MOST_STEPS);
    this.#present = step.after.script;
    return this.#write(step.after);
  }

  /** The editor's script now: when it is a side of a step, that side's episode is written (once per change). */
  follow(script: ScriptJson): Promise<void> {
    this.#present = script;
    const side = sidesOf(this.#steps).find((each) => same(script, each.script));
    if (side === undefined || textOf(side.episode) === this.#written) return this.#saving;
    return this.#write(side);
  }

  #write(side: LandedEpisode): Promise<void> {
    this.#written = textOf(side.episode);
    this.#saving = this.#saving.then(async () => this.#answer(await savedEpisode(this.#api, this.#folder, this.#current(side))));
    return this.#saving;
  }

  // The side as it is saved when its turn comes: with its script while the editor still shows it, else its episode only.
  #current(side: LandedEpisode): LandedEpisode {
    return this.#present !== undefined && same(this.#present, side.script) ? side : { episode: side.episode };
  }
}
