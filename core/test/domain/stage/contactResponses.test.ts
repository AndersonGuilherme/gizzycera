import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { TouchJson } from '../../../src/domain/script/StageElements.ts';
import { ANIMAL_RESPONSES, DEFAULT_REACTIONS, responseAt } from '../../../src/domain/stage/contactResponses.ts';
import type { FigureBody } from '../../../src/domain/stage/contactReach.ts';
import type { ContactWindow } from '../../../src/domain/stage/contactWindows.ts';
import type { Posture } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { StageContext } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Task 6: the touched one reacts, from the hand's arrival to the line's end, easing in and out over 0.4 s: a giggle
// bob for a tickle, a lean away for a poke; an animal only with its body.
const HEIGHT = 600;
const WINDOW: ContactWindow = { kind: 'tickle', actor: 'nina', target: 'fofo', anchor: 'belly', arm: 'right', start: 0, reached: 30, end: 120, side: 1 };
const seconds = (frame: number) => frame / 30;
const over = (window: ContactWindow, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_empty, index) => ({ frame: from + index, ...responseAt(window, seconds(from + index), HEIGHT) }));

test('the defaults per kind: tickle scrunch + giggle, poke surprised + flinch, pat squint-happy, touch happy; animals bob, lean away', () => {
  assert.deepEqual(DEFAULT_REACTIONS, {
    tickle: { expression: 'scrunch', body: 'giggle' }, poke: { expression: 'surprised', body: 'flinch' },
    pat: { expression: 'squint-happy', body: 'none' }, touch: { expression: 'happy', body: 'none' },
  });
  assert.deepEqual(ANIMAL_RESPONSES, { tickle: 'bob', pat: 'bob', poke: 'lean-away', touch: 'none' });
});

test('a giggle bobs up and down at 2 Hz within 2 % of the body height, never turning, and rests at both ends', () => {
  const steps = over(WINDOW, 0, 160);
  const peak = Math.max(...steps.map(({ y }) => Math.abs(y)));
  assert.ok(peak <= 0.02 * HEIGHT + 1e-9 && peak >= 0.015 * HEIGHT, `peak ${peak}`);
  assert.ok(steps.every(({ rotation, scale }) => rotation === 0 && scale === 1));
  for (const frame of [0, 29, 30, 132, 160]) assert.ok(Math.abs(steps[frame]!.y) < 1e-9, `frame ${frame}: ${steps[frame]!.y}`);
  for (const frame of [45, 50, 61, 90]) assert.ok(Math.abs(steps[frame]!.y - steps[frame + 15]!.y) < 1e-9, `not a 15-frame period at ${frame}`);
  assert.ok(Math.abs(steps[50]!.y - steps[57]!.y) > 1, 'it moves within a period');
  const jumps = steps.slice(1).map(({ y }, index) => Math.abs(y - steps[index]!.y));
  assert.ok(Math.max(...jumps) <= 2 * Math.PI * 2 * 0.02 * HEIGHT / 30 + 1e-9, `a step of ${Math.max(...jumps)} px`);
});

test('a flinch leans away from the actor, at most 4°, risen in 0.25 s and held, then eases back', () => {
  const poke = { ...WINDOW, kind: 'poke' as const };
  const right = over(poke, 0, 160);
  assert.ok(right.every(({ rotation, y }) => rotation >= 0 && rotation <= 4 && y === 0));
  assert.equal(right[30]!.rotation, 0);
  assert.ok(right[30 + 8]!.rotation >= 3.99 && right[100]!.rotation >= 3.99, 'risen within 0.25 s, held');
  assert.equal(right[132]!.rotation, 0);
  const left = over({ ...poke, side: -1 }, 0, 160);
  assert.ok(left.every(({ rotation }) => rotation <= 0 && rotation >= -4) && left[100]!.rotation <= -3.99, 'an actor on the right leans it left');
});

test('a bob (an animal tickled or patted) goes at 1.5 Hz within 2 % of the height; a lean away like a flinch; none is still', () => {
  const bob = over({ ...WINDOW, reaction: { body: 'bob' } }, 0, 160);
  assert.ok(Math.max(...bob.map(({ y }) => Math.abs(y))) <= 0.02 * HEIGHT + 1e-9);
  for (const frame of [45, 60, 80]) assert.ok(Math.abs(bob[frame]!.y - bob[frame + 20]!.y) < 1e-9, `not a 20-frame period at ${frame}`);
  const lean = over({ ...WINDOW, reaction: { body: 'lean-away' } }, 0, 160);
  assert.ok(lean[100]!.rotation >= 3.99 && lean[100]!.rotation <= 4);
  assert.ok(over({ ...WINDOW, kind: 'pat' }, 0, 160).every(({ y, rotation }) => y === 0 && rotation === 0));
});

