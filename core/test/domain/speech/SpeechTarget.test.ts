import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechTargetOf } from '../../../src/domain/speech/SpeechTarget.ts';
import { Language } from '../../../src/domain/values/Language.ts';

test('the speech target follows audience and language', () => {
  assert.equal(speechTargetOf('general', Language.of('pt-BR')), 2.2);
  assert.equal(speechTargetOf('general', Language.of('en')), 2.6);
  assert.equal(speechTargetOf('kids', Language.of('pt-BR')), 2.0);
  assert.equal(speechTargetOf('kids', Language.of('en')), 2.3);
});

test('a project without audience has no target (today\'s behaviour)', () => {
  assert.equal(speechTargetOf(undefined, Language.of('pt-BR')), undefined);
});
