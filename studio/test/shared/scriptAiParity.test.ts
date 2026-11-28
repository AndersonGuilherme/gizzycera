import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REVISION_KINDS as CORE_KINDS, REVISION_LIMITS as CORE_LIMITS } from 'gizzycera-core/src/domain/idea/ScriptRevision.ts';
import { REVISION_KINDS, REVISION_LIMITS } from '../../src/shared/scriptAi.ts';

test("the window's revision kinds and limits are core's", () => {
  assert.deepEqual([...REVISION_KINDS], [...CORE_KINDS]);
  assert.deepEqual(REVISION_LIMITS, CORE_LIMITS);
});
