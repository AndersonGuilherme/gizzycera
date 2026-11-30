import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneSchema } from '../../../src/infrastructure/schema/sceneSchema.ts';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { ProblemCollector } from '../../../src/infrastructure/schema/errorMessages.ts';
import type { ProjectError } from '../../../src/application/ports/ProjectError.ts';

const line = (extra: object) => lineSchema.safeParse({ id: '01', chapter: 1, speaker: 'nina', text: 'Oi.', ...extra });
const scenario = (extra: object) => sceneSchema.safeParse({ type: 'scenario', background: { vector: 'field' }, characters: [], ...extra });
const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) => (result.error?.issues ?? []).map(({ message }) => message).join(' | ');

test('a scenario accepts props, extras, lights and wind', () => {
  const result = scenario({
    props: [{ prop: 'kite', id: 'nina-kite', at: { of: 'nina' } }, { prop: 'ball', position: 'far-right', layer: 'front', scale: 0.8, colors: { main: '#e8553f' } }],
    extras: [{ animal: 'cat', position: 'left', motion: 'idle' }], lights: 'dim', wind: { strength: 0.5, from: 'right' },
  });
  assert.equal(result.success, true, messages(result));
});

test('a prop carries its own light: "lit" is true or false, in the scene and in a change', () => {
  assert.equal(scenario({ props: [{ prop: 'lamp', position: 'left', lit: false }] }).success, true);
  assert.equal(line({ props: [{ id: 'lamp', lit: true }] }).success, true);
  assert.equal(scenario({ props: [{ prop: 'lamp', position: 'left', lit: 'on' }] }).success, false);
});

test('a prop in a scene takes a position or an attachment: one of the two', () => {
  assert.match(messages(scenario({ props: [{ prop: 'ball' }] })), /use "position" ou "at" \(um dos dois\)/);
  assert.match(messages(scenario({ props: [{ prop: 'ball', position: 'left', at: { of: 'nina' } }] })), /use "position" ou "at" \(um dos dois\)/);
});

test('a line and a beat accept stage changes', () => {
  const changes = { moves: [{ who: 'ball', path: 'arc', to: 'sky-center', duration: 2 }], hold: { character: 'nina', prop: 'ball' }, lights: 'off', open: { prop: 'door' } };
  assert.equal(line(changes).success, true);
  assert.equal(line({ text: 'Oi [já].', beats: [{ ...changes, props: [{ id: 'ball', remove: true }] }] }).success, true);
});

test('a "points" path needs two points or more, and the other paths take none', () => {
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'points', points: [{ x: 0.2, y: 0.5 }] }] })), /o trajeto "points" precisa de "points" \(2 ou mais\)/);
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'arc', to: 'left', points: [{ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.5 }] }] })), /"points" só vale com path "points"/);
});

test('an "arc" or a "bounce" path needs "to"', () => {
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'arc' }] })), /o trajeto "arc" precisa de "to"/);
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'bounce' }] })), /o trajeto "bounce" precisa de "to"/);
  assert.equal(line({ moves: [{ who: 'ball', path: 'bounce', to: 'left' }] }).success, true);
});

test('wind strength goes from 0 to 1, a scale is above 0 and at most 3, a duration is above 0', () => {
  assert.equal(scenario({ wind: { strength: 1.2 } }).success, false);
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', scale: 0 }] }).success, false);
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', scale: 3.5 }] }).success, false);
  assert.equal(line({ moves: [{ who: 'ball', path: 'fall', duration: 0 }] }).success, false);
});

test('unknown keys in a prop, an extra or a move are refused', () => {
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', speed: 3 }] }).success, false);
  assert.equal(line({ moves: [{ who: 'ball', path: 'fall', fast: true }] }).success, false);
});

test('a prop or extra colour is #rrggbb: a short #rgb, a name or a slot reference is refused', () => {
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', colors: { main: '#E8553F' } }] }).success, true);
  for (const color of ['#e85', 'red', 'var(--c-main)']) {
    assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', colors: { main: color } }] }).success, false, color);
    assert.equal(scenario({ extras: [{ animal: 'cat', position: 'left', colors: { fur: color } }] }).success, false, color);
  }
  assert.match(messages(scenario({ props: [{ prop: 'ball', position: 'left', colors: { main: '#e85' } }] })), /#rrggbb/);
});

// Task 4 (character interactions): touch and the pair interactions on a line or a beat.
function readable(result: ReturnType<typeof line>): string {
  const collector = new ProblemCollector();
  collector.addFromZod('script.json', result.error?.issues ?? []);
  try {
    collector.fail();
  } catch (error) {
    return (error as ProjectError).problems.map(({ path, message }) => `${path}: ${message}`).join(' | ');
  }
  return '';
}
const lineWith = (extra: object) => lineSchema.safeParse({ id: '01', chapter: 1, speaker: 'nina', text: 'Oi.', ...extra }, { reportInput: true });

test('a touch names who, whom, the kind and optionally the anchor, the prop and the reaction', () => {
  const touch = { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose', with: 'flower', reaction: { expression: 'happy', body: 'giggle' } };
  assert.equal(line({ touch }).success, true, messages(line({ touch })));
  assert.equal(line({ text: 'Oi [já].', beats: [{ touch: { by: 'nina', target: 'fofo', kind: 'pat' } }] }).success, true);
});

test('a touch kind and anchor outside their lists read as enum errors that list them', () => {
  const touch = { by: 'nina', target: 'fofo', kind: 'tickle' };
  assert.match(readable(lineWith({ touch: { ...touch, kind: 'punch' } })), /touch\.kind: "punch" inválido \(use tickle, poke, touch, pat\)/);
  assert.match(readable(lineWith({ touch: { ...touch, at: 'elbow' } })), /touch\.at: "elbow" inválido \(use nose, head-top, cheek-left, cheek-right, shoulder-left, shoulder-right, hand-left, hand-right, belly, back\)/);
});

test('a high-five, holding hands, a release and a hug take exactly two ids', () => {
  const pair = { between: ['nina', 'pino'] };
  assert.equal(line({ highFive: pair, holdHands: pair, hug: pair, release: ['nina', 'pino'] }).success, true);
  assert.equal(line({ highFive: { between: ['nina'] } }).success, false);
  assert.equal(line({ release: ['nina', 'pino', 'fofo'] }).success, false);
});

test('a line with none of the interaction fields loads exactly as before', () => {
  const data = { id: '01', chapter: 1, speaker: 'nina', text: 'Oi [já].', hold: { character: 'nina', prop: 'ball' }, beats: [{ lights: 'off' }] };
  assert.deepEqual(lineSchema.parse(data), data);
});

test('only a high-five takes a pop', () => {
  const pair = { between: ['nina', 'pino'], pop: true };
  assert.equal(line({ highFive: pair }).success, true);
  assert.equal(line({ highFive: { ...pair, pop: 'yes' } }).success, false);
  assert.equal(line({ hug: pair }).success, false);
});

test('a scenario written with "together" is rejected: the scene line sets it', () => {
  assert.equal(scenario({ together: [['nina', 'fofo']] }).success, false);
});
