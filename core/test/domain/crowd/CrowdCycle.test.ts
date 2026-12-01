import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdPoseAt, type CrowdPose } from '../../../src/domain/crowd/CrowdCycle.ts';
import { crowdLayout } from '../../../src/domain/crowd/CrowdLayout.ts';
import { CROWD_LIMITS, CROWD_MOODS, CROWD_PRESETS, type CrowdJson } from '../../../src/domain/crowd/CrowdPresets.ts';
import { GAIT_LIMITS } from '../../../src/domain/character/gait/Gait.ts';
import { BackdropLayout } from '../../../src/domain/scenario/BackdropLayout.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const aspect = AspectRatio.HORIZONTAL;
const figuresOf = (crowd: CrowdJson) => crowdLayout({ density: 1, ...crowd }, { backdrop: BackdropLayout.for(aspect), aspect, keepClear: [] });
const MOODS = [undefined, ...CROWD_MOODS];
const SAMPLES = Array.from({ length: 61 }, (_empty, index) => index / 30);
const FIELDS = ['headTilt', 'headDown', 'bodyY', 'arms', 'clap', 'point', 'sit', 'smile'] as const;
const EVERY = CROWD_PRESETS.flatMap((preset) => MOODS.map((mood) => ({ preset, mood })));

// How often a value swings around its mean: each crossing is half a cycle.
function crossings(values: readonly number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const signs = values.map((value) => Math.sign(Math.round((value - mean) * 1e6)));
  const moving = signs.filter((sign) => sign !== 0);
  return moving.filter((sign, index) => index > 0 && sign !== moving[index - 1]).length;
}

test('every preset and mood cycles at or under the crowd limit of 1 Hz (well under the 2 Hz motion limit)', () => {
  assert.ok(CROWD_LIMITS.hertz <= GAIT_LIMITS.hertz);
  const cases = EVERY.flatMap((crowd) => figuresOf(crowd).slice(0, 4).flatMap((figure) => FIELDS.map((field) => ({ crowd, figure, field }))));
  for (const { crowd, figure, field } of cases) {
    const values = SAMPLES.map((seconds) => crowdPoseAt(crowd, figure, { seconds, mode: 'standard' })[field]);
    const swings = crossings(values);
    assert.ok(swings <= 2 * CROWD_LIMITS.hertz * 2 + 1, `${crowd.preset}/${crowd.mood ?? '-'} ${field}: ${swings} crossings in 2 s`);
  }
});

test('in gentle motion every pose is the still rest pose of its mood', () => {
  for (const crowd of EVERY) {
    const [figure] = figuresOf(crowd);
    const rest = crowdPoseAt(crowd, figure!, { seconds: 0, mode: 'gentle' });
    assert.ok(SAMPLES.every((seconds) => JSON.stringify(crowdPoseAt(crowd, figure!, { seconds, mode: 'gentle' })) === JSON.stringify(rest)));
  }
});

test('the figures are out of step: their seeds shift their cycles', () => {
  const [one, two] = figuresOf({ preset: 'festival', mood: 'cheering' });
  const at = (figure: typeof one) => crowdPoseAt({ preset: 'festival', mood: 'cheering' }, figure!, { seconds: 0.3, mode: 'standard' });
  assert.notDeepEqual(at(one), at(two));
});

const average = (poses: readonly CrowdPose[], field: (typeof FIELDS)[number]) => poses.reduce((sum, pose) => sum + pose[field], 0) / poses.length;
const posesOf = (crowd: CrowdJson) => figuresOf(crowd).flatMap((figure) => SAMPLES.map((seconds) => crowdPoseAt(crowd, figure, { seconds, mode: 'standard' })));

test('sad: the festival crowd sits on the grass with heads down and a frown', () => {
  const poses = posesOf({ preset: 'festival', mood: 'sad' });
  assert.ok(poses.every((pose) => pose.sit === 1 && pose.headDown > 0.5 && pose.smile < 0 && pose.bodyY === 0 && pose.arms < 0.3));
});

test('cheering: the festival crowd stands and jumps with arms up, some pointing at the sky, looking up', () => {
  const poses = posesOf({ preset: 'festival', mood: 'cheering' });
  assert.ok(poses.every((pose) => pose.sit === 0 && pose.arms > 0.7 && pose.smile > 0.5 && pose.headDown < 0));
  assert.ok(poses.some((pose) => pose.bodyY > 0), 'somebody jumps');
  assert.ok(poses.some((pose) => pose.point === 1) && poses.some((pose) => pose.point === 0), 'some point, some cheer');
});

test('without a mood the festival stands calmly; the calm mood is the same', () => {
  const plain = posesOf({ preset: 'festival' });
  assert.deepEqual(posesOf({ preset: 'festival', mood: 'calm' }), plain);
  assert.ok(plain.every((pose) => pose.sit === 0 && pose.bodyY === 0) && average(plain, 'arms') < 0.3);
});

test('a seated crowd stays seated when it cheers (it bounces in its seat but never leaves it)', () => {
  const poses = posesOf({ preset: 'audience', mood: 'cheering' });
  assert.ok(poses.every((pose) => pose.sit === 1 && pose.arms > 0.7 && pose.bodyY <= 0.03));
});
