import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAnchors } from '../../../src/application/use-cases/check/checkAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const rigs = new FakeRigCatalog();
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'right' }] };
const project = stageProject([{ scene: SCENE }]);
const [nina, miau] = Placement.for(SCENE.characters, project.aspect());
const pointOf = (spot: typeof nina, point: { x: number; y: number }) => Stance.of(rigs.stance('test')!).pointFor(spot!, point);
const close = (actual: { x: number; y: number } | undefined, expected: { x: number; y: number }, tolerance: number) =>
  assert.ok(actual && Math.hypot(actual.x - expected.x, actual.y - expected.y) < tolerance, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('the check finds the rig body\'s anchors, and a reaching arm moves the facing hand onto its target', () => {
  const anchors = checkAnchors(project, SCENE, rigs);
  close(anchors('nina', 'nose', { pose: 'neutral' }), pointOf(nina, { x: 50, y: 15 }), 1e-6);
  close(anchors('miau', 'back', { pose: 'neutral' }), pointOf(miau, { x: 45, y: 65 }), 1e-6);
  close(anchors('nina', 'hand', { pose: 'neutral' }), pointOf(nina, { x: 80, y: 50 }), 1e-6);
  const toward = { x: 0.25 * nina!.height * nina!.side, y: -0.55 * nina!.height };
  const arms = [{ arm: 'right' as const, blend: 1, hand: 'open' as const, toward }];
  close(anchors('nina', 'hand', { pose: 'neutral', arms }), { x: nina!.x + toward.x, y: nina!.y + toward.y }, 1);
  close(anchors('nina', 'hand-right', { pose: 'neutral', arms }), { x: nina!.x + toward.x, y: nina!.y + toward.y }, 1);
  assert.equal(anchors('miau', 'hand', { pose: 'neutral', arms }), undefined);
});
