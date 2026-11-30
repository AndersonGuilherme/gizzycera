import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layered, type Layering, type Standing } from '../../../src/presentation/scenes/scenario/stage/standingOrder.ts';

// Task 5 layering: a touching character's body is drawn right behind its target whatever their feet (its back hair never
// lies on the target's face), and its reaching arm right over the target, not over anyone standing in front of it.
const entry = (key: string, id: string, feet: number): Standing => ({ key, id, feet, node: null });
const body = (id: string, feet: number) => entry(`character/${id}`, id, feet);
const touching = (actor: string, target: string, feet: number): Layering => ({ actor, target, arm: entry(`arm/${actor}`, actor, feet) });
const keys = (standing: readonly Standing[]) => standing.map(({ key }) => key);

test('an actor whose feet are lower than its target\'s is still drawn right behind it, its arm right over it', () => {
  const standing = [body('nina', 820), body('fofo', 800)];
  assert.deepEqual(keys(layered(standing, [touching('nina', 'fofo', 820)])), ['character/nina', 'character/fofo', 'arm/nina']);
});

test('the arm goes over its target only: whoever stands in front of the target (a character, an animal) stays over it', () => {
  const standing = [body('teo', 760), body('nina', 820), body('fofo', 800), body('zeca', 840), entry('extra/cat', 'cat', 830)];
  const order = keys(layered(standing, [touching('nina', 'fofo', 820)]));
  assert.deepEqual(order, ['character/teo', 'character/nina', 'character/fofo', 'arm/nina', 'extra/cat', 'character/zeca']);
});

test('an animal target gets the actor behind it and the arm over it', () => {
  const standing = [body('nina', 820), entry('extra/dog', 'dog', 780), body('teo', 790)];
  assert.deepEqual(keys(layered(standing, [touching('nina', 'dog', 820)])), ['character/nina', 'extra/dog', 'arm/nina', 'character/teo']);
});

test('a chain (Nina touches Teo, Teo touches Fofo) stacks behind the last target', () => {
  const standing = [body('fofo', 800), body('teo', 810), body('nina', 820)];
  const order = keys(layered(standing, [touching('nina', 'teo', 820), touching('teo', 'fofo', 810)]));
  assert.deepEqual(order, ['character/nina', 'character/teo', 'arm/nina', 'character/fofo', 'arm/teo']);
});

test('two who reach each other (a high-five) keep their feet order, both arms over both bodies; a target not drawn leaves the arm over its own body', () => {
  const mutual = layered([body('nina', 820), body('fofo', 800)], [touching('nina', 'fofo', 820), touching('fofo', 'nina', 800)]);
  assert.deepEqual(keys(mutual), ['character/fofo', 'character/nina', 'arm/nina', 'arm/fofo']);
  const between = layered([body('nina', 820), body('fofo', 800), body('teo', 900)], [touching('nina', 'fofo', 820), touching('fofo', 'nina', 800)]);
  assert.deepEqual(keys(between), ['character/fofo', 'character/nina', 'arm/nina', 'arm/fofo', 'character/teo']);
  const missing = layered([body('nina', 820), body('teo', 900)], [touching('nina', 'ghost', 820)]);
  assert.deepEqual(keys(missing), ['character/nina', 'arm/nina', 'character/teo']);
});

test('without touches the order is by feet, and at equal feet the order given', () => {
  const standing = [body('nina', 800), body('fofo', 800), entry('extra/cat', 'cat', 800), body('teo', 700)];
  assert.deepEqual(keys(layered(standing, [])), ['character/teo', 'character/nina', 'character/fofo', 'extra/cat']);
});

test('a hug draws the back one right behind the front one whatever their feet, with no arm apart', () => {
  const standing = [body('fofo', 810), body('nina', 800), body('teo', 900)];
  assert.deepEqual(keys(layered(standing, [{ actor: 'fofo', target: 'nina' }])), ['character/fofo', 'character/nina', 'character/teo']);
});
