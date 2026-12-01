import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { SceneLibraryFromCatalog } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { stageProject } from '../../doubles/stageProject.ts';

// The real rigs and library: the butterfly is drawn well above its ground point and far narrower than its rig's frame.
const rigs = new RigCatalogFromRegistry(rigRegistry);
const library = new SceneLibraryFromCatalog();
const CAST = [{ id: 'nina', rig: 'gizzy' }];
const FIELD = { type: 'scenario', background: { vector: 'field' } } as const;

// 16:9: Nina at the centre has her head across x 820..1100, y 195..495; a butterfly at scale 1.5 is drawn about 230 px
// wide, from 330 px above its ground point down to 105 px above it.
const withButterfly = (position: Point, scale = 1.5): ScenarioScene => ({
  ...FIELD, characters: [{ character: 'nina', position: 'center' }], extras: [{ animal: 'butterfly', id: 'fly', position, scale, motion: 'flutter' }],
});
const covers = (scene: ScenarioScene): string[] => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library })
  .run(stageProject([{ scene }], { cast: CAST })).warnings.map(({ message }) => message).filter((message) => /animal fly/.test(message));

test('a butterfly at scale 1.5 beside a face, clear of it as drawn, covers nothing (its rig frame would reach over the head)', () => {
  assert.deepEqual(covers(withButterfly({ x: 0.357, y: 0.57 })), []);
});

test('the same butterfly over the face still covers the head', () => {
  assert.deepEqual(covers(withButterfly({ x: 0.5, y: 0.57 })), ['animal fly cobre a cabeça de nina']);
});

test('a butterfly whose ground point is on the face but which flies above the head covers nothing', () => {
  assert.deepEqual(covers(withButterfly({ x: 0.5, y: 0.24 }, 1)), []);
});

const spot = { character: 'fly', x: 600, y: 700, height: 1000, side: 1 as const };

test("the butterfly's cover is its drawn bounds, well above its ground point and far narrower than its frame", () => {
  const stance = Stance.of(rigs.stance('insect', { animal: 'butterfly' })!);
  const [cover, frame] = [stance.coverFor(spot), stance.boxFor(spot)];
  assert.ok(cover.y + cover.height < spot.y - 0.09 * spot.height, `the drawing ends ${spot.y - cover.y - cover.height} px above its ground point`);
  assert.ok(cover.y > spot.y - 0.34 * spot.height, `the drawing starts ${spot.y - cover.y} px above its ground point`);
  assert.ok(cover.width < 0.25 * spot.height && cover.width < frame.width / 3, `${cover.width} px wide`);
  assert.ok(Math.abs(cover.x + cover.width / 2 - spot.x) < 0.02 * spot.height, 'centred over its ground point');
});

test("a walking cat's cover keeps what it covered: from its head top down to its soles, its head inside, within its frame", () => {
  const stance = Stance.of(rigs.stance('quadruped', { animal: 'cat' })!);
  const [cover, frame, head] = [stance.coverFor(spot), stance.boxFor(spot), stance.headBoxFor(spot)];
  assert.ok(Math.abs(cover.y - frame.y) < 1e-6, 'the same top');
  assert.ok(cover.y + cover.height >= spot.y, 'down to its soles');
  assert.ok(cover.x <= head.x && cover.x + cover.width >= head.x + head.width, 'its head inside');
  assert.ok(cover.x >= frame.x && cover.x + cover.width <= frame.x + frame.width, 'within its frame');
});

test('every library animal has drawn bounds that hold its head', () => {
  for (const [rig, animal] of [['quadruped', 'cat'], ['quadruped', 'dog'], ['quadruped', 'bunny'], ['bird', 'bird'], ['swimmer', 'fish'], ['insect', 'butterfly']]) {
    const data = rigs.stance(rig!, { animal: animal! })!;
    const [cover, head] = [data.cover!, data.head!];
    assert.ok(cover !== undefined, `${animal} has drawn bounds`);
    const holds = cover.x <= head.x && cover.y <= head.y && cover.x + cover.width >= head.x + head.width && cover.y + cover.height >= head.y + head.height;
    assert.ok(holds, `${animal}: ${JSON.stringify(cover)} holds ${JSON.stringify(head)}`);
  }
});
