import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { HairStyle } from '../../../src/domain/character/hair/HairStyle.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { TouchJson } from '../../../src/domain/script/StageElements.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { HEAD as GIZZY_HEAD, UNIT as GIZZY_UNIT } from '../../../src/presentation/rigs/gizzy/measures.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { drawnAnchor, drawnHand } from '../../support/drawnReach.ts';

// Fix round 1 (Task 5) on the real rigs: the actor's head stays off the target's face, the hand travels a straight eased
// path into place under the W5 cap, a tickle shows on every rig, a floating target is reached where it floats, and
// the one touching stays in front for the whole run.
const WIDE = AspectRatio.of('16:9');
const CAP = (0.6 * 1920) / 30;
type Member = Readonly<{ id: string; rig: string; parameters: Readonly<Record<string, string>> }>;
const GIZZY = (id: string, parameters = {}): Member => ({ id, rig: 'gizzy', parameters });
const LIA = (id: string): Member => ({ id, rig: 'lia-style', parameters: {} });

function runOf(cast: readonly Member[], touch: Partial<TouchJson> = {}) {
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'right' }] };
  const spots = Placement.for(base.characters, WIDE);
  const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, cast), bodyOf: bodiesFor(spots, cast), animalBodyOf };
  const event = { frame: 0, changes: { touch: { by: 'nina', target: 'teo', kind: 'tickle' as const, ...touch } } };
  const frames = StageFrames.of({ base, events: [event], ends: [150, 300] }, context);
  const figuresAt = (frame: number) => drawnFigures(spots, frames.at(frame), { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast });
  const at = (frame: number, anchor: BodyAnchor) => {
    const figures = figuresAt(frame);
    const [nina, teo] = ['nina', 'teo'].map((id) => figures.find(({ spot }) => spot.character === id)!);
    return { hand: drawnHand(nina!), target: drawnAnchor(teo!, anchor), order: figures.map(({ spot }) => spot.character) };
  };
  return { frames, spots, cast, at };
}
const distance = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

const PAIRS = [['Gizzy–Gizzy', [GIZZY('nina'), GIZZY('teo')]], ['Gizzy–lia', [GIZZY('nina'), LIA('teo')]], ['lia–Gizzy', [LIA('nina'), GIZZY('teo')]]] as const;

for (const [label, cast] of PAIRS) {
  test(`${label}: where the walk ends, the actor's head is off the target's face`, () => {
    const { frames, spots } = runOf(cast);
    const move = frames.moves()[0]!;
    const feet = frames.feet(move.start + move.frames).get('nina')!;
    const bodies = bodiesFor(spots, cast);
    const head = bodies('nina', { pose: 'neutral', side: 1 })!.headBox;
    const right = head.x + head.width + (feet.x - spots[0]!.x);
    const face = bodies('teo', { pose: 'neutral' })!.face!;
    assert.ok(right <= face.x + 1e-6, `head ends at ${right}, face starts at ${face.x}`);
    assert.equal(frames.contacts()[0]!.anchor, 'belly');
  });

  test(`${label}: the hand eases in along the way to its target, never past it, under the W5 cap`, () => {
    const { frames, at } = runOf(cast);
    const { reached } = frames.contacts()[0]!;
    const path = Array.from({ length: 15 }, (_empty, index) => at(reached - 14 + index, 'belly'));
    const [start, end] = [path[0]!.hand, path.at(-1)!.target];
    const way = distance(start, end);
    const along = (point: Point) => ((point.x - start.x) * (end.x - start.x) + (point.y - start.y) * (end.y - start.y)) / way;
    const reach = Math.min(way, distance(start, path.at(-1)!.hand) + 1e-9);
    for (const { hand } of path) assert.ok(along(hand) <= reach + 1, `${JSON.stringify(hand)} goes past (${along(hand)} > ${reach})`);
    const steps = path.slice(1).map(({ hand }, index) => distance(hand, path[index]!.hand));
    assert.ok(Math.max(...steps) <= CAP, `fastest step ${Math.max(...steps)} px > ${CAP}`);
  });
}

