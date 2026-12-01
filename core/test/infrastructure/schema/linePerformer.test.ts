import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lineSchema, scriptSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { lineToDomain, scriptToDomain } from '../../../src/infrastructure/schema/toDomain.ts';
import { recordingWarnings } from '../../../src/infrastructure/disk/voiceChecks.ts';

const sneeze = { id: '02', chapter: 1, speaker: 'fofo', text: 'ATCHIIIM!', performedBy: { sfx: 'sneeze-big' } };

test('a line may be performed by a sound effect', () => {
  assert.deepEqual(lineToDomain(lineSchema.parse(sneeze)).performedBy(), { sfx: 'sneeze-big' });
  assert.equal(lineToDomain(lineSchema.parse({ ...sneeze, performedBy: undefined })).performedBy(), undefined);
});

test('an unknown effect or another key is refused', () => {
  assert.equal(lineSchema.safeParse({ ...sneeze, performedBy: { sfx: 'achoo' } }).success, false);
  assert.equal(lineSchema.safeParse({ ...sneeze, performedBy: { sfx: 'sneeze-big', volume: 2 } }).success, false);
  assert.equal(lineSchema.safeParse({ ...sneeze, performedBy: 'sneeze-big' }).success, false);
});

test('with own recordings, a line a sound effect performs asks for no recording', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-performed-'));
  try {
    const script = scriptToDomain(scriptSchema.parse({ chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'fofo', text: 'Ah! Ah!' }, sneeze] }));
    const warnings = await recordingWarnings(folder, script);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0]!, /fala 01/);
  } finally {
    await rm(folder, { recursive: true });
  }
});

const silent = { id: '09', chapter: 1, speaker: 'fofo', text: '', performedBy: { silence: 3 } };

test('a line may be a silence of 0.5 to 6 seconds, with an empty text', () => {
  assert.deepEqual(lineToDomain(lineSchema.parse(silent)).performedBy(), { silence: 3 });
  assert.equal(lineToDomain(lineSchema.parse({ ...silent, text: '[A pipa] cai' })).silence(), 3);
  for (const seconds of [0.5, 6]) assert.equal(lineSchema.safeParse({ ...silent, performedBy: { silence: seconds } }).success, true);
  for (const seconds of [0.4, 6.5, 0]) assert.equal(lineSchema.safeParse({ ...silent, performedBy: { silence: seconds } }).success, false);
});

test('a silence and an effect together, or neither, are refused; an empty text only goes with a silence', () => {
  assert.equal(lineSchema.safeParse({ ...silent, performedBy: { silence: 3, sfx: 'sneeze-big' } }).success, false);
  assert.equal(lineSchema.safeParse({ ...silent, performedBy: {} }).success, false);
  assert.equal(lineSchema.safeParse({ ...sneeze, text: '' }).success, false);
  const spoken = lineSchema.safeParse({ ...silent, performedBy: undefined });
  assert.equal(spoken.success, false);
  assert.deepEqual(spoken.error!.issues.map((issue) => issue.path), [['text']]);
});
