import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { Postures, type PoseChange } from '../../../src/domain/stage/Postures.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageChanges } from '../../../src/domain/script/StageElements.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { FigureBody } from '../../../src/domain/stage/contactReach.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Property: whatever a script does to a prop (throws, gives, holds of moving and still props, moves, falls, walks and
// exits, in both motion modes), it never steps faster than the §7 cap of the flight drawing it.
const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const CHARACTERS = [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }] as const;
const ON_FLOOR: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [...CHARACTERS], props: [{ prop: 'ball', position: 'center' }] };
const IN_HAND: ScenarioScene = { ...ON_FLOOR, props: [{ prop: 'ball', at: { of: 'nina', anchor: 'hand' } }] };
const CASES = 300;
const SLACK = 1e-6;
const CAPS = { travel: 0.6, throw: 1.0 } as const;

/** A seeded Park–Miller generator: the same scripts on every run. */
function generator(seed: number) {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;
  return { next, pick };
}

type Random = ReturnType<typeof generator>;
const walkOf = (random: Random, who: string): StageChanges => ({ moves: [{ who, path: 'points', easing: random.pick(['smooth', 'soft'] as const), points: [{ x: random.next(), y: 0.76 }, { x: random.next(), y: 0.76 }] }] });
const ballMove = (random: Random): StageChanges => ({
  moves: [{ who: 'ball', path: random.pick(['arc', 'points', 'fall', 'bounce', 'exit-right'] as const), to: random.pick(['far-left', 'far-right', 'center', 'left', 'pino', 'nina']), points: [{ x: random.next(), y: 0.5 + random.next() * 0.3 }, { x: random.next(), y: 0.76 }] }],
});

type Pair = readonly ['nina' | 'pino', 'nina' | 'pino'];
// Each kind of change with the share of scripts' events it makes up (they add up to 1).
const CHANGES: readonly (readonly [number, (random: Random, [one, other]: Pair) => StageChanges])[] = [
  [0.18, (random, [one, other]) => ({ throw: { character: one, prop: 'ball', to: random.pick([other, 'far-left', 'far-right']) } })],
  [0.16, (_random, [one, other]) => ({ give: { from: one, to: other, prop: 'ball' } })],
  [0.16, (_random, [one]) => ({ hold: { character: one, prop: 'ball' } })],
  [0.16, (random, [one]) => walkOf(random, one)],
  [0.16, (random) => ballMove(random)],
  [0.1, (random, [one, other]) => ({ give: { from: one, to: other, prop: 'ball' }, ...walkOf(random, other) })],
  [0.08, (random, [one]) => ({ moves: [{ who: one, path: random.pick(['exit-left', 'exit-right'] as const) }] })],
];

function changeOf(random: Random): StageChanges {
  const pair = random.pick([['nina', 'pino'], ['pino', 'nina']] as const);
  let roll = random.next();
  const found = CHANGES.find(([share]) => (roll -= share) < 0) ?? CHANGES.at(-1)!;
  return found[1](random, pair);
}

function scriptOf(random: Random): { base: ScenarioScene; events: StageEventJson[]; motion: MotionMode } {
  let frame = 0;
  const events = Array.from({ length: 6 }, () => {
    frame += 1 + Math.floor(random.next() * 25);
    return { frame, changes: changeOf(random) };
  });
  return { base: random.next() < 0.5 ? ON_FLOOR : IN_HAND, events, motion: random.next() < 0.3 ? 'gentle' : 'standard' };
}

/** The fastest step of the ball over its cap: the cap of the move drawing it over that step (resting or held: travel). */
function worstShare(track: StageFrames, motion: MotionMode): number {
  const moves = track.moves().filter(({ who }) => who === 'ball');
  const until = Math.max(0, ...track.moves().map(({ start, frames }) => start + frames)) + 5;
  const share = motion === 'gentle' ? 0.5 : 1;
  const grounds = Array.from({ length: until + 1 }, (_empty, frame) => track.at(frame).props.find(({ id }) => id === 'ball')?.ground);
  return Math.max(0, ...grounds.slice(1).map((now, index) => {
    const before = grounds[index];
    if (!before || !now) return 0;
    const drawing = moves.filter(({ start }) => start <= index).at(-1);
    const kind = drawing !== undefined && index < drawing.start + drawing.frames ? drawing.kind : 'travel';
    const perSecond = (Math.hypot(now.x - before.x, now.y - before.y) * 30) / WIDE.width();
    return perSecond / (CAPS[kind] * share);
  }));
}

