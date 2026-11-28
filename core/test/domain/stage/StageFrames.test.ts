import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext, StageView } from '../../../src/domain/stage/StageView.ts';
import { ElementPlacement } from '../../../src/domain/stage/ElementPlacement.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const context = (extra: Partial<StageContext> = {}): StageContext => ({ aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS, ...extra });
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'ball', position: 'center' }] };
const frames = (events: StageEventJson[], extra?: Partial<StageContext>) => StageFrames.of({ base: BASE, events }, context(extra));
const ball = (view: StageView) => view.props.find(({ id }) => id === 'ball')!;

test('an entrance starts off screen and ends on the prop\'s place, at a safe speed', () => {
  const entering = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'enter-left' }] } }]);
  const [move] = entering.moves();
  assert.ok(ball(entering.at(0)).ground.x < 0);
  assert.deepEqual(ball(entering.at(move!.frames)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.equal(ball(entering.at(move!.frames + 1)).moving, false);
});
test('a duration asked too short is stretched to the safe minimum, and gentle motion takes twice as long', () => {
  const asked = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right', duration: 0.2 }] } }]);
  assert.ok(asked.moves()[0]!.frames >= Math.round(asked.moves()[0]!.minimum * 30));
  const gentle = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }], { motion: 'gentle' });
  const standard = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
  assert.ok(Math.abs(gentle.moves()[0]!.frames - 2 * standard.moves()[0]!.frames) <= 1);
});
test('a held prop hangs from the holder\'s hand by its grip; a throw flies above both hands and lands in the other', () => {
  const held = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 30, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } }]);
  assert.equal(ball(held.at(10)).heldBy, 'nina');
  const flight = held.moves().find(({ kind }) => kind === 'throw')!;
  assert.ok(ball(held.at(30 + Math.round(flight.frames / 2))).ground.y < 600);
  assert.equal(ball(held.at(30 + flight.frames + 1)).heldBy, 'pino');
});
test('a move keeps going over later events, and an event for a missing id is skipped without throwing', () => {
  const crossing = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }, { frame: 5, changes: { props: [{ id: 'ball', colors: { main: '#00ff00' } }], moves: [{ who: 'ghost', path: 'fall' }], lights: 'dim' } }]);
  assert.equal(ball(crossing.at(10)).moving, true);
  assert.equal(ball(crossing.at(10)).colors.main, '#00ff00');
  assert.ok(ball(crossing.at(10)).ground.x > ball(crossing.at(5)).ground.x);
  assert.doesNotThrow(() => crossing.at(20));
});
test('lights darken over 0.8 s; wind ramps in over 1.5 s and gentle motion halves it', () => {
  const night = frames([{ frame: 0, changes: { lights: 'off', wind: { strength: 1, from: 'right' } } }]);
  assert.equal(night.at(0).darkness, 0); assert.equal(night.at(24).darkness, 0.55);
  assert.deepEqual(night.at(45).wind, { strength: 1, side: -1 });
  assert.deepEqual(frames([{ frame: 0, changes: { wind: { strength: 1 } } }], { motion: 'gentle' }).at(45).wind, { strength: 0.5, side: 1 });
});
test('a track with no events shows the base scene as it is (old props, previews)', () => {
  const still = frames([]);
  assert.deepEqual(ball(still.at(0)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.deepEqual(still.at(0).shifts, []); assert.equal(still.at(0).darkness, 0);
});
test('pointing faces the target for 2 s', () => {
  const pointing = frames([{ frame: 0, changes: { point: { character: 'pino', at: 'ball' } } }]);
  assert.deepEqual(pointing.at(10).pointing, [{ character: 'pino', side: -1 }]);
  assert.deepEqual(pointing.at(61).pointing, []);
});

// Carry-overs from earlier tasks (F8, F11, F27, zero-length moves, hand starts).
const GRIP_AT_NINA = { x: 600, y: 600 + ElementPlacement.characterHeight(WIDE) * 0.2 * 0.5 };
// nina already holds the ball: nothing has to ease into her hand first.
const HELD: ScenarioScene = { ...BASE, props: [{ prop: 'ball', at: { of: 'nina', anchor: 'hand' } }] };
const holding = (events: StageEventJson[], extra?: Partial<StageContext>) => StageFrames.of({ base: HELD, events }, context(extra));
const near = (point: { x: number; y: number }, expected: { x: number; y: number }) =>
  assert.ok(Math.hypot(point.x - expected.x, point.y - expected.y) < 1e-6, `${JSON.stringify(point)} ≠ ${JSON.stringify(expected)}`);

test('a path the engine refuses (an arc with no target) and a move of zero length plan nothing and never throw', () => {
  const refused = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc' }, { who: 'ball', path: 'points', points: [{ x: 0.5, y: 0.76 }, { x: 0.5, y: 0.76 }] }] } }]);
  assert.deepEqual(refused.moves(), []);
  assert.equal(ball(refused.at(5)).moving, false);
  const still = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'enter-left', to: 'center' }, { who: 'nina', path: 'fall' }] } }]);
  assert.equal(still.moves().length, 1);
  assert.ok(still.moves().every(({ frames: length, minimum }) => Number.isFinite(minimum) && length > 0));
});
test('a planned move carries its easing and its length in frame widths', () => {
  const [move] = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-left', easing: 'soft' }] } }]).moves();
  assert.equal(move!.easing, 'soft'); assert.equal(move!.kind, 'travel');
  assert.ok(Math.abs(move!.distance - (0.5 + 0.15)) < 1e-9);
});
test('a hold and a throw in the same line: the throw takes over at once, from where the prop is drawn', () => {
  const tossed = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' }, throw: { character: 'nina', prop: 'ball', to: 'pino' } } }]);
  const [flight, ...rest] = tossed.moves();
  assert.deepEqual(rest, []);
  assert.equal(flight!.kind, 'throw'); assert.equal(flight!.start, 0);
  near(flight!.path.start(), ElementPlacement.pointOf('center', WIDE));
  near(ball(tossed.at(0)).ground, ElementPlacement.pointOf('center', WIDE));
});
test('a give arcs from the giver\'s hand to the receiver\'s', () => {
  const given = holding([{ frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }]);
  const flight = given.moves()[0]!;
  assert.equal(flight.kind, 'travel'); assert.equal(flight.start, 10);
  near(flight.path.start(), GRIP_AT_NINA);
  near(flight.path.end(), { x: 1300, y: GRIP_AT_NINA.y });
  assert.equal(ball(given.at(10 + flight.frames)).heldBy, 'pino');
});
test('a held prop falls from the hand and rests where it landed', () => {
  const dropped = holding([{ frame: 10, changes: { moves: [{ who: 'ball', path: 'fall' }] } }]);
  const flight = dropped.moves()[0]!;
  near(flight.path.start(), GRIP_AT_NINA);
  const landed = ball(dropped.at(10 + flight.frames + 5));
  assert.equal(landed.heldBy, undefined);
  near(landed.ground, flight.path.end());
});
test('an exiting prop is drawn until it is off screen, then it is gone', () => {
  const leaving = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
  const flight = leaving.moves()[0]!;
  assert.equal(ball(leaving.at(flight.frames - 1)).moving, true);
  assert.equal(leaving.at(flight.frames).props.length, 0);
});
test('a character who moves shows up in the shifts, and a rejected event leaves the view as it was', () => {
  const walking = frames([{ frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.28, y: 0.76 }, { x: 0.4, y: 0.76 }] }] } }]);
  const flight = walking.moves()[0]!;
  assert.deepEqual(walking.at(flight.frames + 1).shifts, [{ character: 'nina', feet: { x: 0.4 * 1920, y: 0.76 * 1080 }, moving: false }]);
  assert.equal(walking.at(1).shifts[0]!.moving, true);
  const rejected = frames([{ frame: 0, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' }, point: { character: 'ghost', at: 'ball' } } }]);
  assert.deepEqual(rejected.moves(), []); assert.deepEqual(rejected.at(5).pointing, []);
  assert.deepEqual(ball(rejected.at(5)).ground, ElementPlacement.pointOf('center', WIDE));
});
test('props get their size, colours and layer from the library; the room lights going off leave a prop lit', () => {
  const scene: ScenarioScene = { ...BASE, props: [{ prop: 'ball', position: 'center', scale: 2, colors: { main: '#000000' } }, { prop: 'door', position: 'far-left', layer: 'front' }, { prop: 'mystery', position: 'left' }] };
  const view = StageFrames.of({ base: scene, events: [{ frame: 0, changes: { lights: 'off', open: { prop: 'door' } } }] }, context()).at(30);
  assert.equal(view.props.length, 2);
  assert.ok(Math.abs(ball(view).height - ElementPlacement.characterHeight(WIDE) * 0.2 * 2) < 1e-9);
  assert.deepEqual(ball(view).colors, { main: '#000000' }); assert.equal(ball(view).lit, 1);
  const door = view.props.find(({ id }) => id === 'door')!;
  assert.equal(door.layer, 'front'); assert.equal(door.open, 1);
});
test('a lamp stays lit while the room lights are off, and only its own "lit": false switches it off', () => {
  const scene: ScenarioScene = { ...BASE, lights: 'off', props: [{ prop: 'ball', position: 'center' }, { prop: 'door', position: 'far-left', lit: false }] };
  const view = StageFrames.of({ base: scene, events: [{ frame: 10, changes: { props: [{ id: 'ball', lit: false }, { id: 'door', lit: true }] } }] }, context());
  assert.equal(ball(view.at(0)).lit, 1);
  assert.equal(view.at(0).props.find(({ id }) => id === 'door')!.lit, 0);
  assert.equal(ball(view.at(40)).lit, 0);
  assert.equal(view.at(40).props.find(({ id }) => id === 'door')!.lit, 1);
});
test('a prop switched off fades over the light ramp (0.8 s), eased, never in one frame', () => {
  const view = frames([{ frame: 10, changes: { props: [{ id: 'ball', lit: false }] } }]);
  assert.equal(ball(view.at(10)).lit, 1);
  const half = ball(view.at(22)).lit;
  assert.ok(half > 0.2 && half < 0.8, `${half}`);
  assert.ok(ball(view.at(11)).lit > 0.95);
  assert.equal(ball(view.at(10 + 24)).lit, 0);
});
test('a lit prop added mid-run fades in over the light ramp (no flash); one added at the run start is lit at once', () => {
  const view = frames([{ frame: 10, changes: { props: [{ id: 'lamp', prop: 'ball', position: 'left' }] } }]);
  const lamp = (frame: number) => view.at(frame).props.find(({ id }) => id === 'lamp')!.lit;
  assert.equal(lamp(10), 0);
  assert.ok(lamp(22) > 0.2 && lamp(22) < 0.8, `${lamp(22)}`);
  assert.equal(lamp(10 + 24), 1);
  const opening = frames([{ frame: 0, changes: { props: [{ id: 'lamp', prop: 'ball', position: 'left' }] } }]);
  assert.equal(opening.at(0).props.find(({ id }) => id === 'lamp')!.lit, 1);
});
test('extras stand on their spot and walk along their moves', () => {
  const scene: ScenarioScene = { ...BASE, extras: [{ animal: 'cat', position: 'far-right' }] };
  const view = StageFrames.of({ base: scene, events: [{ frame: 0, changes: { moves: [{ who: 'cat', path: 'exit-right' }] } }] }, context());
  assert.equal(view.at(0).extras[0]!.spot.x, 0.9 * 1920);
  assert.equal(view.at(1).extras[0]!.moving, true);
  assert.equal(StageFrames.of({ base: scene, events: [] }, context()).at(0).extras[0]!.moving, false);
});
test('a character who walks off carries the prop in hand along, and both are gone at the end', () => {
  const leaving = holding([{ frame: 10, changes: { moves: [{ who: 'nina', path: 'exit-left' }] } }]);
  const walk = leaving.moves()[0]!;
  const halfway = leaving.at(10 + Math.round(walk.frames / 2));
  const nina = halfway.shifts.find(({ character }) => character === 'nina')!;
  assert.equal(nina.moving, true);
  near(ball(halfway).ground, { x: GRIP_AT_NINA.x + nina.feet.x - 0.28 * 1920, y: GRIP_AT_NINA.y });
  const after = leaving.at(10 + walk.frames);
  assert.equal(after.props.length, 0);
  assert.ok(after.shifts.find(({ character }) => character === 'nina')!.feet.x < 0);
});

// Review round 1: nothing that takes over a moving element may jump; every frame-to-frame step stays under the §7 caps.
const TRAVEL_CAP = 0.6;
const THROW_CAP = 1.0;
const SLACK = 1e-6;
const groundOf = (view: StageView, id: string) => view.props.find((prop) => prop.id === id)?.ground;
/** The fastest frame-to-frame step of a prop over [from, until], in frame widths per second. */
function fastest(track: StageFrames, id: string, [from, until]: readonly [number, number]): number {
  const grounds = Array.from({ length: until - from + 1 }, (_empty, index) => groundOf(track.at(from + index), id));
  const steps = grounds.slice(1).map((now, index) => {
    const before = grounds[index];
    return before && now ? Math.hypot(now.x - before.x, now.y - before.y) : 0;
  });
  return (Math.max(0, ...steps) * 30) / 1920;
}
const lastFrame = (track: StageFrames) => Math.max(...track.moves().map(({ start, frames: length }) => start + length)) + 5;

test('a move during a move takes over from where the prop is drawn, without a jump', () => {
  const twice = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }, { frame: 15, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-left' }] } }]);
  assert.ok(fastest(twice, 'ball', [0, lastFrame(twice)]) <= TRAVEL_CAP + SLACK);
  near(ball(twice.at(lastFrame(twice))).ground, ElementPlacement.pointOf('far-left', WIDE));
});
test('a hold of a moving prop eases it into the hand at a safe speed', () => {
  const caught = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }, { frame: 15, changes: { hold: { character: 'pino', prop: 'ball' } } }]);
  assert.ok(fastest(caught, 'ball', [0, lastFrame(caught)]) <= TRAVEL_CAP + SLACK);
  assert.equal(ball(caught.at(lastFrame(caught))).heldBy, 'pino');
});
test('a give during a throw starts from the prop in the air', () => {
  const back = holding([
    { frame: 10, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } },
    { frame: 20, changes: { give: { from: 'pino', to: 'nina', prop: 'ball' } } },
  ]);
  assert.ok(fastest(back, 'ball', [10, 20]) <= THROW_CAP + SLACK);
  assert.ok(fastest(back, 'ball', [20, lastFrame(back)]) <= TRAVEL_CAP + SLACK);
  near(ball(back.at(lastFrame(back))).ground, GRIP_AT_NINA);
});
test('a give follows the receiver walking away, in the same line or later, and lands in the hand', () => {
  const walk = { who: 'pino', path: 'points', points: [{ x: 0.72, y: 0.76 }, { x: 0.95, y: 0.76 }] } as const;
  const handAfterWalk = { x: 1300 + (0.95 - 0.72) * 1920, y: GRIP_AT_NINA.y };
  const sameLine = holding([{ frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' }, moves: [walk] } }]);
  const later = holding([{ frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }, { frame: 20, changes: { moves: [walk] } }]);
  for (const track of [sameLine, later]) {
    assert.ok(fastest(track, 'ball', [10, lastFrame(track)]) <= TRAVEL_CAP + SLACK);
    assert.equal(ball(track.at(lastFrame(track))).heldBy, 'pino');
    near(ball(track.at(lastFrame(track))).ground, handAfterWalk);
  }
});
test('a move after a rest at a path\'s end starts from that rest', () => {
  const fall = holding([{ frame: 10, changes: { moves: [{ who: 'ball', path: 'fall' }] } }]).moves()[0]!;
  const rolled = holding([
    { frame: 10, changes: { moves: [{ who: 'ball', path: 'fall' }] } },
    { frame: 10 + fall.frames + 5, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } },
  ]);
  assert.ok(fastest(rolled, 'ball', [10, lastFrame(rolled)]) <= TRAVEL_CAP + SLACK);
});
test('a points path starts from where the prop is drawn', () => {
  const along = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'points', points: [{ x: 0.2, y: 0.5 }, { x: 0.3, y: 0.5 }] }] } }]);
  assert.ok(fastest(along, 'ball', [0, lastFrame(along)]) <= TRAVEL_CAP + SLACK);
  near(ball(along.at(0)).ground, ElementPlacement.pointOf('center', WIDE));
});
test('a frame that is not a finite number never throws', () => {
  const moving = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }], lights: 'off', wind: { strength: 1 } } }]);
  for (const frame of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) assert.doesNotThrow(() => moving.at(frame));
});
test('a light change during a light ramp starts from the darkness at that moment', () => {
  const flicker = frames([{ frame: 0, changes: { lights: 'off' } }, { frame: 12, changes: { lights: 'on' } }]);
  assert.ok(Math.abs(flicker.at(12).darkness - flicker.at(11).darkness) < 0.05);
  assert.equal(flicker.at(12 + 24).darkness, 0);
});
test('of two moves of the same element in one line, only the later one runs', () => {
  const twice = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }, { who: 'ball', path: 'arc', to: 'far-left' }] } }]);
  assert.equal(twice.moves().length, 1);
  near(twice.moves()[0]!.path.end(), ElementPlacement.pointOf('far-left', WIDE));
});
test('pointing faces the target from where the character is at that frame', () => {
  const walkingPast = frames([{ frame: 0, changes: { moves: [{ who: 'pino', path: 'points', points: [{ x: 0.72, y: 0.76 }, { x: 0.2, y: 0.76 }] }] } }, { frame: 5, changes: { point: { character: 'pino', at: 'ball' } } }]);
  assert.deepEqual(walkingPast.at(10).pointing, [{ character: 'pino', side: -1 }]);
});

