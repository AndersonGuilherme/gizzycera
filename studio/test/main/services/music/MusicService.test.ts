import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOLUME_FACTOR_RANGE } from 'gizzycera-core/src/domain/music/MusicSettings.ts';
import { FolderQueue } from '../../../../src/main/services/FolderQueue.ts';
import { MusicService } from '../../../../src/main/services/music/MusicService.ts';
import type { ChosenMusic, MusicFilePicker, MusicPack, PackTrack } from '../../../../src/main/ports/MusicPack.ts';
import { MUSIC_VOLUME } from '../../../../src/shared/music.ts';
import { grantsFor } from '../../../doubles/fakes.ts';
import { MemoryMediaFiles } from '../../../doubles/mediaFakes.ts';
import { MemoryDisk } from '../../../doubles/scriptFakes.ts';

const track = (id: string, audiences: PackTrack['audiences'], defaultFor?: PackTrack['defaultFor']): PackTrack => ({
  id, names: { 'pt-BR': `${id} (pt)`, en: `${id} (en)` }, moods: ['happy'], seconds: 90, audiences, ...(defaultFor ? { defaultFor } : {}), path: `/core/library/music/${id}.ogg`,
});
const PACK: readonly PackTrack[] = [track('dark-corridor', ['general']), track('big-bunny-pal', ['general', 'kids'], ['kids']), track('lively-farmyard', ['general'], ['general'])];

class FakePack implements MusicPack {
  async tracks() {
    return PACK;
  }

  async folder() {
    return '/core/library/music';
  }

  async effects() {
    return [{ id: 'boing', path: '/core/public/sounds/boing.wav' }, { id: 'ding', path: '/core/public/sounds/ding.wav' }];
  }

  async effectsFolder() {
    return '/core/public/sounds';
  }
}

class FakePicker implements MusicFilePicker {
  chosen: ChosenMusic | null = { name: 'Tema Feliz.mp3', bytes: new Uint8Array([1, 2, 3]) };
  async pickMusic() {
    return this.chosen;
  }
}

function setup(project: Record<string, unknown> = { version: 2, title: 'O cupom', aspect: '16:9' }) {
  const [files, disk, picker, served] = [new MemoryMediaFiles(), new MemoryDisk(), new FakePicker(), [] as string[]];
  disk.put('/p', 'project.json', project);
  const service = new MusicService({ pack: new FakePack(), picker, files, grants: grantsFor('/p'), disk, saves: new FolderQueue(), serve: (folder) => void served.push(folder) });
  return { files, picker, served, service };
}

test("the catalog lists the tracks suiting the project's audience first, marks the others, and names the audience's default", async () => {
  const { service, served } = setup({ version: 2, title: 'O cupom', aspect: '16:9', audience: 'kids' });
  const catalog = await service.catalog('/p');
  assert.deepEqual(catalog.tracks.map(({ id, suits }) => [id, suits]), [['big-bunny-pal', true], ['dark-corridor', false], ['lively-farmyard', false]]);
  assert.deepEqual([catalog.audience, catalog.defaultTrack], ['kids', 'big-bunny-pal']);
  assert.equal(catalog.tracks[0]?.name, 'big-bunny-pal (pt)');
  assert.match(catalog.tracks[0]?.url ?? '', /^gizzy-media:\/\/file\/%2Fcore%2Flibrary%2Fmusic%2Fbig-bunny-pal\.ogg\?v=/);
  assert.deepEqual([...served].sort(), ['/core/library/music', '/core/public/sounds'], "the pack's and the sound effects' folders are served (as the previews'), never granted");
});

test('the catalog also lists the sound effects, each with the URL that plays it (the picker previews them)', async () => {
  const catalog = await setup().service.catalog('/p');
  assert.deepEqual(catalog.effects.map(({ id }) => id), ['boing', 'ding']);
  assert.match(catalog.effects[0]?.url ?? '', /^gizzy-media:\/\/file\/%2Fcore%2Fpublic%2Fsounds%2Fboing\.wav\?v=/);
});

test('without an audience every track suits, in the pack order, and no music plays by default', async () => {
  const catalog = await setup().service.catalog('/p');
  assert.deepEqual(catalog.tracks.map(({ id, suits }) => [id, suits]), [['dark-corridor', true], ['big-bunny-pal', true], ['lively-farmyard', true]]);
  assert.deepEqual([catalog.audience, catalog.defaultTrack], [undefined, undefined]);
  await assert.rejects(setup().service.catalog('/etc'), { code: 'invalid-request' });
});

test("an own file is copied into the project's music/ under a free name, never over another file", async () => {
  const { files, service } = setup();
  assert.equal(await service.importFile('/p'), 'music/tema-feliz.mp3');
  assert.equal(await service.importFile('/p'), 'music/tema-feliz-2.mp3');
  assert.deepEqual([...files.files.keys()], ['/p/music/tema-feliz.mp3', '/p/music/tema-feliz-2.mp3']);
  assert.deepEqual(files.files.get('/p/music/tema-feliz.mp3'), new Uint8Array([1, 2, 3]));
});

test('a closed dialog copies nothing; a file of another format is refused before anything is written', async () => {
  const { files, picker, service } = setup();
  picker.chosen = null;
  assert.equal(await service.importFile('/p'), null);
  picker.chosen = { name: 'notes.txt', bytes: new Uint8Array([1]) };
  await assert.rejects(service.importFile('/p'), { code: 'invalid-request', message: /notes\.txt não é um formato de áudio aceito/ });
  assert.equal(files.files.size, 0);
  await assert.rejects(service.importFile('/etc'), { code: 'invalid-request' });
});

test("the picker's volume range is core's", () => {
  assert.deepEqual([MUSIC_VOLUME.min, MUSIC_VOLUME.max], [VOLUME_FACTOR_RANGE.min, VOLUME_FACTOR_RANGE.max]);
});
