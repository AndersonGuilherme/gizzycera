import { test } from 'node:test';
import { ArmGeometry } from '../../../src/domain/character/ArmGeometry.ts';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { ANIMAL_ANCHORS, sided, type RigBody } from '../../../src/domain/character/BodyAnchors.ts';
import { HandReach } from '../../../src/domain/character/HandReach.ts';
import type { Rectangle } from '../../../src/domain/layout/Box.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { birdDefinition } from '../../../src/presentation/rigs/bird/parameters.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { insectDefinition } from '../../../src/presentation/rigs/insect/parameters.ts';
import { liaStyleDefinition } from '../../../src/presentation/rigs/lia-style/parameters.ts';
import { quadrupedDefinition } from '../../../src/presentation/rigs/quadruped/parameters.ts';
import type { RigDefinition } from '../../../src/presentation/rigs/RigModel.ts';
import { swimmerDefinition } from '../../../src/presentation/rigs/swimmer/parameters.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';

const SIDES = ['left', 'right'] as const;
const PEOPLE = [gizzyDefinition, liaStyleDefinition];
const ANIMALS = [quadrupedDefinition, birdDefinition, swimmerDefinition, insectDefinition];

function near(actual: Point | undefined, expected: Point | undefined, label: string): void {
  assert.ok(actual && expected, `${label}: missing point`);
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 0.01, `${label}: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
}

function inside(point: Point | undefined, box: Rectangle | undefined, label: string): void {
  assert.ok(point && box, `${label}: missing point or box`);
  const within = point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
  assert.ok(within, `${label}: ${JSON.stringify(point)} outside ${JSON.stringify(box)}`);
}

const bodyOf = (rig: RigDefinition, parameters = {}): RigBody => {
  assert.ok(rig.bodyFor, `${rig.id} has a body`);
  return rig.bodyFor(parameters);
};

for (const rig of PEOPLE) {
  test(`${rig.id}: the right hand anchor is the rig's held-prop hand, in every pose`, () => {
    const body = bodyOf(rig);
    POSES.forEach((pose) => near(body.anchors(pose)['hand-right'], rig.hand?.(pose), `${rig.id} ${pose}`));
  });

  test(`${rig.id}: each arm chain, at the pose's angles, ends on that side's hand anchor`, () => {
    const body = bodyOf(rig);
    assert.ok(body.arms && body.armAngles, `${rig.id} has arms`);
    POSES.forEach((pose) => SIDES.forEach((side) => {
      near(HandReach.of(body.armAngles!(pose, side), body.arms![side]), body.anchors(pose)[sided('hand', side)], `${rig.id} ${pose} ${side}`);
    }));
  });

  test(`${rig.id}: the face anchors sit on the head, the shoulders left to right`, () => {
    const head = rig.stance.head;
    POSES.forEach((pose) => {
      const anchors = bodyOf(rig).anchors(pose);
      ['nose', 'cheek-left', 'cheek-right'].forEach((name) => inside(anchors[name as 'nose'], head, `${rig.id} ${pose} ${name}`));
      // A pose that dips the head (the gizzy sneeze) lowers its top by that much; the strong tilt of head-tilt (14°) turns
      // the top down around the neck by a few units more (the small tilts of the other poses stay within 2).
      const dip = rig.id === 'gizzy' ? (ArmGeometry.for(pose).headDip ?? 0) : 0;
      const slack = Math.abs(ArmGeometry.for(pose).headTilt) > 10 ? 9 : 2;
      assert.ok(Math.abs(anchors['head-top']!.y - head!.y - dip) <= slack, `${rig.id} ${pose} head-top ${anchors['head-top']!.y} vs ${head!.y} + ${dip}`);
      assert.ok(anchors['shoulder-left']!.x < anchors['shoulder-right']!.x, `${rig.id} ${pose} shoulders`);
    });
    assert.ok(bodyOf(rig).width > 0);
  });
}

for (const rig of ANIMALS) {
  test(`${rig.id}: every design has a nose, a head-top and a back, on its head, and no arms`, () => {
    const designs = rig.parameters.animal?.options ?? [];
    assert.ok(designs.length > 0);
    designs.forEach((animal) => {
      const body = bodyOf(rig, { animal });
      const head = rig.stanceFor?.({ animal }).head;
      POSES.forEach((pose) => {
        const anchors = body.anchors(pose);
        assert.deepEqual(Object.keys(anchors).sort(), [...ANIMAL_ANCHORS].sort(), `${animal} ${pose}`);
        inside(anchors.nose, head, `${animal} nose`);
        inside(anchors['head-top'], head, `${animal} head-top`);
      });
      assert.equal(body.arms, undefined);
      assert.ok(body.width > 0);
    });
  });
}

test('the left hands, pinned: Gizzy hangs its left palm mirrored in neutral; lia-style opens its left arm outward to explain', () => {
  near(bodyOf(gizzyDefinition).anchors('neutral')['hand-left'], { x: 127.7528, y: 499.1436 }, 'gizzy neutral');
  near(bodyOf(gizzyDefinition).anchors('explain')['hand-left'], { x: 196.9273, y: 427.0751 }, 'gizzy explain');
  near(bodyOf(liaStyleDefinition).anchors('neutral')['hand-left'], { x: 121.0248, y: 418.8259 }, 'lia-style neutral');
  near(bodyOf(liaStyleDefinition).anchors('explain')['hand-left'], { x: 44.5952, y: 345.7736 }, 'lia-style explain');
});

test('lia-style leans its face with the body to point; the hands stay on the arm chains', () => {
  const body = bodyOf(liaStyleDefinition);
  const [neutral, point] = [body.anchors('neutral'), body.anchors('point')];
  assert.ok(point.belly!.x > neutral.belly!.x + 1, `belly ${neutral.belly!.x} → ${point.belly!.x}`);
  assert.deepEqual(point['shoulder-right'], neutral['shoulder-right']);
});

test('a cat celebrating springs 12 up and tips its head back 6° at the neck: the nose follows, the back only rises', () => {
  const body = bodyOf(quadrupedDefinition, { animal: 'cat' });
  const [neutral, celebrate] = [body.anchors('neutral'), body.anchors('celebrate')];
  near(neutral.nose, { x: 284, y: 461.6 }, 'neutral nose');
  near(celebrate.nose, { x: 280.7237, y: 447.885 }, 'celebrating nose');
  near(celebrate.back, { x: neutral.back!.x, y: neutral.back!.y - 12 }, 'celebrating back');
});

test('the fake test rig: its arm chains end on its hand anchors, and the right one is its held-prop hand', () => {
  const [catalog, pose] = [new FakeRigCatalog(), 'neutral' as const];
  const body = catalog.body('test')!;
  near(body.anchors(pose)['hand-right'], catalog.hand('test'), 'right hand');
  SIDES.forEach((side) => near(HandReach.of(body.armAngles!(pose, side), body.arms![side]), body.anchors(pose)[sided('hand', side)], side));
});
