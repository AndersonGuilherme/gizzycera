import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import { SeriesTitleLayout } from '../../../src/domain/series/SeriesTitleLayout.ts';
import type { SeriesTitleScene } from '../../../src/domain/series/SeriesTitleScene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const scene: SeriesTitleScene = {
  type: 'series-title', name: 'Fofo e a Turma', question: 'Um espirro pode salvar a festa?',
  background: { vector: 'field' }, cast: ['fofo', 'nina', 'pino'],
};
const longest: SeriesTitleScene = { ...scene, name: 'Fofo e a Turma da Pipa Maluca', question: 'Será que um espirro muito grande consegue salvar a festa de todos os amigos do bairro?'.slice(0, 90) };

for (const text of ['16:9', '9:16'] as const) {
  const aspect = AspectRatio.of(text);

  test(`with a cast, the texts and the panel sit above every head, inside the safe area, apart, in ${text}`, () => {
    for (const each of [scene, longest]) {
      const drawing = SeriesTitleLayout.for(each, aspect);
      const heads = drawing.spots!.map((spot) => Stance.standard().headBoxFor(spot));
      const topOfHeads = Math.min(...heads.map((head) => head.y));
      const { panel } = drawing;
      assert.ok(panel !== undefined);
      assert.ok(panel.y + panel.height <= topOfHeads, `${panel.y + panel.height} > ${topOfHeads}`);
      const boxes = drawing.boxes();
      assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), []);
      assert.deepEqual(boxes.overlappingPairs(), []);
      assert.deepEqual(boxes.overflowingTexts(), []);
      assert.ok(panel.x >= SafeArea.for(aspect).x && panel.y >= SafeArea.for(aspect).y);
    }
  });

  test(`the cast stands in a row on the floor line, as many as the stage allows, in ${text}`, () => {
    const spots = SeriesTitleLayout.for(scene, aspect).spots!;
    assert.equal(spots.length, aspect.vertical() ? 2 : 3);
    assert.equal(new Set(spots.map((spot) => spot.y)).size, 1);
    assert.deepEqual(spots.map((spot) => spot.character), scene.cast!.slice(0, spots.length));
  });
}

test('without a background the card is the flat one: no panel and no spots', () => {
  const flat = SeriesTitleLayout.for({ ...scene, background: undefined }, AspectRatio.of('16:9'));
  assert.equal(flat.panel, undefined);
  assert.equal(flat.spots, undefined);
});
