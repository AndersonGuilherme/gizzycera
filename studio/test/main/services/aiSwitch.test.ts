import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageAiSwitched, requireAi } from '../../../src/main/services/aiSwitch.ts';
import { ALL_AI_ON, type AiUse, type Settings } from '../../../src/shared/settings.ts';
import { FakeMediaCore } from '../../doubles/mediaFakes.ts';

const settingsWith = (aiUse: AiUse) => async () => ({ aiUse }) as Settings;

test('a task turned off is refused with a way to Settings; on, it goes on', async () => {
  await requireAi(settingsWith(ALL_AI_ON), 'text')();
  await assert.rejects(requireAi(settingsWith({ ...ALL_AI_ON, text: false }), 'text')(), { code: 'needs-setup', message: /IA para textos está desligada/ });
  await assert.rejects(requireAi(settingsWith({ ...ALL_AI_ON, image: false }), 'image')(), { code: 'needs-setup', message: /IA para imagens está desligada/ });
});

test('with the image AI off its cost and its image are refused before core is called; the rest of core goes through', async () => {
  const core = new FakeMediaCore();
  const off = imageAiSwitched(core, requireAi(settingsWith({ ...ALL_AI_ON, image: false }), 'image'));
  const job = { lineId: '1', force: false, provider: 'openai' as const };
  await assert.rejects(off.imageCost('/p', job), { code: 'needs-setup' });
  await assert.rejects(off.generateImage('/p', job), { code: 'needs-setup' });
  assert.equal(core.imageJobs.length, 0);
  assert.equal((await off.catalog()).qwenVoices.length, 2);
  const on = imageAiSwitched(core, requireAi(settingsWith(ALL_AI_ON), 'image'));
  await on.generateImage('/p', job);
  assert.equal(core.imageJobs.length, 1);
});
