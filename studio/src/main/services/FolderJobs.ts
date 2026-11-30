import { folderKeyOf } from '../realPaths.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';

/** The long jobs of a project folder: its render, its voice and scenario generation, and a part marked published. */
export type FolderJob = 'render' | 'voices' | 'scenarios' | 'publish';

// A render reads the voices and the scenario images: it never runs on a folder while they are being made, nor the other
// way. Publishing a part remembers its voices' fingerprints: never while they are being made either.
const CLASHES: Readonly<Record<FolderJob, readonly FolderJob[]>> = { render: ['voices', 'scenarios'], voices: ['render', 'publish'], scenarios: ['render'], publish: ['voices'] };

const BUSY = { render: 'video.busy.render', voices: 'video.busy.voices', scenarios: 'video.busy.scenarios', publish: 'episode.busy.publish' } as const;

/** Which long jobs run on which project folder, so a job that clashes with one running there is refused as `busy`. */
export class FolderJobs {
  readonly #running: Array<Readonly<{ folder: string; job: FolderJob }>> = [];

  async run<T>(folder: string, job: FolderJob, work: () => Promise<T>): Promise<T> {
    const release = this.claim(folder, job);
    try {
      return await work();
    } finally {
      release();
    }
  }

  /** Takes the folder for `job` (refused as `busy` when it clashes with one running there); answers its release. */
  claim(folder: string, job: FolderJob): () => void {
    const entry = { folder: folderKeyOf(folder), job }; // a folder reached through a link is the folder it leads to
    const clash = this.#running.find((other) => other.folder === entry.folder && CLASHES[job].includes(other.job));
    if (clash) throw new StudioError('busy', translate(BUSY[clash.job]));
    this.#running.push(entry);
    // Released once: a second call finds nothing to remove.
    return () => {
      const index = this.#running.indexOf(entry);
      if (index >= 0) this.#running.splice(index, 1);
    };
  }
}
