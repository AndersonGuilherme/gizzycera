import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { CharacterState, type StateData } from '../../../src/domain/character/CharacterState.ts';
import { FEET } from '../../../src/presentation/rigs/gizzy/measures.ts';
import { kidBody } from '../../../src/presentation/rigs/kids/kidBody.ts';
import { kidFace } from '../../../src/presentation/rigs/kids/kidFace.ts';
import { ANDY_FACE } from '../../../src/presentation/rigs/kids/andy/andyHead.ts';
import { NINI_MEASURES } from '../../../src/presentation/rigs/kids/nini/niniDesign.ts';
import { STELLA_CLEAR, stellaFrontHairBoxes } from '../../../src/presentation/rigs/kids/stella/stellaHair.ts';
import type { Rectangle } from '../../../src/domain/layout/Box.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';

const KIDS = ['andy', 'stella', 'nini'] as const;
const BASE: StateData = { pose: 'neutral', expression: 'happy', look: 'camera', speaking: false, viseme: 'X', opening: 0, blink: 0, body: { y: 0, rotation: 0, scale: 1 } };
const state = (change: Partial<StateData> = {}) => CharacterState.of({ ...BASE, ...change });

test('the three kids are rigs of the registry, named, with no parameters to set', () => {
  assert.deepEqual(KIDS.map((id) => rigRegistry.get(id).name['pt-BR']), ['Andy', 'Stella', 'Nini']);
  for (const id of KIDS) assert.deepEqual(rigRegistry.get(id).parameters, {}, id);
});

test('every pose of every kid has both hands, the face points and a pointing hand out in front', () => {
  for (const id of KIDS) {
    const body = rigRegistry.get(id).bodyFor!({});
    const missing = POSES.filter((pose) => !(body.anchors(pose)['hand-left'] && body.anchors(pose)['hand-right'] && body.anchors(pose).nose));
    assert.deepEqual(missing, [], id);
    const [pointing, hanging] = [body.anchors('point')['hand-right']!, body.anchors('neutral')['hand-right']!];
    assert.ok(pointing.x > hanging.x + 40 && pointing.y < hanging.y, id);
  }
});

test('Nini is drawn 12% taller from the feet, and stands taller than Andy and Stella', () => {
  const [tall, plain] = [kidBody(NINI_MEASURES), kidBody({ ...NINI_MEASURES, height: 1 })];
  const rise = (body: typeof tall) => FEET.y - body.anchors('neutral')['shoulder-left']!.y;
  assert.ok(Math.abs(rise(tall) / rise(plain) - 1.12) < 1e-9);
  const top = (id: string) => rigRegistry.get(id).stance.top!;
  assert.ok(top('nini') < top('andy') && top('nini') < top('stella'));
});

test('the face follows the expression, the gaze, the blink and the voice', () => {
  const face = (change: Partial<StateData>) => kidFace(ANDY_FACE, state(change), 'andy');
  assert.notEqual(face({ expression: 'happy' }), face({ expression: 'sad' }));
  assert.notEqual(face({ look: 'camera' }), face({ look: 'other' }), 'the pupils move with the gaze');
  assert.ok(face({}).includes('#211917') && !face({ blink: 1 }).includes('#211917'), 'a blink hides the pupils');
  assert.notEqual(face({ speaking: true, viseme: 'A', opening: 0.8 }), face({ speaking: true, viseme: 'M', opening: 0.1 }), 'the mouth follows the visemes');
});

const overlaps = (one: Rectangle, other: Rectangle): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

test("Stella's hair in front of her face never comes over the face below the brows nor over the neck", () => {
  const over = stellaFrontHairBoxes().filter((box) => STELLA_CLEAR.some((clear) => overlaps(box, clear)));
  assert.deepEqual(over, []);
});

test('the AI that writes new characters is never offered a fixed kid as a body', async () => {
  const { rigReference } = await import('../../../src/application/use-cases/script/rigReference.ts');
  const { RigCatalogFromRegistry } = await import('../../../src/presentation/rigs/RigCatalogFromRegistry.ts');
  const reference = rigReference(new RigCatalogFromRegistry(rigRegistry));
  assert.ok(reference.includes('## rig "gizzy"'));
  for (const id of KIDS) assert.ok(!reference.includes(`## rig "${id}"`), id);
});
