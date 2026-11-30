import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { importComponent, renderHtml } from '../doubles/renderComponent.ts';
import { translator } from '../../src/shared/i18n/translate.ts';
import type { ProjectVoice } from '../../src/shared/cast.ts';

type SegmentedModule = typeof import('../../src/renderer/components/common/Segmented.tsx');
type PanelModule = typeof import('../../src/renderer/components/cast/ProjectVoicePanel.tsx');

const segmentedPath = new URL('../../src/renderer/components/common/Segmented.tsx', import.meta.url).href;
const panelPath = new URL('../../src/renderer/components/cast/ProjectVoicePanel.tsx', import.meta.url).href;
const paidSamplePath = new URL('../../src/renderer/components/cast/PaidSample.tsx', import.meta.url).href;
const buttonOf = (html: string, value: string) => html.match(new RegExp(`<button[^>]*data-value="${value}"[^>]*>`))?.[0] ?? '';

test('a disabled option is drawn disabled and still shows as selected when it is the value', async () => {
  const { Segmented } = await importComponent<SegmentedModule>(segmentedPath);
  const html = await renderHtml(createElement(Segmented<string>, { label: 'L', value: 'b', options: ['a', 'b'], name: (value) => value, onChange: () => undefined, disabled: (value) => value === 'b' }));
  assert.match(buttonOf(html, 'b'), /disabled/);
  assert.match(buttonOf(html, 'b'), /aria-checked="true"/);
  assert.doesNotMatch(buttonOf(html, 'a'), /disabled/);
});

async function panelHtml(geminiKey: boolean): Promise<string> {
  const { ProjectVoicePanel } = await importComponent<PanelModule>(panelPath);
  const voice: ProjectVoice = { provider: 'qwen', model: '0.6b' };
  return renderHtml(createElement(ProjectVoicePanel, { voice, geminiKey, onChange: () => undefined }));
}

test('without a Gemini key the panel hints at it and the Gemini button is disabled', async () => {
  const html = await panelHtml(false);
  assert.match(html, /data-testid="gemini-needs-key"/);
  assert.match(html, new RegExp(translator()('cast.geminiNeedsKey').slice(0, 20)));
  assert.match(buttonOf(html, 'gemini'), /disabled/);
});

test('with a Gemini key there is no hint and the Gemini button is enabled', async () => {
  const html = await panelHtml(true);
  assert.doesNotMatch(html, /gemini-needs-key/);
  assert.doesNotMatch(buttonOf(html, 'gemini'), /disabled/);
});

test('the paid-sample dialog uses the audio-billed text for Gemini and the characters text for the others', async () => {
  const { paidSampleBodyKey } = await importComponent<typeof import('../../src/renderer/components/cast/PaidSample.tsx')>(paidSamplePath);
  assert.equal(paidSampleBodyKey('gemini'), 'cast.paidSampleBodyGemini');
  assert.equal(paidSampleBodyKey('elevenlabs'), 'cast.paidSampleBody');
  for (const language of ['pt-BR', 'en'] as const) {
    assert.doesNotMatch(translator(language)('cast.paidSampleBodyGemini'), /caracteres|characters/);
  }
});
