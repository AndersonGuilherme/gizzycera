import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stableHash } from '../../../src/domain/episode/stableHash.ts';
import { linesFingerprint, voicesFingerprint } from '../../../src/domain/episode/partFingerprint.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import type { Pacing } from '../../../src/domain/shot/Pacing.ts';

const line = (id: string, data: Partial<LineData> = {}) =>
  Line.of(CharacterId.of('nina'), { id, chapter: Chapter.of(1), text: `Fala ${id}.`, ...data });
const projectOf = (lines: readonly Line[], pacing?: Pacing) =>
  Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.of('16:9'), voice: { provider: 'qwen' }, ...(pacing ? { pacing } : {}) },
    { cast: Cast.of([]), script: Script.of(['A'], Lines.of(lines)), warnings: [] },
  );
const hashOf = (data: Partial<LineData>, pacing?: Pacing) => {
  const mine = line('1', data);
  return linesFingerprint(projectOf([mine], pacing), [mine]);
};

test('stableHash is FNV-1a 64', () => {
  assert.equal(stableHash(''), 'cbf29ce484222325');
  assert.equal(stableHash('a'), 'af63dc4c8601ec8c');
  assert.equal(stableHash('olá'), stableHash('olá'));
});

test('the lines fingerprint follows what shows on screen', () => {
  const base = hashOf({});
  assert.equal(hashOf({}), base);
  assert.notEqual(hashOf({ text: 'Outra.' }), base);
  assert.notEqual(hashOf({ shot: 'closeup' as never }), base);
  assert.notEqual(hashOf({ beats: [{ pose: 'wave' }] }), base);
  assert.notEqual(hashOf({ touch: { by: 'nina', target: 'pino' } as never }), base);
  assert.notEqual(hashOf({}, 'lively'), hashOf({}, 'calm'));
});

test('a line outside the list does not change it, nor does key order', () => {
  const mine = line('1');
  const before = linesFingerprint(projectOf([mine, line('2')]), [mine]);
  assert.equal(linesFingerprint(projectOf([mine, line('2', { text: 'mudou' })]), [mine]), before);
  const ordered = { type: 'scenario', background: { vector: 'a' }, characters: [] } as never;
  const shuffled = { characters: [], background: { vector: 'a' }, type: 'scenario' } as never;
  assert.equal(hashOf({ scene: ordered }), hashOf({ scene: shuffled }));
});

test('the voices fingerprint tells a missing voice from a present one', () => {
  assert.notEqual(voicesFingerprint(['a', undefined]), voicesFingerprint(['a', 'b']));
});
