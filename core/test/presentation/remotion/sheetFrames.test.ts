import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { FACE_CARD, MOUTH_CARD, sheetFrameOf, type CardShape } from '../../../src/presentation/remotion/sheetFrames.ts';
import { BIRD } from '../../../src/presentation/rigs/bird/designs/bird.ts';
import { BUTTERFLY } from '../../../src/presentation/rigs/insect/designs/butterfly.ts';
import { headPoints } from '../../../src/presentation/rigs/insect/insectReach.ts';
import { BUNNY } from '../../../src/presentation/rigs/quadruped/designs/bunny.ts';
import { CAT } from '../../../src/presentation/rigs/quadruped/designs/cat.ts';
import { DOG } from '../../../src/presentation/rigs/quadruped/designs/dog.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { FISH } from '../../../src/presentation/rigs/swimmer/designs/fish.ts';

const pointsOf = (paths: readonly string[]) => paths.flatMap((path) => Silhouette.parse(path).points(2));
const REST = { wingOpen: 1, wingLift: 0, bodyY: 0, tilt: 0, antennae: 0 };

// Each animal's head as the sheet draws it (at rest): the head with its ears, crest or antennae.
const HEADS: readonly (readonly [string, Record<string, string>, readonly Point[]])[] = [
  ['quadruped', { animal: 'cat' }, pointsOf([CAT.headPath, ...CAT.ears])],
  ['quadruped', { animal: 'dog' }, pointsOf([DOG.headPath, ...DOG.ears])],
  ['quadruped', { animal: 'bunny' }, pointsOf([BUNNY.headPath, ...BUNNY.ears])],
  ['bird', { animal: 'bird' }, pointsOf([BIRD.headPath, ...BIRD.crest])],
  ['swimmer', { animal: 'fish' }, pointsOf([FISH.headPath])],
  ['insect', { animal: 'butterfly' }, headPoints(BUTTERFLY, REST)],
];

// Where a rig point lands on a card that draws the rig `card.base × zoom` px tall with `focus` at `card.focus`.
function onCard(point: Point, { focus, zoom }: Readonly<{ focus: Point; zoom: number }>, card: CardShape): Point {
  const scale = (card.base * zoom) / 630;
  return { x: card.width * card.focus.x + (point.x - focus.x) * scale, y: card.height * card.focus.y + (point.y - focus.y) * scale };
}

// The chalk line is 5 units wide around each part: half of it is outside the outline.
const ROOM = 4;

test('the face cards hold every animal\'s whole head, ears, crest and antennae, uncropped', () => {
  for (const [rig, parameters, head] of HEADS) {
    const frame = sheetFrameOf(rigRegistry.get(rig), parameters);
    const cropped = head.map((point) => onCard(point, { focus: frame.face, zoom: frame.zoom }, FACE_CARD))
      .filter(({ x, y }) => x < ROOM || x > FACE_CARD.width - ROOM || y < ROOM || y > FACE_CARD.height - ROOM);
    assert.equal(cropped.length, 0, `${parameters.animal}: ${cropped.length} head points off the face card`);
  }
});

test('the viseme cards hold the head\'s whole width (a floppy ear) and centre the mouth', () => {
  for (const [rig, parameters, head] of HEADS) {
    const frame = sheetFrameOf(rigRegistry.get(rig), parameters);
    const cropped = head.map((point) => onCard(point, { focus: frame.mouth, zoom: frame.mouthZoom }, MOUTH_CARD)).filter(({ x }) => x < ROOM || x > MOUTH_CARD.width - ROOM);
    assert.equal(cropped.length, 0, `${parameters.animal}: ${cropped.length} head points off the sides of the viseme card`);
  }
});

test('the face cards zoom in on a small head as far as the whole head allows', () => {
  const frame = sheetFrameOf(rigRegistry.get('insect'), { animal: 'butterfly' });
  assert.ok(frame.zoom > 3, `a butterfly's face is drawn large (zoom ${frame.zoom})`);
  assert.ok(sheetFrameOf(rigRegistry.get('quadruped'), { animal: 'cat' }).zoom > 1.3);
});

test('the people keep their framing', () => {
  const frame = sheetFrameOf(rigRegistry.get('gizzy'), {});
  assert.deepEqual([frame.face, frame.zoom, frame.mouthZoom], [{ x: 200, y: 165 }, 1, 1]);
});
