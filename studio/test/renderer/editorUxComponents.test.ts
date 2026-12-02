import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { importComponent, renderHtml } from '../doubles/renderComponent.ts';

type ChoiceModule = typeof import('../../src/renderer/components/idea/ChoiceField.tsx');
type PhaseModule = typeof import('../../src/renderer/components/project/PhaseNav.tsx');
const choicePath = new URL('../../src/renderer/components/idea/ChoiceField.tsx', import.meta.url).href;
const phasePath = new URL('../../src/renderer/components/project/PhaseNav.tsx', import.meta.url).href;

const LABELS = { fun: 'Divertido e leve', calm: 'Calmo e acolhedor' };
const choice = (value: string) => ({ label: 'Tom', value, labels: LABELS, onChange: () => undefined, testId: 'idea-tone', invalid: false, placeholder: 'engraçado' });

test('a tone from the list is selected with no text box; any other text is "Outro…" with its box', async () => {
  const { ChoiceField } = await importComponent<ChoiceModule>(choicePath);
  const listed = await renderHtml(createElement(ChoiceField, choice('Calmo e acolhedor')));
  assert.match(listed, /<option value="calm" selected="">Calmo e acolhedor<\/option>/);
  assert.match(listed, /<option value="other">Outro…<\/option>/);
  assert.doesNotMatch(listed, /idea-tone-other/);
  const other = await renderHtml(createElement(ChoiceField, choice('sarcástico')));
  assert.match(other, /<option value="other" selected="">/);
  assert.match(other, /data-testid="idea-tone-other"[^>]*value="sarcástico"|value="sarcástico"[^>]*data-testid="idea-tone-other"/);
  assert.match(other, /Escreva o tom/);
});

test('the phase bar names the phase before and the next one with their numbers; the ends have only one', async () => {
  const { PhaseNav } = await importComponent<PhaseModule>(phasePath);
  const stages = ['script', 'cast', 'scenarios', 'voices', 'video'] as const;
  const cast = await renderHtml(createElement(PhaseNav, { stages, stage: 'cast', onStage: () => undefined }));
  assert.match(cast, /← Fase anterior: 2 Roteiro/);
  assert.match(cast, /Próxima fase: 4 Cenários →/);
  assert.match(cast, /Você está na fase 3 Elenco \(de 6\)/);
  const script = await renderHtml(createElement(PhaseNav, { stages, stage: 'script', onStage: () => undefined }));
  assert.doesNotMatch(script, /phase-previous/);
  const video = await renderHtml(createElement(PhaseNav, { stages, stage: 'video', onStage: () => undefined }));
  assert.doesNotMatch(video, /phase-next/);
});
