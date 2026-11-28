import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OverlayLayout } from '../../../src/domain/video/OverlayLayout.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { LessonStage } from '../../../src/domain/lesson/LessonStage.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { props, segment } from './videoFixtures.ts';

const wide = AspectRatio.of('16:9');
const tall = AspectRatio.of('9:16');

test('a 16:9 lesson shows the brand and the chapter at the top of the left column, inside the safe area', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { brand: 'gizzycera', chapter: 'O problema', sceneType: 'card' });
  const boxes = overlay.boxes();
  assert.ok(overlay.brand && overlay.chapter);
  assert.deepEqual([overlay.brand.box().label, overlay.chapter.box().label], ['marca', 'capítulo']);
  assert.ok(overlay.chapter.rectangle.y >= overlay.brand.bottom());
  assert.deepEqual(boxes.outsideOf(SafeArea.for(wide)), []);
  assert.deepEqual(boxes.overflowingTexts(), []);
  assert.deepEqual(boxes.with(Box.of('conteúdo', LessonStage.for(wide).content())).overlappingPairs(), []);
});
test('without a declared brand only the chapter shows, at the top', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'O problema', sceneType: 'card' });
  assert.equal(overlay.brand, undefined);
  assert.equal(overlay.chapter?.rectangle.y, SafeArea.for(wide).y);
});
test('on the talk stage the chapter hides (the presenters take the stage), the brand stays', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { brand: 'gizzycera', chapter: 'O problema', sceneType: 'talk' });
  assert.ok(overlay.brand);
  assert.equal(overlay.chapter, undefined);
});
test('a chapter name too long for the column is reported by its box, not cut', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'Capítulo '.repeat(20), sceneType: 'card' });
  assert.equal(overlay.boxes().overflowingTexts().length, 1);
});
test('9:16 and the story format have no frame: the content and the scene take the safe area', () => {
  for (const overlay of [
    OverlayLayout.for(tall, 'lesson', { brand: 'gizzycera', chapter: 'A', sceneType: 'card' }),
    OverlayLayout.for(wide, 'story', { brand: 'gizzycera', chapter: 'A', sceneType: 'scenario' }),
  ]) {
    assert.equal(overlay.brand, undefined);
    assert.equal(overlay.chapter, undefined);
    assert.deepEqual(overlay.boxes().outsideOf(Box.of('nada', { x: 0, y: 0, width: 0, height: 0 })), []);
  }
});
test('in the video the frame follows the segment on screen: its chapter name and its scene type', () => {
  const video = props([segment({ chapter: 1, scene: { type: 'quote', text: 'x' } }), segment({ lineId: '2', chapter: 2, start: 50, sceneKey: 1 })], { brand: 'gizzycera' });
  const runs = SceneRuns.of(video, VideoClock.of(video.totalFrames));
  const [first, second] = runs.each();
  const onQuote = OverlayLayout.forVideo(video, runs.sceneAt(first!, 20));
  assert.deepEqual(onQuote.chapter?.fit.lines, ['Abertura']);
  assert.deepEqual(onQuote.brand?.fit.lines, ['gizzycera']);
  const onStage = OverlayLayout.forVideo(video, runs.sceneAt(second!, 5));
  assert.equal(onStage.chapter, undefined);
});

const PRESENTERS = [{ id: 'lia', name: 'Lia' }, { id: 'teo', name: 'Téo' }];
const FRAME = { chapters: ['O problema', 'O teste', 'A correção'], chapter: 2, presenters: PRESENTERS, speaker: 'teo' };

