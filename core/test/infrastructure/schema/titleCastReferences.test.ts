import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { checkCharactersOnStage } from '../../../src/infrastructure/schema/castReferences.ts';
import { ProblemCollector } from '../../../src/infrastructure/schema/errorMessages.ts';
import type { ScriptJson } from '../../../src/infrastructure/schema/scriptSchema.ts';

const ana = Character.of(CharacterId.of('ana'), { name: 'ana', rig: 'gizzy', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
const script = (cast: string[]): ScriptJson => ({ chapters: ['A'], lines: [{ id: '1', speaker: 'ana', chapter: 1, text: 'Oi.', scene: { type: 'series-title', question: 'E?', cast } }] }) as unknown as ScriptJson;

test('a cast id on a title card that is not in the project cast is a problem at its path', () => {
  const collector = new ProblemCollector();
  checkCharactersOnStage(script(['ana', 'zed']), Cast.of([ana]), collector);
  assert.throws(() => collector.failIfAny(), /zed/);
});

test('a title card with cast ids from the project cast is fine', () => {
  const collector = new ProblemCollector();
  checkCharactersOnStage(script(['ana']), Cast.of([ana]), collector);
  assert.doesNotThrow(() => collector.failIfAny());
});
