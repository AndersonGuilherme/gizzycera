import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUND_EFFECTS } from '../../src/domain/script/Line.ts';
import { auditAudioLibrary } from '../../src/infrastructure/music/auditAudioLibrary.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const FIXTURE = path('../fixtures/music/');

function copyOfFixture(change: (manifest: { tracks: Record<string, unknown>[] }) => void): string {
  const folder = mkdtempSync(join(tmpdir(), 'gizzy-audio-'));
  cpSync(FIXTURE, folder, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
  change(manifest);
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest));
  return folder;
}

function audit(folder: string): string[] {
  const problems = auditAudioLibrary(join(folder, 'manifest.json'), folder, 'tracks');
  rmSync(folder, { recursive: true });
  return problems;
}

test('the real music pack and the bundled sound effects are all CC0-1.0 or own, listed, present and unchanged', () => {
  assert.deepEqual(auditAudioLibrary(path('../../library/music/manifest.json'), path('../../library/music/'), 'tracks'), []);
  assert.deepEqual(auditAudioLibrary(path('../../library/sounds/manifest.json'), path('../../public/sounds/'), 'sounds'), []);
});

test('the fixture itself is clean', () => {
  assert.deepEqual(audit(copyOfFixture(() => {})), []);
});

test('an entry with another licence is named in the error', () => {
  const problems = audit(copyOfFixture((manifest) => { manifest.tracks[0]!.licence = 'CC-BY-4.0'; }));
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /quiet.*CC-BY-4\.0/);
});

test('an audio file without an entry is an error', () => {
  const problems = audit(copyOfFixture((manifest) => { manifest.tracks = []; }));
  assert.match(problems.join(), /silence\.ogg.*no manifest entry/);
});

test('an entry without its file is an error', () => {
  const problems = audit(copyOfFixture((manifest) => { manifest.tracks[0]!.file = 'gone.ogg'; }));
  assert.match(problems.join(), /quiet.*gone\.ogg.*missing/);
});

test('a sha256 mismatch is an error', () => {
  const problems = audit(copyOfFixture((manifest) => { manifest.tracks[0]!.sha256 = '0'.repeat(64); }));
  assert.match(problems.join(), /quiet.*sha256/);
});

test('every script sound effect is a bundled file of our own, listed in the sounds manifest', () => {
  const manifest = JSON.parse(readFileSync(path('../../library/sounds/manifest.json'), 'utf8')) as { sounds: { id: string; file: string; licence: string }[] };
  const listed = manifest.sounds.map(({ id, file, licence }) => `${id} ${file} ${licence}`).sort();
  assert.deepEqual(listed, [...SOUND_EFFECTS].sort().map((id) => `${id} ${id}.wav own`));
});
