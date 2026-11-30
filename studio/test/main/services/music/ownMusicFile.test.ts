import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownMusicFile } from '../../../../src/main/services/music/ownMusicFile.ts';

const takenOf = (...files: string[]) => async (file: string) => files.includes(file);

test('the copy goes into music/ with a plain name of the chosen file and its format', async () => {
  assert.equal(await ownMusicFile('Canção do Mar (final).MP3', takenOf()), 'music/cancao-do-mar-final.mp3');
  assert.equal(await ownMusicFile('???.ogg', takenOf()), 'music/music.ogg');
});

test('a name already taken gets -2, -3…: no copy is ever written over another file', async () => {
  assert.equal(await ownMusicFile('tema.mp3', takenOf('music/tema.mp3')), 'music/tema-2.mp3');
  assert.equal(await ownMusicFile('tema.mp3', takenOf('music/tema.mp3', 'music/tema-2.mp3')), 'music/tema-3.mp3');
});
