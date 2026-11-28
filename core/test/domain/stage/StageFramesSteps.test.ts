import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// The final review's jumps (A1–A3): each element drawn by the stage steps at most the §7 travel cap between two frames
// (0.6 frame widths per second; a throw 1.0) — no snap at the start or at the end of a move.
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const contextOf = (ratio: '16:9' | '9:16'): StageContext => ({ aspect: AspectRatio.of(ratio), motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS });
const TWO = [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }] as const;
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [...TWO], props: [{ prop: 'ball', at: { of: 'nina', anchor: 'hand' } }] };
const CAP = { travel: 0.6, throw: 1.0 } as const;
const FRAMES = 240;

/** Where `who` is drawn at each frame: a prop's ground, or a character's feet (its base spot when nothing shifts it). */
function pointsOf(track: StageFrames, base: ScenarioScene, [who, ratio]: readonly [string, '16:9' | '9:16']): (Point | undefined)[] {
  const spot = Placement.for(base.characters, AspectRatio.of(ratio)).find(({ character }) => character === who);
  return Array.from({ length: FRAMES }, (_empty, frame) => {
    const view = track.at(frame);
    const prop = view.props.find(({ id }) => id === who)?.ground;
    return prop ?? view.shifts.find(({ character }) => character === who)?.feet ?? (spot && { x: spot.x, y: spot.y });
  });
}

/** The fastest step of `who` over the cap of the move drawing it (travel when none does). */
function worstShare(track: StageFrames, base: ScenarioScene, [who, ratio = '16:9']: readonly [string, ('16:9' | '9:16')?]): number {
  const width = AspectRatio.of(ratio).width();
  const moves = track.moves().filter((move) => move.who === who);
  const points = pointsOf(track, base, [who, ratio]);
  return Math.max(0, ...points.slice(1).map((now, index) => {
    const before = points[index];
    if (!before || !now) return 0;
    const drawing = moves.filter(({ start }) => start <= index).at(-1);
    const kind = drawing !== undefined && index < drawing.start + drawing.frames ? drawing.kind : 'travel';
    return (Math.hypot(now.x - before.x, now.y - before.y) * 30) / width / CAP[kind];
  }));
}

const track = (events: StageEventJson[], ratio: '16:9' | '9:16' = '16:9', base = BASE) => StageFrames.of({ base, events }, contextOf(ratio));
const SAFE = 1 + 1e-6;

test('A1: a prop given to a character still waiting to walk in flies toward it off screen, with no jump', () => {
  const given = track([{ frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }, { frame: 60, changes: { moves: [{ who: 'pino', path: 'enter-right' }] } }]);
  assert.ok(worstShare(given, BASE, ['ball']) <= SAFE, `ball steps ${worstShare(given, BASE, ['ball']).toFixed(2)}× its cap`);
  const thrown = track([{ frame: 10, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } }, { frame: 30, changes: { moves: [{ who: 'pino', path: 'enter-right' }] } }]);
  assert.ok(worstShare(thrown, BASE, ['ball']) <= SAFE, `thrown ball steps ${worstShare(thrown, BASE, ['ball']).toFixed(2)}× its cap`);
});

test('A2: in 9:16 the character behind ends a walk along points, or a fall, where it then stands (its lifted spot)', () => {
  const walked = track([{ frame: 0, changes: { moves: [{ who: 'pino', path: 'points', points: [{ x: 0.6, y: 0.8 }, { x: 0.3, y: 0.8 }] }] } }], '9:16');
  assert.ok(worstShare(walked, BASE, ['pino', '9:16']) <= SAFE, `pino steps ${worstShare(walked, BASE, ['pino', '9:16']).toFixed(2)}× its cap`);
  const floating: ScenarioScene = { ...BASE, characters: [TWO[0], { character: 'pino', position: { x: 0.6, y: 0.5 } }] };
  const fallen = track([{ frame: 0, changes: { moves: [{ who: 'pino', path: 'fall' }] } }], '9:16', floating);
  assert.ok(worstShare(fallen, floating, ['pino', '9:16']) <= SAFE, `pino falls ${worstShare(fallen, floating, ['pino', '9:16']).toFixed(2)}× its cap`);
});

test('A3: a character walk cut by a later move ends where the character then stands', () => {
  const cut = track([
    { frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.2, y: 0.6 }, { x: 0.9, y: 0.6 }] }] } },
    { frame: 20, changes: { moves: [{ who: 'nina', path: 'fall' }] } },
  ]);
  assert.ok(worstShare(cut, BASE, ['nina']) <= SAFE, `nina steps ${worstShare(cut, BASE, ['nina']).toFixed(2)}× its cap`);
});

test('a held prop that exits on its own is drawn once while it flies, and not again in the hand of its holder walking on', () => {
  const left = track([
    { frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.25, y: 0.76 }, { x: 0.05, y: 0.76 }, { x: 0.95, y: 0.76 }] }] } },
    { frame: 5, changes: { moves: [{ who: 'ball', path: 'exit-left' }] } },
  ]);
  const exit = left.moves().find(({ who }) => who === 'ball')!;
  assert.equal(left.at(exit.start + 2).props.length, 1);
  assert.deepEqual(left.at(exit.start + exit.frames + 1).props, []);
  assert.ok(left.moves().some(({ who, start, frames }) => who === 'nina' && start + frames > exit.start + exit.frames + 1), 'nina still walks after the ball has left');
});

test('a fly-across asked later in the run starts where the element is drawn; at the run start it comes in from the edge', () => {
  const later = track([{ frame: 30, changes: { moves: [{ who: 'ball', path: 'fly-across' }] } }], '16:9', { ...BASE, props: [{ prop: 'ball', position: { x: 0.7, y: 0.4 } }] });
  assert.ok(worstShare(later, BASE, ['ball']) <= SAFE, `ball steps ${worstShare(later, BASE, ['ball']).toFixed(2)}× its cap`);
  const opening = track([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'fly-across' }] } }], '16:9', { ...BASE, props: [{ prop: 'ball', position: { x: 0.7, y: 0.4 } }] });
  assert.ok(opening.at(0).props[0]!.ground.x > 1920, 'it flies in from off screen');
});
