import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdPoseAt } from '../../../src/domain/crowd/CrowdCycle.ts';
import { crowdLayout } from '../../../src/domain/crowd/CrowdLayout.ts';
import type { CrowdJson } from '../../../src/domain/crowd/CrowdPresets.ts';
import { CROWD_EASE, crowdPoseNow } from '../../../src/domain/crowd/CrowdShift.ts';
import { BackdropLayout } from '../../../src/domain/scenario/BackdropLayout.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const aspect = AspectRatio.VERTICAL;
const sad: CrowdJson = { preset: 'festival', mood: 'sad' };
const cheering: CrowdJson = { preset: 'festival', mood: 'cheering' };
const [figure] = crowdLayout(cheering, { backdrop: BackdropLayout.for(aspect), aspect, keepClear: [] });
const moment = (seconds: number, since: number) => ({ seconds, mode: 'gentle' as const, shift: { from: sad, seconds: since } });

test('the mood change eases over about 0.4 s: it starts at the old pose and ends at the new one', () => {
  assert.ok(CROWD_EASE.seconds >= 0.3 && CROWD_EASE.seconds <= 0.5);
  const before = crowdPoseAt(sad, figure!, { seconds: 5, mode: 'gentle' });
  const after = crowdPoseAt(cheering, figure!, { seconds: 5, mode: 'gentle' });
  assert.deepEqual(crowdPoseNow(cheering, figure!, moment(5, 0)), before);
  assert.deepEqual(crowdPoseNow(cheering, figure!, moment(5, CROWD_EASE.seconds)), after);
  assert.deepEqual(crowdPoseNow(cheering, figure!, moment(5, 3)), after);
});

test('half way the pose is between the two, and it moves a little each frame (no jump)', () => {
  const steps = Array.from({ length: 13 }, (_empty, frame) => crowdPoseNow(cheering, figure!, moment(5, frame / 30)).sit);
  assert.ok(steps[6]! < 1 && steps[6]! > 0);
  steps.forEach((sit, index) => assert.ok(index === 0 || sit <= steps[index - 1]!));
  const largest = Math.max(...steps.slice(1).map((sit, index) => Math.abs(sit - steps[index]!)));
  assert.ok(largest <= 0.2, `${largest}`);
});

test('no shift: the crowd is in its own mood', () => {
  assert.deepEqual(crowdPoseNow(cheering, figure!, { seconds: 1, mode: 'standard' }), crowdPoseAt(cheering, figure!, { seconds: 1, mode: 'standard' }));
});

test('a crowd that came in with the beat (nothing before) eases from its calm pose', () => {
  const calm = crowdPoseAt({ preset: 'festival' }, figure!, { seconds: 5, mode: 'gentle' });
  assert.deepEqual(crowdPoseNow(cheering, figure!, { seconds: 5, mode: 'gentle', shift: { seconds: 0 } }), calm);
});
