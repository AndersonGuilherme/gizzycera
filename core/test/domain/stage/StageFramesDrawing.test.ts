import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext, StageView } from '../../../src/domain/stage/StageView.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { WindSway } from '../../../src/domain/stage/WindSway.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// What the drawing needs from the stage besides the places (Task 10): the wind's clock and each move's clock.
const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : undefined);
const context = (extra: Partial<StageContext> = {}): StageContext => ({ aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS, ...extra });
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'ball', position: 'center' }] };
const frames = (events: StageEventJson[], extra?: Partial<StageContext>, base = BASE) => StageFrames.of({ base, events }, context(extra));
const ball = (view: StageView) => view.props.find(({ id }) => id === 'ball')!;

test('the wind blowing now: its ramped strength free of the mode, and the wind blown so far', () => {
  const windy = frames([{ frame: 30, changes: { wind: { strength: 1 } } }]);
  assert.deepEqual(windy.at(10).blowing, { strength: 0, seconds: 0 });
  assert.equal(windy.at(30 + 45).blowing.strength, 1);
  assert.ok(Math.abs(windy.at(30 + 90).blowing.seconds - WindSway.blownSeconds(0, 1, 3)) < 1e-9);
  const gentle = frames([{ frame: 30, changes: { wind: { strength: 1 } } }], { motion: 'gentle' });
  assert.equal(gentle.at(30 + 45).blowing.strength, 1);
  assert.equal(gentle.at(30 + 45).wind.strength, 0.5);
});

test('a scene that starts windy has blown since the run started, and a later change adds on', () => {
  const windy = frames([{ frame: 60, changes: { wind: { strength: 0 } } }], {}, { ...BASE, wind: { strength: 1 } });
  assert.equal(windy.at(0).blowing.seconds, 0);
  assert.ok(Math.abs(windy.at(30).blowing.seconds - 1) < 1e-9);
  assert.ok(Math.abs(windy.at(60 + 90).blowing.seconds - (2 + WindSway.blownSeconds(1, 0, 3))) < 1e-9);
  assert.ok(Number.isFinite(windy.at(Number.POSITIVE_INFINITY).blowing.seconds));
});

test('a moving prop counts the seconds since its move started; a still one counts none', () => {
  const rolling = frames([{ frame: 15, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }]);
  assert.equal(ball(rolling.at(0)).travelSeconds, 0);
  assert.equal(ball(rolling.at(15 + 12)).travelSeconds, 12 / 30);
});

test('a character whose first move is an entrance waits off screen, at the entrance start, until it starts', () => {
  const entering = frames([{ frame: 40, changes: { moves: [{ who: 'pino', path: 'enter-right' }] } }]);
  const [move] = entering.moves();
  const waiting = entering.at(0).shifts.find(({ character }) => character === 'pino');
  assert.deepEqual(waiting, { character: 'pino', feet: move!.path.start(), moving: false });
  assert.ok(waiting!.feet.x > 1920);
  assert.equal(entering.at(40).shifts.find(({ character }) => character === 'pino')?.moving, true);
  // a character that walks off first and comes back later stays on its spot until it leaves
  const leavingFirst = frames([
    { frame: 10, changes: { moves: [{ who: 'pino', path: 'exit-right' }] } },
    { frame: 200, changes: { moves: [{ who: 'pino', path: 'enter-right' }] } },
  ]);
  assert.deepEqual(leavingFirst.at(0).shifts, []);
});

test('a prop whose first move is an entrance waits off screen too', () => {
  const entering = frames([{ frame: 40, changes: { moves: [{ who: 'ball', path: 'enter-left' }] } }]);
  const [move] = entering.moves();
  assert.deepEqual(ball(entering.at(0)).ground, move!.path.start());
});
