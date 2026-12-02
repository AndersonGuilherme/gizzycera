import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { OnceMarker } from '../ports/KeyVault.ts';

/** A one-time step's marker: an empty file in userData (its presence is the answer). */
export class FileMarker implements OnceMarker {
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
  }

  async done(): Promise<boolean> {
    return stat(this.#file).then(() => true, () => false);
  }

  async mark(): Promise<void> {
    await mkdir(dirname(this.#file), { recursive: true });
    await writeFile(this.#file, `${new Date().toISOString()}\n`);
  }
}
