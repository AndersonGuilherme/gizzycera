import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import type { Rectangle } from '../../../src/domain/layout/Box.ts';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { AnimalMotion } from '../../../src/domain/script/StageElements.ts';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';
import { birdPoseAt } from '../../../src/presentation/rigs/bird/birdPoses.ts';
import { BIRD } from '../../../src/presentation/rigs/bird/designs/bird.ts';
import { BUTTERFLY } from '../../../src/presentation/rigs/insect/designs/butterfly.ts';
import { insectPoseAt } from '../../../src/presentation/rigs/insect/insectPoses.ts';
import { headPoints } from '../../../src/presentation/rigs/insect/insectReach.ts';
import { BUNNY } from '../../../src/presentation/rigs/quadruped/designs/bunny.ts';
import { CAT } from '../../../src/presentation/rigs/quadruped/designs/cat.ts';
import { DOG } from '../../../src/presentation/rigs/quadruped/designs/dog.ts';
import type { QuadrupedDesign } from '../../../src/presentation/rigs/quadruped/designs/QuadrupedDesign.ts';
import { quadrupedPoseAt } from '../../../src/presentation/rigs/quadruped/quadrupedPoses.ts';
import { FISH } from '../../../src/presentation/rigs/swimmer/designs/fish.ts';
import { swimmerPoseAt } from '../../../src/presentation/rigs/swimmer/swimmerPoses.ts';

const inside = ({ x, y }: Point, box: Rectangle) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
const pointsOf = (paths: readonly string[]) => paths.flatMap((path) => Silhouette.parse(path).points(2));

// An SVG rotate by `degrees` around `around`, then the body's lift.
function moved({ x, y }: Point, { degrees, around, lift }: Readonly<{ degrees: number; around: Point; lift: number }>): Point {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const [dx, dy] = [x - around.x, y - around.y];
  return { x: around.x + dx * cos - dy * sin, y: around.y + dx * sin + dy * cos + lift };
}

// Every pose, every motion the library gives the animal (and none: standing, perched, at rest), standard and gentle,
// over two seconds every 1/30 s: every head tilt and body lift it can show.
const SECONDS = Array.from({ length: 60 }, (_empty, index) => index / 30);
function momentsOf(animal: string) {
  const motions: (AnimalMotion | undefined)[] = [undefined, ...ANIMAL_LIBRARY.find(({ id }) => id === animal)!.motions];
  return POSES.flatMap((pose) => motions.flatMap((motion) => [false, true].flatMap((gentle) => SECONDS.map((seconds) => ({ pose, motion, time: { seconds, gentle } })))));
}

type Head = Readonly<{ box: Rectangle; drawn: () => Point[] }>;

const quadruped = (animal: string, design: QuadrupedDesign): Head => ({
  box: design.headBox,
  drawn: () => {
    const head = pointsOf([design.headPath, ...design.ears]);
    return momentsOf(animal).flatMap(({ pose, motion, time }) => {
      const { headTilt, bodyY } = quadrupedPoseAt(pose, motion, time);
      return head.map((point) => moved(point, { degrees: headTilt, around: design.joints.neck, lift: bodyY }));
    });
  },
});

// The head box is what no text may cover: the whole head, with its ears, crest or antennae, must stay inside it in
// every pose and moment (the head tilts, the body lifts and bobs).
const HEADS: Readonly<Record<string, Head>> = {
  cat: quadruped('cat', CAT),
  dog: quadruped('dog', DOG),
  bunny: quadruped('bunny', BUNNY),
  bird: {
    box: BIRD.headBox,
    drawn: () => {
      const head = pointsOf([BIRD.headPath, ...BIRD.crest]);
      return momentsOf('bird').flatMap(({ pose, motion, time }) => {
        const { headTilt, bodyY } = birdPoseAt(pose, motion, time);
        return head.map((point) => moved(point, { degrees: headTilt, around: BIRD.joints.neck, lift: bodyY }));
      });
    },
  },
  fish: {
    box: FISH.headBox,
    drawn: () => {
      const head = pointsOf([FISH.headPath]);
      return momentsOf('fish').flatMap(({ pose, time }) => {
        const { tilt, bodyY } = swimmerPoseAt(pose, time);
        return head.map((point) => moved(point, { degrees: tilt, around: FISH.joints.center, lift: bodyY }));
      });
    },
  },
  butterfly: {
    box: BUTTERFLY.headBox,
    drawn: () => momentsOf('butterfly').flatMap(({ pose, motion, time }) => headPoints(BUTTERFLY, insectPoseAt(pose, motion, time))),
  },
};

test('every library animal has its head box checked', () => {
  assert.deepEqual(Object.keys(HEADS).sort(), ANIMAL_LIBRARY.map(({ id }) => id).sort());
});

for (const [animal, { box, drawn }] of Object.entries(HEADS)) {
  test(`${animal}: the head box holds its head in every pose and moment, tilted and lifted`, () => {
    const points = drawn();
    const outside = points.filter((point) => !inside(point, box));
    const reach = points.reduce(({ left, top, right, bottom }, { x, y }) => (
      { left: Math.min(left, x), top: Math.min(top, y), right: Math.max(right, x), bottom: Math.max(bottom, y) }
    ), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
    assert.equal(outside.length, 0, `${animal}: the head reaches ${JSON.stringify(reach)}, outside ${JSON.stringify(box)}`);
  });
}
