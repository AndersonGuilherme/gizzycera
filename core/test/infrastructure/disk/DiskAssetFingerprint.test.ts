import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DiskAssetFingerprint } from '../../../src/infrastructure/disk/DiskAssetFingerprint.ts';
import { props, segment } from '../../domain/video/videoFixtures.ts';
import { FAKE_TRACKS, FakeMusicLibrary } from '../../doubles/FakeMusicLibrary.ts';

const root = await mkdtemp(join(tmpdir(), 'gizzy-fingerprint-'));
after(() => rm(root, { recursive: true, force: true }));
const [folder, pack, publicFolder] = ['project', 'pack', 'public'].map((name) => join(root, name)) as [string, string, string];

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

// The files the props below refer to: a voice, a background image, an own music file, a pack track and a sound effect.
const FILES: Readonly<Record<string, string>> = {
  voice: join(folder, 'voice', '1.wav'),
  image: join(folder, 'images', 'sky.png'),
  own: join(folder, 'music', 'own.ogg'),
  track: join(pack, 'bunny-hop.ogg'),
  sound: join(publicFolder, 'sounds', 'pop.wav'),
};
await Promise.all(Object.entries(FILES).map(([name, path]) => put(path, `${name} v1`)));
await put(join(folder, 'voice', '9.wav'), 'not referenced');

const cue = (file: string) => ({ file, from: 0, duration: 60, keyframes: [[0, 0.2]] as [number, number][] });
const PROPS = props([segment({ audio: 'voice/1.wav', beats: [{ frame: 0, changes: { background: { image: 'images/sky.png' } } }] })], {
  soundEffects: [{ frame: 5, sound: 'pop' }],
  music: [cue('music/own.ogg'), cue('music-pack/bunny-hop.ogg')],
});
const fingerprint = new DiskAssetFingerprint({ music: new FakeMusicLibrary(FAKE_TRACKS, pack), publicFolder });

test('the same files give the same fingerprint', async () => {
  assert.equal(await fingerprint.of(folder, PROPS), await fingerprint.of(folder, PROPS));
});

test('editing any referenced file in place (same path) changes the fingerprint', async () => {
  for (const [name, path] of Object.entries(FILES)) {
    const before = await fingerprint.of(folder, PROPS);
    await writeFile(path, `${name} v2`);
    assert.notEqual(await fingerprint.of(folder, PROPS), before, `${name} edited in place`);
  }
});

test('a file the props do not refer to does not count', async () => {
  const before = await fingerprint.of(folder, PROPS);
  await writeFile(join(folder, 'voice', '9.wav'), 'changed');
  assert.equal(await fingerprint.of(folder, PROPS), before);
});

test('a missing voice still fingerprints (the render reports it), and differs from a present one', async () => {
  const before = await fingerprint.of(folder, PROPS);
  await rm(FILES.voice!);
  assert.notEqual(await fingerprint.of(folder, PROPS), before);
});
