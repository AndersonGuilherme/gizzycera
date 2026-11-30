import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Project, type ProjectProfile } from '../../../src/domain/project/Project.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const profile: ProjectProfile = { title: 'Cupons', format: 'lesson', language: Language.PORTUGUESE, aspect: AspectRatio.HORIZONTAL, voice: { provider: 'qwen' } };
const projectWith = (extra: Partial<ProjectProfile>) => Project.of({ ...profile, ...extra }, { cast: Cast.of([]), script: Script.of(['Abertura'], Lines.of([])), warnings: [] });

test('the pacing is calm without a declared pacing or an audience', () => {
  assert.equal(projectWith({}).pacing(), 'calm');
});

test('the pacing defaults from the audience', () => {
  assert.equal(projectWith({ audience: 'general' }).pacing(), 'tv');
  assert.equal(projectWith({ audience: 'kids' }).pacing(), 'lively');
});

test('a declared pacing wins over the audience', () => {
  assert.equal(projectWith({ audience: 'general', pacing: 'calm' }).pacing(), 'calm');
});