// The stage: Nina tickles Fofo (a character) or a cat (an extra) from across the stage.
const WIDE = AspectRatio.of('16:9');
const PARTS: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'nose': { x: 20, y: -450 }, 'head-top': { x: 0, y: -560 }, 'shoulder-left': { x: -40, y: -330 }, 'shoulder-right': { x: 40, y: -330 }, 'belly': { x: 0, y: -200 },
};
const box = (spot: Point) => ({ x: spot.x - 100, y: spot.y - 600, width: 200, height: 200 });

function bodyAt(spot: Point & { side?: -1 | 1 }, rig = 'fake', height = 600): FigureBody {
  const side = spot.side ?? 1;
  const placed = (point: Point) => ({ x: spot.x + point.x * side, y: spot.y + point.y * (height / 600) });
  const anchor = (name: BodyAnchor) => (PARTS[name] === undefined ? undefined : placed(PARTS[name]!));
  const arms = { left: { shoulder: placed(PARTS['shoulder-left']!), length: 200 }, right: { shoulder: placed(PARTS['shoulder-right']!), length: 200 } };
  return { rig, anchor, arms, width: 160, height, head: 200, headBox: box(spot), skull: box(spot), fullHead: box(spot), face: { ...box(spot), y: spot.y - 500, height: 120 } };
}

function stageOf(scene: ScenarioScene, touch: TouchJson) {
  const spots = Placement.for(scene.characters, WIDE);
  const spotOf = (character: string, posture: Posture) => {
    const spot = spots.find((item) => item.character === character);
    return spot && { x: spot.x, y: spot.y, side: posture.side ?? spot.side };
  };
  const context: StageContext = {
    aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(),
    anchorOf: (character, _anchor, posture) => { const spot = spotOf(character, posture); return spot && { x: spot.x + 60 * spot.side, y: spot.y - 260 }; },
    bodyOf: (character, posture) => { const spot = spotOf(character, posture); return spot && bodyAt(spot); },
    animalBodyOf: (_animal, spot) => bodyAt(spot, 'test-animal', 200),
  };
  return StageFrames.of({ base: scene, events: [{ frame: 0, changes: { touch } }], ends: [150, 300] }, context);
}
const scene = (extras: ScenarioScene['extras'] = []): ScenarioScene => ({
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'fofo', position: 'right' }], props: [], extras,
});
const TICKLE: TouchJson = { by: 'nina', target: 'fofo', kind: 'tickle' };

test('the tickled one scrunches and giggles from the arrival to the line\'s end, and nobody else reacts', () => {
  const frames = stageOf(scene(), TICKLE);
  const { reached, end } = frames.contacts()[0]!;
  assert.deepEqual(frames.at(reached - 1).responses, []);
  const during = Array.from({ length: 20 }, (_empty, index) => frames.at(reached + index).responses);
  assert.ok(during.every((responses) => responses.length === 1 && responses[0]!.id === 'fofo' && responses[0]!.expression === 'scrunch'));
  assert.ok(during.some((responses) => Math.abs(responses[0]!.offset.y) > 1), 'it bobs');
  assert.equal(frames.at(end + 6).responses[0]?.expression, undefined, 'the face is back to the next line\'s own');
  assert.deepEqual(frames.at(end + 12).responses, []);
});

test('a tickle with its own reaction expression keeps the giggle', () => {
  const frames = stageOf(scene(), { ...TICKLE, reaction: { expression: 'happy' } });
  const { reached } = frames.contacts()[0]!;
  const responses = Array.from({ length: 15 }, (_empty, index) => frames.at(reached + index).responses[0]!);
  assert.ok(responses.every(({ expression }) => expression === 'happy'));
  assert.ok(responses.some(({ offset }) => Math.abs(offset.y) > 1) && responses.every(({ offset }) => offset.rotation === 0));
});

test('a cat extra tickled bobs at 1.5 Hz (2 % of its height) and keeps its face', () => {
  const frames = stageOf(scene([{ id: 'cat', animal: 'cat', position: 'right' }]), { ...TICKLE, target: 'cat' });
  const { reached } = frames.contacts()[0]!;
  const responses = Array.from({ length: 40 }, (_empty, index) => frames.at(reached + 12 + index).responses[0]!);
  assert.ok(responses.every(({ id, expression }) => id === 'cat' && expression === undefined));
  assert.ok(Math.abs(responses[0]!.offset.y - responses[20]!.offset.y) < 1e-9 && Math.abs(responses[0]!.offset.y - responses[10]!.offset.y) > 0.5);
  assert.ok(Math.max(...responses.map(({ offset }) => Math.abs(offset.y))) <= 0.02 * 200 + 1e-9);
});