test(`${CASES} random scripts never move a prop faster than its cap`, () => {
  const random = generator(7);
  const failures = Array.from({ length: CASES }, () => scriptOf(random)).flatMap((script) => {
    const context: StageContext = { aspect: WIDE, motion: script.motion, facts: new FakeSceneLibrary(), anchorOf: HANDS };
    const worst = worstShare(StageFrames.of({ base: script.base, events: script.events }, context), script.motion);
    return worst > 1 + SLACK ? [{ worst, ...script }] : [];
  });
  assert.deepEqual(failures.slice(0, 2), [], `${failures.length} of ${CASES} scripts step faster than their cap`);
});

// Fix round 1 (Task 10): the same scripts while the characters change pose and point, with hands that move with the
// pose. A steady hold snaps with its pose (as the rig's hand does), so only what is in flight is held to its cap.
const REACH = { neutral: { x: 60, y: -260 }, celebrate: { x: 90, y: -620 }, think: { x: 20, y: -470 }, explain: { x: 140, y: -380 }, raise: { x: 80, y: -500 }, point: { x: 200, y: -430 } } as const;
const POSED_HANDS: AnchorResolver = (character, _anchor, posture) => {
  const hand = HANDS(character, 'hand', posture);
  const reach = REACH[posture.pose as keyof typeof REACH] ?? REACH.neutral;
  const side = posture.side ?? (character === 'nina' ? 1 : -1);
  return hand && { x: hand.x + (reach.x - 60) * side, y: hand.y + reach.y + 260 };
};
const POSES = Object.keys(REACH).filter((pose) => pose !== 'point') as (keyof typeof REACH)[];

function posesOf(random: Random): PoseChange[] {
  return (['nina', 'pino'] as const).flatMap((character) =>
    Array.from({ length: Math.floor(random.next() * 6) }, () => ({ frame: Math.floor(random.next() * 160), character, pose: random.pick(POSES) })));
}

const pointOf = (random: Random): StageChanges => ({ point: { character: random.pick(['nina', 'pino'] as const), at: random.pick(['far-left', 'far-right', 'ball', 'nina', 'pino']) } });

/**
 * The fastest step of the ball over its cap while one of its moves draws it: every step inside a move, and the landing
 * step too unless a posture changes on the landing frame (then the hand it lands in moves with the pose, allowed).
 */
function worstFlightShare(track: StageFrames, motion: MotionMode, poses: readonly PoseChange[]): number {
  const postures = Postures.of(poses);
  const postureKey = (frame: number) => ['nina', 'pino'].map((character) => {
    const pointing = track.at(frame).pointing.find((shown) => shown.character === character);
    return pointing === undefined ? postures.at(character, frame).pose : `point${pointing.side}`;
  }).join();
  const moves = track.moves().filter(({ who }) => who === 'ball');
  const until = Math.max(0, ...moves.map(({ start, frames }) => start + frames));
  const share = motion === 'gentle' ? 0.5 : 1;
  const grounds = Array.from({ length: until + 1 }, (_empty, frame) => track.at(frame).props.find(({ id }) => id === 'ball')?.ground);
  const flightAt = (index: number) => {
    const drawing = moves.filter(({ start }) => start <= index).at(-1);
    const end = drawing === undefined ? 0 : drawing.start + drawing.frames;
    const landingTurn = index + 1 === end && postureKey(index) !== postureKey(index + 1);
    return drawing === undefined || index + 1 > end || landingTurn ? undefined : drawing;
  };
  return Math.max(0, ...grounds.slice(1).map((now, index) => {
    const [before, drawing] = [grounds[index], flightAt(index)];
    if (!before || !now || drawing === undefined) return 0;
    const perSecond = (Math.hypot(now.x - before.x, now.y - before.y) * 30) / WIDE.width();
    return perSecond / (CAPS[drawing.kind] * share);
  }));
}

test(`${CASES} random scripts with poses and pointing never move a prop in flight faster than its cap`, () => {
  const random = generator(11);
  const failures = Array.from({ length: CASES }, () => {
    const script = scriptOf(random);
    const events = script.events.map((event) => (random.next() < 0.2 ? { ...event, changes: { ...event.changes, ...pointOf(random) } } : event));
    return { ...script, events, poses: posesOf(random) };
  }).flatMap((script) => {
    const context: StageContext = { aspect: WIDE, motion: script.motion, facts: new FakeSceneLibrary(), anchorOf: POSED_HANDS };
    const worst = worstFlightShare(StageFrames.of({ base: script.base, events: script.events, poses: script.poses }, context), script.motion, script.poses);
    return worst > 1 + SLACK ? [{ worst, ...script }] : [];
  });
  assert.deepEqual(failures.slice(0, 1), [], `${failures.length} of ${CASES} scripts step faster than their cap in flight`);
});

