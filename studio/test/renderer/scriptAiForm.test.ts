import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { importComponent, renderHtml } from '../doubles/renderComponent.ts';
import type { AiChoice } from '../../src/renderer/editor/scriptAiChoice.ts';
import type { ScriptAi } from '../../src/renderer/state/useScriptAi.ts';
import type { ScriptJson } from '../../src/shared/script.ts';

type FormModule = typeof import('../../src/renderer/components/editor/ScriptAiForm.tsx');
type ContextModule = typeof import('../../src/renderer/components/editor/EditorContext.ts');
const formPath = new URL('../../src/renderer/components/editor/ScriptAiForm.tsx', import.meta.url).href;
const contextPath = new URL('../../src/renderer/components/editor/EditorContext.ts', import.meta.url).href;

const SCRIPT: ScriptJson = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }] };
const PART: AiChoice = { kind: 'part', count: 3, lineIds: [], instruction: '', suggestions: '' };
const nothing = () => undefined;

async function formHtml(choice: AiChoice, episode: boolean, readFailure: string | null = null): Promise<string> {
  const [{ ScriptAiForm }, { EditorContext }] = await Promise.all([importComponent<FormModule>(formPath), importComponent<ContextModule>(contextPath)]);
  const ai = { episode, readFailure, change: nothing, close: nothing, estimate: nothing } as unknown as ScriptAi;
  const tools = { script: SCRIPT, document: { cast: [] } } as never;
  return renderHtml(createElement(EditorContext.Provider, { value: tools }, createElement(ScriptAiForm, { ai, choice })));
}

const estimateButton = (html: string) => html.match(/<button[^>]*data-testid="ai-estimate"[^>]*>/)?.[0] ?? '';

test('without an episode the dialog offers neither the next part nor the blocks', async () => {
  const html = await formHtml({ ...PART, kind: 'continue' }, false);
  assert.doesNotMatch(html, /data-kind="part"|data-kind="blocks"/);
  assert.match(html, /data-kind="continue"/);
});

test('with an episode: the two kinds, and a part asks for the audience suggestions (said to go there, not in the request)', async () => {
  const html = await formHtml(PART, true);
  assert.match(html, /data-kind="part"[\s\S]*Escrever a próxima parte/);
  assert.match(html, /data-kind="blocks"[\s\S]*Gancho, abertura e fecho/);
  assert.match(html, /Sugestões do público \(cole aqui\)/);
  assert.match(html, /Cole os comentários do público\. A IA usa os que cabem na história\./);
  assert.match(html, /data-testid="ai-suggestions-count"[^>]*>0\/2000</);
  assert.doesNotMatch(estimateButton(html), /disabled/);
});

test('2 001 characters pasted: the count shows it, the limit is said and the run button is off', async () => {
  const html = await formHtml({ ...PART, suggestions: 'x'.repeat(2001) }, true);
  assert.match(html, /data-testid="ai-suggestions-count"[^>]*>2001\/2000</);
  assert.match(html, /data-testid="ai-problem"[^>]*>As sugestões podem ter até 2000 caracteres/);
  assert.match(estimateButton(html), /disabled/);
});

test('the blocks ask no suggestions', async () => {
  const html = await formHtml({ ...PART, kind: 'blocks' }, true);
  assert.doesNotMatch(html, /ai-suggestions/);
});

test('an episode that could not be read: the two kinds are still offered, and why it was not read is said', async () => {
  const html = await formHtml(PART, false, 'episode.json inválido');
  assert.match(html, /data-kind="part"/);
  assert.match(html, /data-testid="ai-episode-unread"[^>]*>Não deu para ler o episode\.json: episode\.json inválido/);
  assert.doesNotMatch(await formHtml(PART, true), /ai-episode-unread/);
});
