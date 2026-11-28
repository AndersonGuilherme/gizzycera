import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS, captionFormatOf } from '../../../src/domain/caption/captionLayouts.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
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
const FORMATS = ['story', 'lesson'] as const;
const captionOf = (style: (typeof STYLES)[number], aspect: AspectRatio, format: 'story' | 'lesson') => Box.of('legenda', CAPTION_LAYOUTS[style].rectangle(aspect, format));
const named = (positions: readonly CharacterInScene['position'][]): CharacterInScene[] => positions.map((position, index) => ({ character: `p${index}`, position }));
const ARRANGEMENTS: Readonly<Record<string, readonly CharacterInScene['position'][][]>> = {
  '9:16': [['center'], ['left'], ['right'], ['left', 'right']],
  '16:9': [['center'], ['left'], ['right'], ['left', 'right'], ['left', 'center'], ['center', 'right'], ['left', 'center', 'right']],
};

const everyArrangement = [VERTICAL, HORIZONTAL].flatMap((aspect) => ARRANGEMENTS[aspect.text()]!.map((positions) => ({ aspect, positions })));

// Between the feet and the top of the caption: a little floor, so the caption does not touch the soles.
const FLOOR_GAP = 10;

test('in a scenario the characters stand above the caption with a little floor between: it covers neither heads nor legs, in a story and in a lesson', () => {
  const cases = everyArrangement.flatMap((arrangement) => STYLES.flatMap((style) => FORMATS.map((format) => ({ ...arrangement, style, format }))));
  for (const { aspect, positions, style, format } of cases) {
    const caption = captionOf(style, aspect, captionFormatOf(format, 'scenario', aspect));
    const spots = Placement.for(named(positions), aspect);
    const name = `${format} ${aspect.text()} ${style} ${positions.join('+')}`;
    spots.forEach((spot) => assert.ok(spot.y + FLOOR_GAP <= caption.y, `${name}: pés em ${spot.y}, legenda em ${caption.y}`));
  }
});

test('a 9:16 lesson scenario takes the story caption place; the other lesson scenes, and 16:9, keep the lesson one', () => {
  assert.equal(captionFormatOf('lesson', 'scenario', VERTICAL), 'story');
  assert.equal(captionFormatOf('lesson', 'scenario', HORIZONTAL), 'lesson');
  assert.equal(captionFormatOf('lesson', 'card', VERTICAL), 'lesson');
  assert.equal(captionFormatOf('lesson', undefined, VERTICAL), 'lesson');
  assert.equal(captionFormatOf('story', 'scenario', HORIZONTAL), 'story');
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

const TITLES = ['O SEGREDO DO FOFO', 'UM DIA INTEIRO SEM INTERNET', 'CABOS QUE LIGAM O MUNDO NO FUNDO DO MAR'];

test('a four- to nine-word title beside a centered character fits and keeps clear of the head, with and without a HUD, in both aspects', () => {
  const cases = [VERTICAL, HORIZONTAL].flatMap((aspect) => TITLES.flatMap((text) => [true, false].map((hud) => ({ aspect, text, hud }))));
  for (const { aspect, text, hud } of cases) {
    const scene = { ...sceneWith(['center'], text), ...(hud ? {} : { hud: undefined }) };
    const drawing = BigTextLayout.inScene(scene, aspect);
    const [head] = Placement.for(scene.characters, aspect).map((spot) => STANDARD.headBoxFor(spot));
    const name = `${aspect.text()} ${text} hud=${hud}`;
    assert.equal(drawing.fit.fits, true, name);
    assert.equal(Box.of('destaque', drawing.rectangle).overlaps(head!), false, name);
  }
});

test('in 9:16 a long title takes three lines at the top when nothing is there', () => {
  const scene = { ...sceneWith(['center'], 'CABOS QUE LIGAM O MUNDO NO FUNDO DO MAR'), hud: undefined };
  assert.equal(BigTextLayout.inScene(scene, VERTICAL).fit.lines.length, 3);
});

test('a place where the text does not fit is the last resort: a text that fits only over a head goes there (the check warns)', () => {
  const blocked = Boxes.of([Box.of('cabeça', { x: 0, y: 0, width: 1920, height: 540 })]);
  const drawing = BigTextLayout.for({ text: 'CABOS QUE LIGAM O MUNDO NO FUNDO DO MAR' }, HORIZONTAL, { heads: blocked });
  assert.equal(drawing.fit.fits, true);
});
