import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdLayout } from '../../../src/domain/crowd/CrowdLayout.ts';
import type { CrowdJson } from '../../../src/domain/crowd/CrowdPresets.ts';
import { BackdropLayout } from '../../../src/domain/scenario/BackdropLayout.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { Beats } from '../../../src/domain/timeline/Beats.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const SAD: CrowdJson = { preset: 'festival', mood: 'sad', density: 0.7, seed: 'pipas' };
const FESTIVAL: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [], crowd: SAD, hud: { fields: [{ label: 'VENTO', value: '0' }] } };
const crowdAfter = (changes: Readonly<Record<string, unknown>>) => {
  const scene = Beats.fromJson([{ frame: 10, changes }]).appliedUntil(FESTIVAL, 20) as ScenarioScene;
  return scene.crowd;
};

test('a beat with only the mood keeps the preset, the density and the seed (it merges into the crowd)', () => {
  assert.deepEqual(crowdAfter({ crowd: { mood: 'cheering' } }), { ...SAD, mood: 'cheering' });
});

test('the same layout before and after a mood-only beat: nobody moves', () => {
  const place = { backdrop: BackdropLayout.for(AspectRatio.HORIZONTAL), aspect: AspectRatio.HORIZONTAL, keepClear: [] };
  assert.deepEqual(crowdLayout(crowdAfter({ crowd: { mood: 'cheering' } })!, place), crowdLayout(SAD, place));
});

test('a full crowd (with its preset) replaces the crowd exactly as before', () => {
  assert.deepEqual(crowdAfter({ crowd: { preset: 'festival', mood: 'cheering' } }), { preset: 'festival', mood: 'cheering' });
  assert.deepEqual(crowdAfter({ crowd: { preset: 'street' } }), { preset: 'street' });
});

test('two mood beats in a row merge one after the other; other fields still replace', () => {
  const scene = Beats.fromJson([
    { frame: 5, changes: { crowd: { mood: 'cheering' } } }, { frame: 8, changes: { crowd: { density: 1 }, hud: { fields: [] } } },
  ]).appliedUntil(FESTIVAL, 20) as ScenarioScene;
  assert.deepEqual(scene.crowd, { ...SAD, mood: 'cheering', density: 1 });
  assert.deepEqual(scene.hud, { fields: [] });
});

test('a mood-only beat on a scene without a crowd leaves a crowd without a preset (the check warns, the stage draws nobody)', () => {
  const plain = { ...FESTIVAL, crowd: undefined };
  const scene = Beats.fromJson([{ frame: 1, changes: { crowd: { mood: 'sad' } } }]).appliedUntil(plain, 5) as ScenarioScene;
  assert.deepEqual(scene.crowd, { mood: 'sad' });
});
