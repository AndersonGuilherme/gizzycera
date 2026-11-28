import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageChanges } from '../../../src/domain/script/StageElements.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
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
