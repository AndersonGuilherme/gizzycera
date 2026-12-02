import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY_PAGES, keyPageOf, openKeyPage } from '../../../src/main/services/keyPages.ts';
import { KEY_PROVIDERS, type KeyProvider } from '../../../src/shared/accounts.ts';

test('every service of the keys list has its official https key page', () => {
  for (const provider of KEY_PROVIDERS) assert.match(keyPageOf(provider) ?? '', /^https:\/\//, provider);
  assert.equal(KEY_PAGES.gemini, 'https://aistudio.google.com/api-keys');
  assert.equal(KEY_PAGES.openai, 'https://platform.openai.com/api-keys');
  assert.equal(KEY_PAGES.fal, 'https://fal.ai/dashboard/keys');
});

test('only an allowlisted page opens: a name that is not a service opens nothing', async () => {
  const opened: string[] = [];
  const open = openKeyPage(async (url) => void opened.push(url));
  await open('gemini');
  await assert.rejects(open('__proto__' as KeyProvider));
  await assert.rejects(open('toString' as KeyProvider));
  assert.deepEqual(opened, ['https://aistudio.google.com/api-keys']);
});
