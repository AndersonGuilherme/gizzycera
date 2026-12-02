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

async function panelHtml(voice: ProjectVoice, freeVoice: 'no-key' | 'ai-off' | null): Promise<string> {
  const { ProjectVoicePanel } = await importComponent<PanelModule>(panelPath);
  return renderHtml(createElement(ProjectVoicePanel, { voice, freeVoice, onChange: () => undefined }));
}

test('Gemini is always offered, with or without a key: without one the free local voice speaks for it, and says so', async () => {
  const html = await panelHtml({ provider: 'gemini' }, 'no-key');
  assert.doesNotMatch(buttonOf(html, 'gemini'), /disabled/);
  assert.match(html, /data-testid="cast-free-voice"/);
  assert.match(html, /Sem chave de Google Gemini: as falas são feitas com a voz grátis/);
  assert.match(html, /data-testid="gemini-voices-hint"/);
});

test('with the key the Gemini choice says nothing of the free voice; the local voice never does', async () => {
  assert.doesNotMatch(await panelHtml({ provider: 'gemini' }, null), /cast-free-voice/);
  const local = await panelHtml({ provider: 'qwen', model: '0.6b' }, null);
  assert.doesNotMatch(local, /cast-free-voice|gemini-voices-hint/);
  assert.doesNotMatch(buttonOf(local, 'gemini'), /disabled/);
});

test('each Gemini voice is listed with a short description, in both languages', () => {
  for (const name of ['Puck', 'Kore', 'Leda', 'Achird', 'Sulafat', 'Iapetus']) {
    assert.match(translator()(`geminiVoice.${name}` as 'geminiVoice.Puck'), new RegExp(`^${name} · voz \\S`));
    assert.match(translator('en')(`geminiVoice.${name}` as 'geminiVoice.Puck'), new RegExp(`^${name} · \\S+ voice$`));
  }
});

test('the paid-sample dialog uses the audio-billed text for Gemini and the characters text for the others', async () => {
  const { paidSampleBodyKey } = await importComponent<typeof import('../../src/renderer/components/cast/PaidSample.tsx')>(paidSamplePath);
  assert.equal(paidSampleBodyKey('gemini'), 'cast.paidSampleBodyGemini');
  assert.equal(paidSampleBodyKey('elevenlabs'), 'cast.paidSampleBody');
  for (const language of ['pt-BR', 'en'] as const) {
    assert.doesNotMatch(translator(language)('cast.paidSampleBodyGemini'), /caracteres|characters/);
  }
});
