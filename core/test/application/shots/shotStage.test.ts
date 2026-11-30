import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageContextOf } from '../../../src/application/use-cases/check/checkAnchors.ts';
import { figuresOf } from '../../../src/application/use-cases/check/coverRules.ts';
import { geometryOf, runStageOf } from '../../../src/application/use-cases/shots/shotStage.ts';
import type { ParameterValue } from '../../../src/domain/cast/Character.ts';
import type { Box } from '../../../src/domain/layout/Box.ts';
import type { StanceData } from '../../../src/domain/scenario/Stance.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { built, dialogue, PAIR, shotFacts, shotProject } from './shotFixture.ts';

/** The test rig with its head off to the facing side of its soles (x 55..85 of 100, soles at 50): a turn moves the head. */
class SideHeadRigs extends FakeRigCatalog {
  override stance(rigId: string, parameters: Readonly<Record<string, ParameterValue>> = {}): StanceData | undefined {
    const stance = super.stance(rigId, parameters);
    return rigId === 'test' && stance ? { ...stance, head: { x: 55, y: 5, width: 30, height: 30 } } : stance;
  }
}

const rectangle = (box: Box) => [box.x, box.y, box.width, box.height].map((value) => Math.round(value * 1e6) / 1e6);

test('a character turned by a pointing is framed facing the side it points to, its head mirrored about its feet', async () => {
  const facts = shotFacts(new SideHeadRigs());
  const project = shotProject(dialogue(4, PAIR, { 1: { point: { character: 'b', at: 'far-right' } } }), { audience: 'general' });
  const props = await built(project, false);
  const clock = VideoClock.of(props.totalFrames);
  const stage = runStageOf({ project, facts, clock }, SceneRuns.of(props, clock).each()[0]!);
  const frame = props.segments[1]!.start + 10;
  const spot = stage.placed.find((placed) => placed.spot.character === 'b')!.spot;
  const side = stage.sides(frame).get('b');
  assert.ok(side !== undefined && side !== spot.side, `b turns (spot side ${spot.side}, now ${side})`);
  const feet = stage.feet(frame).get('b')!;
  const [expected] = figuresOf(project, [{ ...spot, x: feet.x, y: feet.y, side }], facts.rigs);
  const framed = geometryOf(facts, stage, { frames: [frame], elements: false }).figures.find(({ id }) => id === 'b')!;
  assert.deepEqual(rectangle(framed.head), rectangle(expected!.head));
  assert.deepEqual(rectangle(framed.body), rectangle(expected!.body));
});

test('a run without stage events never moves anyone: the feet stay where they stand at its first frame', async () => {
  const lines = dialogue(6).map((line, index) => ({ ...line, ...(index % 2 === 0 ? { pose: 'point' as const } : { pose: 'wave' as const }) }));
  const project = shotProject(lines, { audience: 'general' });
  const props = await built(project, false);
  const run = SceneRuns.of(props, VideoClock.of(props.totalFrames)).each()[0]!;
  assert.deepEqual(run.track!.events, []);
  assert.ok((run.track!.poses ?? []).length > 0, 'the poses still change');
  const frames = StageFrames.of(run.track!, stageContextOf(project, run.track!.base, shotFacts()));
  const first = [...frames.feet(0)];
  assert.equal(first.length, 2);
  for (let frame = 0; frame < run.duration; frame += 3) assert.deepEqual([...frames.feet(frame)], first, `frame ${frame}`);
});
