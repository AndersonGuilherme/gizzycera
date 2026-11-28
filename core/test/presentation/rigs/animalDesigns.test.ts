import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rectangle } from '../../../src/domain/layout/Box.ts';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import { BIRD } from '../../../src/presentation/rigs/bird/designs/bird.ts';
import { FISH } from '../../../src/presentation/rigs/swimmer/designs/fish.ts';
import { BUNNY } from '../../../src/presentation/rigs/quadruped/designs/bunny.ts';
import { CAT } from '../../../src/presentation/rigs/quadruped/designs/cat.ts';
import { DOG } from '../../../src/presentation/rigs/quadruped/designs/dog.ts';

const inside = ({ x, y }: { x: number; y: number }, box: Rectangle) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

// The head box is what no text may cover: the whole head, with its ears or its crest, must be inside it.
const HEADS: readonly (readonly [string, Rectangle, readonly string[]])[] = [
  ['cat', CAT.headBox, [CAT.headPath, ...CAT.ears]],
  ['dog', DOG.headBox, [DOG.headPath, ...DOG.ears]],
  ['bunny', BUNNY.headBox, [BUNNY.headPath, ...BUNNY.ears]],
  ['bird', BIRD.headBox, [BIRD.headPath, ...BIRD.crest]],
  ['fish', FISH.headBox, [FISH.headPath]],
];

test('every animal design\'s head box encloses its head drawing and its ears or crest', () => {
  const drawings = HEADS.flatMap(([animal, box, paths]) => paths.map((path) => ({ animal, box, path })));
  for (const { animal, box, path } of drawings) {
    const outside = Silhouette.parse(path).points(2).filter((point) => !inside(point, box));
    assert.deepEqual(outside, [], `${animal}: ${path.slice(0, 24)}… leaves its head box`);
  }
});