// A5 (final review): the same kinds of scripts in both aspects, the characters walking, falling and leaving too, and
// every element judged: the ball and each character's feet (on its base spot when nothing shifts it). In 9:16 the
// character behind stands lifted: a walk or a fall ends there, not on the ground under it.
const TALL = AspectRatio.of('9:16');
const TALL_HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 330, y: 1150 } : character === 'pino' ? { x: 750, y: 1150 } : undefined);
const fallOf = (random: Random, who: string): StageChanges => ({ moves: [{ who, path: 'fall' }, ...(random.next() < 0.5 ? [] : walkOf(random, who).moves!)] });

function figuresChange(random: Random): StageChanges {
  const one = random.pick(['nina', 'pino'] as const);
  return random.next() < 0.3 ? fallOf(random, one) : changeOf(random);
}

/** Where `who` is drawn at each frame: the ball's ground, or a character's feet. */
function drawnOf(track: StageFrames, base: ScenarioScene, { who, until, aspect }: { who: string; until: number; aspect: AspectRatio }): ({ x: number; y: number } | undefined)[] {
  const spot = Placement.for(base.characters, aspect).find(({ character }) => character === who);
  return Array.from({ length: until + 1 }, (_empty, frame) => {
    const view = track.at(frame);
    if (who === 'ball') return view.props.find(({ id }) => id === 'ball')?.ground;
    return view.shifts.find(({ character }) => character === who)?.feet ?? (spot && { x: spot.x, y: spot.y });
  });
}

function worstOfAll(track: StageFrames, script: { base: ScenarioScene; motion: MotionMode }, aspect: AspectRatio): number {
  const until = Math.max(0, ...track.moves().map(({ start, frames }) => start + frames)) + 5;
  const share = script.motion === 'gentle' ? 0.5 : 1;
  return Math.max(0, ...['ball', 'nina', 'pino'].flatMap((who) => {
    const moves = track.moves().filter((move) => move.who === who);
    const points = drawnOf(track, script.base, { who, until, aspect });
    return points.slice(1).map((now, index) => {
      const before = points[index];
      if (!before || !now) return 0;
      const drawing = moves.filter(({ start }) => start <= index).at(-1);
      const kind = drawing !== undefined && index < drawing.start + drawing.frames ? drawing.kind : 'travel';
      return (Math.hypot(now.x - before.x, now.y - before.y) * 30) / aspect.width() / (CAPS[kind] * share);
    });
  }));
}

test(`${CASES} random scripts in 16:9 and 9:16 never move a prop or a character faster than its cap`, () => {
  const random = generator(13);
  const failures = Array.from({ length: CASES }, () => {
    const script = scriptOf(random);
    const events = script.events.map((event) => ({ ...event, changes: figuresChange(random) }));
    return { ...script, events, aspect: random.next() < 0.5 ? WIDE : TALL };
  }).flatMap((script) => {
    const context: StageContext = { aspect: script.aspect, motion: script.motion, facts: new FakeSceneLibrary(), anchorOf: script.aspect === WIDE ? HANDS : TALL_HANDS };
    const worst = worstOfAll(StageFrames.of({ base: script.base, events: script.events }, context), script, script.aspect);
    return worst > 1 + SLACK ? [{ worst, ...script, aspect: script.aspect === WIDE ? '16:9' : '9:16' }] : [];
  });
  assert.deepEqual(failures.slice(0, 1), [], `${failures.length} of ${CASES} scripts step faster than their cap`);
});

// Task 5: a run with no contact fields is drawn as before: giving the stage the bodies changes nothing, and nobody reaches.
test(`${CASES} random scripts without contacts give the same views with bodies, and no reaches`, () => {
  const random = generator(17);
  const body = (): FigureBody => ({ rig: 'fake', anchor: () => ({ x: 900, y: 400 }), arms: { left: { shoulder: { x: 0, y: 0 }, length: 1 }, right: { shoulder: { x: 0, y: 0 }, length: 1 } }, width: 1, height: 1, head: 1, headBox: { x: 0, y: 0, width: 1, height: 1 }, skull: { x: 0, y: 0, width: 1, height: 1 }, fullHead: { x: 0, y: 0, width: 1, height: 1 } });
  const failures = Array.from({ length: CASES / 3 }, () => scriptOf(random)).flatMap((script) => {
    const context: StageContext = { aspect: WIDE, motion: script.motion, facts: new FakeSceneLibrary(), anchorOf: HANDS };
    const [plain, bodied] = [StageFrames.of({ base: script.base, events: script.events }, context), StageFrames.of({ base: script.base, events: script.events }, { ...context, bodyOf: body })];
    const frames = Array.from({ length: 40 }, (_empty, index) => index * 5);
    const differs = frames.some((frame) => JSON.stringify(plain.at(frame)) !== JSON.stringify(bodied.at(frame)) || plain.at(frame).reaches.length > 0 || plain.at(frame).fronts.length > 0 || plain.at(frame).responses.length > 0);
    return differs || plain.contacts().length > 0 ? [script] : [];
  });
  assert.deepEqual(failures.slice(0, 1), []);
});
