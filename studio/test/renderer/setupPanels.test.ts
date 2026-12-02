import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importComponent } from '../doubles/renderComponent.ts';
import { translator } from '../../src/shared/i18n/translate.ts';
import type { Setup } from '../../src/renderer/state/SetupContext.ts';

type PanelsModule = typeof import('../../src/renderer/components/setup/panels.ts');
const panelsPath = new URL('../../src/renderer/components/setup/panels.ts', import.meta.url).href;

const setupWith = (aiUse: Readonly<Record<'text' | 'image' | 'voice', boolean>>, keys: Readonly<Record<string, string | null>> = {}) =>
  ({ settings: { aiUse }, accounts: { status: { keys }, drafts: {} } }) as unknown as Setup;

test('the wizard has no graphics card step: five steps, the local voice model right after the projects folder', async () => {
  const { PANELS } = await importComponent<PanelsModule>(panelsPath);
  assert.deepEqual(PANELS.map(({ id }) => id), ['language', 'projects', 'models', 'accounts', 'license']);
  assert.equal(translator()('panel.models'), 'Modelo de voz local');
  assert.match(translator()('wizard.subtitle'), /^Cinco passos/);
});

test('the AI step is done with a key, or with no AI at all ("no AI" is a valid choice)', async () => {
  const { PANELS } = await importComponent<PanelsModule>(panelsPath);
  const accounts = PANELS.find(({ id }) => id === 'accounts')!;
  const allOn = { text: true, image: true, voice: true };
  assert.equal(accounts.done(setupWith(allOn)), false);
  assert.equal(accounts.done(setupWith(allOn, { gemini: 'keychain' })), true);
  assert.equal(accounts.done(setupWith({ text: false, image: false, voice: false })), true);
  assert.equal(accounts.done(setupWith({ text: false, image: true, voice: false })), false);
});

test('the local voice step says it runs on the computer, with no AI service or key, for free, downloaded once', () => {
  const intro = translator()('models.intro');
  for (const words of [/seu próprio computador/, /nenhum serviço de IA nem de chave/, /grátis/, /uma vez só/]) assert.match(intro, words);
  assert.match(translator()('models.onceSize', { small: '5,9 GB', large: '13,4 GB' }), /uma vez só.*5,9 GB.*13,4 GB/);
});