for (const cast of [[LIA('nina'), GIZZY('teo')], [GIZZY('nina'), GIZZY('teo')]]) {
  test(`a tickle wiggles the hand on every rig (${cast[0]!.rig} here), at 2 Hz`, () => {
    const { frames, at } = runOf(cast);
    const { reached } = frames.contacts()[0]!;
    const hands = Array.from({ length: 31 }, (_empty, index) => at(reached + index, 'belly').hand);
    const spread = Math.max(...hands.map((hand) => Math.max(...hands.map((other) => distance(hand, other)))));
    assert.ok(spread >= 6, `${cast[0]!.rig}: the hand moves only ${spread} px`);
    for (const index of [0, 4, 9]) assert.ok(distance(hands[index]!, hands[index + 15]!) < 1.5, `${cast[0]!.rig}: not a 15-frame period at +${index}`);
  });
}

test('a floating ghost is reached where it floats, its bob followed', () => {
  const { frames, at } = runOf([GIZZY('nina'), GIZZY('teo', { species: 'ghost' })], { kind: 'touch', at: 'belly' });
  const { reached } = frames.contacts()[0]!;
  for (const frame of [reached, reached + 20, reached + 50]) {
    const { hand, target } = at(frame, 'belly');
    assert.ok(distance(hand, target) < 1, `frame ${frame}: hand ${JSON.stringify(hand)} vs belly ${JSON.stringify(target)}`);
  }
});

test('the one touching is drawn over the other for the whole run: no flip when the touch ends', () => {
  const { at } = runOf([GIZZY('nina'), GIZZY('teo')]);
  for (const frame of [0, 100, 150 + 11, 150 + 12, 280]) assert.deepEqual(at(frame, 'belly').order, ['teo', 'nina'], `frame ${frame}`);
});

// Fix round 2: the hair counts. Nina's long ponytail hangs out past her head; at the stand point no strand of it may lie
// on Fofo's face (the drawn ponytail is measured here straight from its outline).
const NINA = GIZZY('nina', { hair: 'ponytail', headShape: 'oval' });
const FOFO = GIZZY('teo', { species: 'werewolf', hair: 'curly', headShape: 'round' });

for (const [label, target] of [['Fofo', FOFO], ['a lia-style', LIA('teo')]] as const) {
  test(`Nina's ponytail stays off ${label}'s face where her walk ends`, () => {
    const { frames, spots, cast } = runOf([NINA, target]);
    const move = frames.moves()[0]!;
    const shift = frames.feet(move.start + move.frames).get('nina')!.x - spots[0]!.x;
    const nina = { ...spots[0]!, x: spots[0]!.x + shift, side: 1 as const };
    const strands = HairStyle.parts('ponytail', 'oval').flatMap((part) => part.outline.points(4))
      .map((point) => Stance.of(gizzyDefinition.stance).pointFor(nina, { x: GIZZY_HEAD.x + point.x * GIZZY_UNIT, y: GIZZY_HEAD.y + point.y * GIZZY_UNIT }));
    const face = bodiesFor(spots, cast)('teo', { pose: 'neutral' })!.face!;
    const rightmost = Math.max(...strands.map(({ x }) => x));
    assert.ok(rightmost <= face.x, `the ponytail reaches ${rightmost}, the face starts at ${face.x}`);
  });
}

test('a long way in (a ponytailed Nina standing clear of a floating ghost) eases in over more frames, under the W5 cap', () => {
  const { frames, at } = runOf([NINA, GIZZY('teo', { species: 'ghost' })], { kind: 'touch', at: 'belly' });
  const { reached, rise } = frames.contacts()[0]!;
  assert.ok(rise !== undefined && rise > 12, `rise ${rise}`);
  const path = Array.from({ length: rise + 3 }, (_empty, index) => at(reached - rise - 2 + index, 'belly').hand);
  const steps = path.slice(1).map((hand, index) => distance(hand, path[index]!));
  assert.ok(Math.max(...steps) <= CAP, `fastest step ${Math.max(...steps)} px > ${CAP}`);
});
