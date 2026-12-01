import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libraryReference } from '../../src/application/use-cases/script/libraryReference.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { SCENE_LIBRARY } from '../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';

test('the library reference lists every prop and animal with its motions and the positions and paths', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  assert.match(text, /^# Scene elements library \(use only these ids\)$/m);
  assert.match(text, /^## Props: id \(name; group; motions: …; can be held \| cannot be held\)$/m);
  assert.match(text, /- ball \(bola; toys; motions: none; can be held\)/);
  assert.match(text, /- door \(porta; home; motions: open; cannot be held\)/);
  assert.match(text, /- kite \(pipa; toys; motions: flutter; can be held\)/);
  assert.match(text, /^## Animals \(scene "extras"; an animal that talks must be a cast member with an animal rig\)$/m);
  assert.match(text, /- cat \(gato; quadruped; motions: idle, walk\)/);
  assert.match(text, /## Positions: far-left, left, center, right, far-right, sky-left, sky-center, sky-right, or \{"x","y"\} fractions/);
  assert.match(text, /## Paths: enter-left, enter-right, exit-left, exit-right, arc, fly-across, fall, bounce, points$/m);
});

test('the names follow the project language, the rest stays English', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.ENGLISH);
  assert.match(text, /- umbrella \(umbrella; home; motions: none; can be held\)/);
  assert.match(text, /- cat \(cat; quadruped; motions: idle, walk\)/);
  assert.doesNotMatch(text, /gato|bola/);
});

test('one short line per item: the listing stays compact for the prompt', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  const items = text.split('\n').filter((line) => line.startsWith('- '));
  assert.equal(items.length, 5);
  assert.ok(items.every((line) => line.length < 70), items.join('\n'));
});

test('the real library stays a short listing (it goes into every script prompt)', () => {
  const text = libraryReference(SCENE_LIBRARY, Language.PORTUGUESE);
  assert.match(text, /- kite \(pipa; toys; motions: flutter, sway; can be held\)/);
  assert.match(text, /- butterfly \(borboleta; insect; motions: flutter, idle\)/);
  assert.ok(text.length < 4_000, `${text.length}`);
});

test('the reference names the crowd presets and moods, as a scene field that is never cast', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  assert.match(text, /^## Crowds \(scene "crowd": \{"preset", "density" 0–1, "mood"\}; background extras: never cast, no voices, no names\): classroom, audience, bus, street, festival; moods: calm, sad, cheering \(a beat gives only what changes: \{"mood": "cheering"\}\)$/m);
});