// Review round 2.
test('a hold eases into the hand even when the holder walks in the middle of it', () => {
  const caught = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }, { frame: 15, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 22, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.28, y: 0.76 }, { x: 0.1, y: 0.76 }] }] } }]);
  assert.ok(fastest(caught, 'ball', [0, lastFrame(caught)]) <= TRAVEL_CAP + SLACK);
  assert.equal(ball(caught.at(lastFrame(caught))).heldBy, 'nina');
  near(ball(caught.at(lastFrame(caught))).ground, { x: 600 + (0.1 - 0.28) * 1920, y: GRIP_AT_NINA.y });
});
test('a hold of a still prop eases it into the hand at a safe speed, from the floor or from another hand', () => {
  const picked = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }]);
  assert.ok(fastest(picked, 'ball', [0, lastFrame(picked)]) <= TRAVEL_CAP + SLACK);
  assert.equal(ball(picked.at(1)).moving, true); assert.equal(ball(picked.at(1)).heldBy, 'nina');
  near(ball(picked.at(lastFrame(picked))).ground, GRIP_AT_NINA);
  const taken = holding([{ frame: 0, changes: { hold: { character: 'pino', prop: 'ball' } } }]);
  assert.ok(fastest(taken, 'ball', [0, lastFrame(taken)]) <= TRAVEL_CAP + SLACK);
  near(ball(taken.at(lastFrame(taken))).ground, { x: 1300, y: GRIP_AT_NINA.y });
});
test('every number of a frame far outside the run is finite', () => {
  const night = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }], lights: 'off', wind: { strength: 1 } } }]);
  for (const frame of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const view = night.at(frame);
    assert.ok([view.darkness, view.wind.strength, ...view.props.flatMap(({ ground, height, open }) => [ground.x, ground.y, height, open])].every(Number.isFinite), String(frame));
  }
});

