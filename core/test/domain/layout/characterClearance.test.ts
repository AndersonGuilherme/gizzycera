import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { LessonPresenters } from '../../../src/domain/lesson/LessonPresenters.ts';
import { LessonStage } from '../../../src/domain/lesson/LessonStage.ts';
import { BigTextLayout } from '../../../src/domain/scenario/BigTextLayout.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { BigText } from '../../../src/domain/script/SceneElements.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const VERTICAL = AspectRatio.of('9:16');
const HORIZONTAL = AspectRatio.of('16:9');
const STANDARD = Stance.standard();
const STYLES = ['words', 'blocks'] as const;
const captionOf = (style: (typeof STYLES)[number], aspect: AspectRatio, format: 'story' | 'lesson') => Box.of('legenda', CAPTION_LAYOUTS[style].rectangle(aspect, format));
const named = (positions: readonly CharacterInScene['position'][]): CharacterInScene[] => positions.map((position, index) => ({ character: `p${index}`, position }));
const ARRANGEMENTS: Readonly<Record<string, readonly CharacterInScene['position'][][]>> = {
  '9:16': [['center'], ['left'], ['right'], ['left', 'right']],
  '16:9': [['center'], ['left'], ['right'], ['left', 'right'], ['left', 'center'], ['center', 'right'], ['left', 'center', 'right']],
};

const everyArrangement = [VERTICAL, HORIZONTAL].flatMap((aspect) => ARRANGEMENTS[aspect.text()]!.map((positions) => ({ aspect, positions })));

test('in a story the characters stand above the caption: it covers neither their heads nor their legs', () => {
  const cases = everyArrangement.flatMap((arrangement) => STYLES.map((style) => ({ ...arrangement, style })));
  for (const { aspect, positions, style } of cases) {
    const caption = captionOf(style, aspect, 'story');
    const spots = Placement.for(named(positions), aspect);
    spots.forEach((spot) => assert.ok(spot.y <= caption.y, `${aspect.text()} ${style} ${positions.join('+')}: pés em ${spot.y}, legenda em ${caption.y}`));
  }
});

test('in a 9:16 lesson the caption sits under the content and above the presenters heads', () => {
  const content = LessonStage.for(VERTICAL).content();
  const heads = LessonPresenters.beside(['lia', 'teo'], VERTICAL).map((spot) => STANDARD.headBoxFor(spot));
  for (const style of STYLES) {
    const caption = captionOf(style, VERTICAL, 'lesson');
    assert.ok(caption.y >= content.y + content.height, style);
    heads.forEach((head) => assert.equal(caption.overlaps(head), false, `${style}: ${head.label}`));
  }
});

test('on the talk stage the presenters stand above the lesson caption, in both aspects', () => {
  const cases = [VERTICAL, HORIZONTAL].flatMap((aspect) => STYLES.map((style) => ({ aspect, style })));
  for (const { aspect, style } of cases) {
    const caption = captionOf(style, aspect, 'lesson');
    LessonPresenters.onStage(['lia', 'teo'], aspect).forEach((spot) => assert.ok(spot.y <= caption.y, `${aspect.text()} ${style}`));
  }
});

const sceneWith = (positions: readonly CharacterInScene['position'][], text = 'ATCHIIIM!'): ScenarioScene & { highlight: BigText } => ({
  type: 'scenario', background: {}, characters: named(positions), highlight: { text },
  hud: { fields: [{ label: 'VENTO', value: '0' }], bar: { label: 'pipas no céu', value: 0 } },
});

test('the big text keeps clear of the heads of the characters on their default spots, wherever they stand', () => {
  for (const { aspect, positions } of everyArrangement) {
    const scene = sceneWith(positions);
    const big = BigTextLayout.inScene(scene, aspect).boxes();
    const heads = Placement.for(scene.characters, aspect).map((spot) => STANDARD.headBoxFor(spot));
    heads.forEach((head) => assert.deepEqual(big.overlapping(head).map((box) => box.label), [], `${aspect.text()} ${positions.join('+')}: ${head.label}`));
  }
});

test('in 16:9 the big text keeps its place on the left when no head is there, and moves when a character stands there', () => {
  const alone = BigTextLayout.inScene(sceneWith([]), HORIZONTAL).rectangle;
  const onTheRight = BigTextLayout.inScene(sceneWith(['right']), HORIZONTAL).rectangle;
  const onTheLeft = BigTextLayout.inScene(sceneWith(['left']), HORIZONTAL).rectangle;
  assert.deepEqual(alone, onTheRight);
  assert.ok(alone.x < 200);
  assert.ok(onTheLeft.x > alone.x);
});
