import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedEpisode } from '../../src/renderer/editor/episodeLanding.ts';
import type { Result } from '../../src/shared/contract.ts';
import type { ScriptJson } from '../../src/shared/script.ts';
import { FRESH, fakeApi } from '../doubles/episodeSaves.ts';

const SCRIPT: ScriptJson = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }, { id: '02', chapter: 1, speaker: 'bia', text: 'Nova parte.' }] };
const EPISODE = { version: 1, parts: [{ id: 'part-1', from: '01', to: '01', status: 'published' }, { id: 'part-2', from: '02', to: '02', status: 'draft' }] };
const REFUSED: Result<never> = { ok: false, failure: { code: 'invalid-request', message: 'parte "part-2": a fala "02" não existe no roteiro', details: [] } };

test('accepting a part saves the landed script first (episode.json is checked against the saved one), then the episode once, then checks again', async () => {
  const { api, calls, saved } = fakeApi();
  assert.deepEqual(await savedEpisode(api, '/p', { script: SCRIPT, episode: EPISODE }), { failure: null, report: FRESH });
  assert.deepEqual(calls, ['script.save /p 2', 'episode.save /p', 'script.check /p']);
  assert.deepEqual(saved, [EPISODE]);
});

test('a revision without an episode saves nothing here (the editor saves the script as always)', async () => {
  const { api, calls } = fakeApi();
  assert.deepEqual(await savedEpisode(api, '/p', { script: SCRIPT }), { failure: null, report: null });
  assert.deepEqual(calls, []);
});

test("core's refusal of the episode is said, in one line, and nothing is checked again", async () => {
  const { api, calls } = fakeApi(REFUSED);
  assert.deepEqual(await savedEpisode(api, '/p', { script: SCRIPT, episode: EPISODE }), { failure: 'parte "part-2": a fala "02" não existe no roteiro', report: null });
  assert.deepEqual(calls, ['script.save /p 2', 'episode.save /p']);
});

test('undo: the script saved without the part does not load against the old episode.json (a refusal); the episode before is still written, then checked', async () => {
  const stale: Result<never> = { ok: false, failure: { code: 'invalid-project', message: 'projeto inválido', details: ['episode.json: parte "part-2": a fala "02" não existe no roteiro'] } };
  const { api, calls, saved } = fakeApi(undefined, stale);
  assert.deepEqual(await savedEpisode(api, '/p', { script: SCRIPT, episode: EPISODE }), { failure: null, report: FRESH });
  assert.deepEqual(calls, ['script.save /p 2', 'episode.save /p', 'script.check /p']);
  assert.deepEqual(saved, [EPISODE]);
});

test('an episode without its script (its script is no longer the editor\'s): only the episode is written, then checked', async () => {
  const { api, calls, saved } = fakeApi();
  assert.deepEqual(await savedEpisode(api, '/p', { episode: EPISODE }), { failure: null, report: FRESH });
  assert.deepEqual(calls, ['episode.save /p', 'script.check /p']);
  assert.deepEqual(saved, [EPISODE]);
});