// Review round 3: a give or a throw starts at its own frame and takes over whatever moves the prop.
test('the receiver walks during a give that follows a hold from the floor', () => {
  const walk = { who: 'pino', path: 'points', points: [{ x: 0.72, y: 0.76 }, { x: 0.95, y: 0.76 }] } as const;
  const handAfterWalk = { x: 1300 + (0.95 - 0.72) * 1920, y: GRIP_AT_NINA.y };
  const sameLine = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 8, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' }, moves: [walk] } }]);
  const later = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 8, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }, { frame: 14, changes: { moves: [walk] } }]);
  for (const track of [sameLine, later]) {
    assert.ok(fastest(track, 'ball', [0, lastFrame(track)]) <= TRAVEL_CAP + SLACK);
    assert.equal(ball(track.at(lastFrame(track))).heldBy, 'pino');
    near(ball(track.at(lastFrame(track))).ground, handAfterWalk);
  }
});
test('a hold, a give and a move of the same prop before the ease ends never jump', () => {
  const busy = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 5, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }, { frame: 10, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-left' }] } }]);
  assert.ok(fastest(busy, 'ball', [0, lastFrame(busy)]) <= TRAVEL_CAP + SLACK);
  near(ball(busy.at(lastFrame(busy))).ground, ElementPlacement.pointOf('far-left', WIDE));
  assert.equal(ball(busy.at(7)).heldBy, undefined);
  assert.equal(ball(busy.at(3)).heldBy, 'nina');
});
test('a give from a giver who is walking leaves from the hand where it is', () => {
  const walk = { who: 'nina', path: 'points', points: [{ x: 0.28, y: 0.76 }, { x: 0.1, y: 0.76 }] } as const;
  const strolling = holding([{ frame: 0, changes: { moves: [walk] } }, { frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }]);
  const give = strolling.moves().find(({ who }) => who === 'ball')!;
  const nina = strolling.at(10).shifts.find(({ character }) => character === 'nina')!;
  near(give.path.start(), { x: GRIP_AT_NINA.x + nina.feet.x - 0.28 * 1920, y: GRIP_AT_NINA.y });
  assert.ok(fastest(strolling, 'ball', [0, lastFrame(strolling)]) <= TRAVEL_CAP + SLACK);
  near(ball(strolling.at(lastFrame(strolling))).ground, { x: 1300, y: GRIP_AT_NINA.y });
});
