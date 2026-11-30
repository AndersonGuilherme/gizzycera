import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSafeCut } from '../../src/domain/shot/CutPoints.ts';
import type { ShotJson } from '../../src/domain/shot/ShotType.ts';
import type { SegmentJson, VideoProps } from '../../src/domain/timeline/VideoProps.ts';
import { stageContextOf } from '../../src/application/use-cases/check/checkAnchors.ts';
import { timelineShots } from '../../src/application/use-cases/shots/timelineShots.ts';
import type { Point } from '../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../doubles/FakeRigCatalog.ts';
import { built, dialogue, PAIR, shotFacts, shotProject, type ShotTestLine } from './shots/shotFixture.ts';

const FOLLOW: ScenarioScene = { ...PAIR, camera: { type: 'follow', target: 'a' } };

const shotsOf = (props: VideoProps): ShotJson[] => props.shots ?? [];
const runStarts = (segments: readonly SegmentJson[]): number[] =>
  segments.filter((segment, index) => segment.sceneKey !== segments[index - 1]?.sceneKey).map((segment) => segment.start);

test('a project with no audience, no pacing and no shot builds the props it built before: no shots key', async () => {
  const project = shotProject(dialogue(6));
  const props = await built(project);
  assert.equal('shots' in props, false);
  assert.deepEqual(props, await built(project, false));
});

test('a general audience cuts at the TV pace: every cut is safe and each run opens on its first line', async () => {
  const props = await built(shotProject(dialogue(8), { audience: 'general' }));
  const shots = shotsOf(props);
  assert.ok(shots.length >= 6, `${shots.length} shots`);
  assert.ok(shots.every((shot) => isSafeCut(props.segments, shot.from)), JSON.stringify(shots.map((shot) => shot.from)));
  runStarts(props.segments).forEach((start) => assert.ok(shots.some((shot) => shot.from === start), `no shot at ${start}`));
  assert.equal(shots[0]!.from, props.segments[0]!.start);
});

test('a follow camera on the scene keeps one wide shot for that run', async () => {
  const shots = shotsOf(await built(shotProject(dialogue(8, FOLLOW), { audience: 'general' })));
  assert.deepEqual(shots.map(({ type }) => type), ['wide']);
});

test('a named shot on line 2 unblocks the run: it cuts at the pace again and line 2 opens on close b', async () => {
  const props = await built(shotProject(dialogue(8, FOLLOW, { 1: { shot: { type: 'close', who: 'b' } } }), { audience: 'general' }));
  const shots = shotsOf(props);
  assert.ok(shots.length >= 6, `${shots.length} shots`);
  const second = shots.find((shot) => shot.from === props.segments[1]!.start);
  assert.deepEqual({ type: second?.type, who: second?.who }, { type: 'close', who: ['b'] });
});

/** The test rig, counting the neutral hands it hands out: `stageContextOf` asks for each one of a run's figures. */
class CountingRigs extends FakeRigCatalog {
  calls = 0;

  override hand(rigId: string): Point | undefined {
    this.calls += 1;
    return super.hand(rigId);
  }
}

/** 150 lines, a new scene every 10. */
const LONG: ShotTestLine[] = Array.from({ length: 15 }, () => dialogue(10)).flat();

const ROUNDS = 30;

/**
 * The fastest time of each (ms), measured in turns once warm (the first third of the rounds only warms up): the fastest
 * round is the one the rest of the suite, running alongside, slowed the least.
 */
async function timedInTurns(builds: readonly (() => Promise<unknown>)[]): Promise<number[]> {
  const times = builds.map((): number[] => []);
  for (let turn = 0; turn < ROUNDS * builds.length; turn += 1) {
    const start = performance.now();
    await builds[turn % builds.length]!();
    times[turn % builds.length]!.push(performance.now() - start);
  }
  return times.map((each) => Math.min(...each.slice(ROUNDS / 3)));
}

test('performance: shots cost less than half the build again, and each run is planned once', async () => {
  const project = shotProject(LONG, { audience: 'general' });
  const facts = shotFacts();
  const rigs = new CountingRigs();
  const props = await built(project, shotFacts(rigs));
  const runs = runStarts(props.segments).length;
  const total = rigs.calls;
  rigs.calls = 0;
  stageContextOf(project, PAIR, shotFacts(rigs));
  assert.equal(runs, 15);
  assert.ok(rigs.calls > 0);
  assert.equal(total, runs * rigs.calls, 'one stage context (and so one StageFrames) per run');
  // A build with shots is the build without them plus `timelineShots` (BuildTimeline adds that one call): timing the
  // shots alone keeps the two builds' noise out of the difference.
  const [without, shots] = await timedInTurns([() => built(project, false), async () => timelineShots(project, props, facts)]);
  assert.ok(without + shots < 1.5 * without, `shots ${shots.toFixed(1)} ms, build without them ${without.toFixed(1)} ms`);
});
