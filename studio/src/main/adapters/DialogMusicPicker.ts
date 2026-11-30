import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { dialog, type BrowserWindow, type OpenDialogOptions } from 'electron';
import { MUSIC_FILE_EXTENSIONS } from 'gizzycera-core/src/domain/music/MusicSettings.ts';
import type { ChosenMusic, MusicFilePicker } from '../ports/MusicPack.ts';
import { translate } from '../text.ts';

/** The system "open a file" dialog for an own music file (core's audio formats), over the current Studio window. */
export class DialogMusicPicker implements MusicFilePicker {
  readonly #window: () => BrowserWindow | undefined;

  constructor(window: () => BrowserWindow | undefined) {
    this.#window = window;
  }

  async pickMusic(): Promise<ChosenMusic | null> {
    const extensions = MUSIC_FILE_EXTENSIONS.map((extension) => extension.slice(1));
    const options: OpenDialogOptions = { title: translate('music.pickTitle'), properties: ['openFile'], filters: [{ name: translate('music.audioFiles'), extensions }] };
    const window = this.#window();
    const choice = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
    const path = choice.canceled ? undefined : choice.filePaths[0];
    if (path === undefined) return null;
    return { name: basename(path), bytes: new Uint8Array(await readFile(path)) };
  }
}