test('the lesson frame adds the title under the brand, as the motor did, above the chapter', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { brand: 'gizzycera', title: 'O cupom que deixava mais caro', chapter: 'O teste', sceneType: 'card', frame: FRAME });
  assert.ok(overlay.brand && overlay.title && overlay.chapter);
  assert.ok(overlay.title.rectangle.y >= overlay.brand.bottom() && overlay.chapter.rectangle.y >= overlay.title.bottom());
  assert.deepEqual(overlay.boxes().outsideOf(SafeArea.for(wide)), []);
});
test('the lesson frame shows a progress bar per chapter at the base of the safe area: done, current and next', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'O teste', sceneType: 'card', frame: FRAME });
  const progress = overlay.progress!;
  assert.deepEqual(progress.map((part) => part.state), ['done', 'current', 'next']);
  assert.deepEqual(progress.map((part) => part.label?.fit.lines[0]), ['O PROBLEMA', 'O TESTE', 'A CORREÇÃO']);
  const safeArea = SafeArea.for(wide);
  assert.ok(progress.every((part) => part.bar.y + part.bar.height <= safeArea.y + safeArea.height));
  assert.ok(progress[0]!.bar.x + progress[0]!.bar.width < progress[1]!.bar.x);
  assert.deepEqual(overlay.boxes().with(Box.of('legenda', { x: 600, y: 846, width: 1224, height: 138 })).overlappingPairs(), []);
});
test('too many chapters for their names: the bars stay, the names hide', () => {
  const chapters = Array.from({ length: 12 }, (_empty, index) => `Capítulo longo número ${index + 1}`);
  const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'x', sceneType: 'card', frame: { ...FRAME, chapters } });
  assert.equal(overlay.progress!.length, 12);
  assert.ok(overlay.progress!.every((part) => part.label === undefined));
  assert.deepEqual(overlay.boxes().overflowingTexts(), []);
});
test('the lesson frame puts a name tag under each presenter; the one speaking is marked', () => {
  for (const sceneType of ['card', 'talk'] as const) {
    const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'O teste', sceneType, frame: FRAME });
    assert.deepEqual(overlay.tags!.map((tag) => [tag.block.fit.lines[0], tag.speaking]), [['Lia', false], ['Téo', true]], sceneType);
    const caption = Box.of('legenda', { x: 600, y: 846, width: 1224, height: 138 });
    assert.deepEqual(overlay.boxes().with(caption).overlappingPairs(), [], sceneType);
    assert.deepEqual(overlay.boxes().outsideOf(SafeArea.for(wide)), [], sceneType);
  }
});
test('without the lesson frame (or in 9:16) there is no title, progress nor name tags', () => {
  const off = OverlayLayout.for(wide, 'lesson', { brand: 'gizzycera', title: 'T', chapter: 'A', sceneType: 'card' });
  const tallFrame = OverlayLayout.for(tall, 'lesson', { title: 'T', chapter: 'A', sceneType: 'card', frame: FRAME });
  for (const overlay of [off, tallFrame]) {
    assert.equal(overlay.title, undefined);
    assert.equal(overlay.progress, undefined);
    assert.equal(overlay.tags, undefined);
  }
});
test('in the video the frame comes from the props: title, chapters, presenters with a body and the speaker of the segment', () => {
  const cast = [{ id: 'lia', name: 'Lia', rig: 'lia-style', parameters: {}, defaultExpression: 'happy' as const }, { id: 'narrator', name: 'Narrador', parameters: {}, defaultExpression: 'neutral' as const }];
  const video = props([segment({ speaker: 'lia', scene: { type: 'quote', text: 'x' } })], { lessonFrame: true, cast, title: 'Cupons' });
  const runs = SceneRuns.of(video, VideoClock.of(video.totalFrames));
  const overlay = OverlayLayout.forVideo(video, runs.sceneAt(runs.each()[0]!, 10));
  assert.deepEqual(overlay.title?.fit.lines, ['Cupons']);
  assert.deepEqual(overlay.tags!.map((tag) => [tag.block.fit.lines[0], tag.speaking]), [['Lia', true]]);
  assert.equal(overlay.progress!.length, 2);
  assert.equal(OverlayLayout.forVideo({ ...video, lessonFrame: false }, runs.sceneAt(runs.each()[0]!, 10)).tags, undefined);
});
test('the frame title hides on a title scene (it says the title itself) and on a scenario (no backing behind it)', () => {
  for (const sceneType of ['title', 'scenario'] as const) {
    assert.equal(OverlayLayout.for(wide, 'lesson', { title: 'T', chapter: 'A', sceneType, frame: FRAME }).title, undefined, sceneType);
  }
});
test('a frame title too long for the column is left out instead of being an error', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { title: 'Um título muito comprido '.repeat(8), chapter: 'A', sceneType: 'card', frame: FRAME });
  assert.equal(overlay.title, undefined);
  assert.deepEqual(overlay.boxes().overflowingTexts(), []);
});
test('over a scenario the progress keeps its bars and hides the chapter names (nothing behind them to read on)', () => {
  const overlay = OverlayLayout.for(wide, 'lesson', { chapter: 'A', sceneType: 'scenario', frame: FRAME });
  assert.equal(overlay.progress!.length, 3);
  assert.ok(overlay.progress!.every((part) => part.label === undefined));
});
