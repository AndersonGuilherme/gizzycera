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
  // Measured 9 377 with the play bakery props of O Bolo Torto (13 of them the biscuit cake's states); 7 026 with the press,
  // pile, field, school and 2026 props of A cópia de 1250 (the insert drawings stay out); 5 142 before them, with the
  // crowd looks, the phone's extras and the tag gauge (4 645 with the first Bologna props).
  assert.ok(text.length < 9_700, `${text.length}`);
  assert.doesNotMatch(text, /- mud-map /, 'the insert drawings are not stage props');
});

test('the reference names the crowd presets, moods and looks, as a scene field that is never cast', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  assert.match(text, /^## Crowds \(scene "crowd": \{"preset", "density" 0–1, "mood", "look"\}; background extras: never cast, no voices, no names\): classroom, audience, bus, street, festival; moods: calm, sad, cheering; looks: modern, medieval, friars \(a beat gives only what changes: \{"mood": "cheering"\}\)$/m);
});

test('the reference says what the phone screen adds and what a tag gauge is, one short line each', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  assert.match(text, /^## Phone status \(screen of kind "phone"\): "status": \{"battery" 0–100, "signal": false, "dark": true\} \(dark: the screen is off and shows nothing else\)$/m);
  assert.match(text, /^## Phone photo or sheet \(one at a time, alone on the glass\): "photo": \{"drawing": a prop id, "caption"\} or "sheet": \{"columns": up to 4 heads, "highlight": a column index\}$/m);
  assert.match(text, /^## Tag gauge \(a series gauge of kind "tag"\): a fixed label with no value; a line's "gauges" shows it with true and hides it with null$/m);
});
