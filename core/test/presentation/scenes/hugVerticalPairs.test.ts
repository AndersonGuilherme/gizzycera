import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ArmSide } from '../../../src/domain/character/BodyAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { drawnHand } from '../../support/drawnReach.ts';

// Final review (W5): a 9:16 hug keeps every hand of both partners under the travel cap of the narrow frame, on the
// pairings with a lia-style body too (`HUG_PEAK` was measured on two Gizzy rigs).
const TALL = AspectRatio.of('9:16');
const CAP = (0.6 * 1080) / 30;
const PAIRINGS = {
  'lia–lia': [{ id: 'lia', rig: 'lia-style', parameters: {} }, { id: 'bia', rig: 'lia-style', parameters: { hair: 'short' } }],
  'Gizzy–lia': [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'lia', rig: 'lia-style', parameters: {} }],
  'lia–Gizzy': [{ id: 'lia', rig: 'lia-style', parameters: {} }, { id: 'nina', rig: 'gizzy', parameters: {} }],
} as const;
const ARMS: readonly ArmSide[] = ['left', 'right'];
const distance = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

function handsOf(cast: readonly Readonly<{ id: string; rig: string; parameters: Readonly<Record<string, string>> }>[]) {
  const [first, second] = [cast[0]!.id, cast[1]!.id];
  const characters = [{ character: first, position: 'left' as const }, { character: second, position: 'right' as const }];
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters, together: [[first, second]] };
  const spots = Placement.for(base.characters, TALL, base.together);
  const context = { aspect: TALL, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, cast), bodyOf: bodiesFor(spots, cast), animalBodyOf };
  const frames = StageFrames.of({ base, events: [{ frame: 0, changes: { hug: { between: [first, second] } } }], ends: [150, 300] }, context);
  return (frame: number) => {
    const figures = drawnFigures(spots, frames.at(frame), { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast });
    return figures.flatMap((figure) => ARMS.map((arm) => ({ who: `${figure.spot.character} ${arm}`, hand: drawnHand(figure, arm) })));
  };
}

for (const [label, cast] of Object.entries(PAIRINGS)) {
  test(`9:16 ${label} hug: every hand of both moves under the W5 cap, into the hug and out of it`, () => {
    const handsAt = handsOf(cast);
    const path = Array.from({ length: 200 }, (_empty, frame) => handsAt(frame));
    const steps = path.slice(1).flatMap((hands, index) => hands.map(({ who, hand }, at) => ({ who, frame: index + 1, step: distance(hand, path[index]![at]!.hand) })));
    const fastest = steps.reduce((most, step) => (step.step > most.step ? step : most));
    assert.ok(fastest.step <= CAP, `fastest step ${fastest.step.toFixed(1)} px (${fastest.who} at ${fastest.frame}) > ${CAP}`);
    assert.ok(steps.some(({ step }) => step > 1), 'the hug moves the hands');
  });
}
