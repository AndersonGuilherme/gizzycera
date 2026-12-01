import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedEpisode, type EpisodeSaves } from '../../src/renderer/editor/episodeLanding.ts';
import type { Result } from '../../src/shared/contract.ts';
import type { ScriptJson } from '../../src/shared/script.ts';

const SCRIPT: ScriptJson = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }, { id: '02', chapter: 1, speaker: 'bia', text: 'Nova parte.' }] };
const EPISODE = { version: 1, parts: [{ id: 'part-1', from: '01', to: '01', status: 'published' }, { id: 'part-2', from: '02', to: '02', status: 'draft' }] };
const REFUSED: Result<never> = { ok: false, failure: { code: 'invalid-request', message: 'parte "part-2": a fala "02" não existe no roteiro', details: [] } };

function fakeApi(episodeAnswer: Result<true> = { ok: true, value: true }) {
  const calls: string[] = [];
  const api: EpisodeSaves = {
    script: { save: async (folder, script) => (calls.push(`script.save ${folder} ${script.lines.length}`), { ok: true, value: { errors: [], warnings: [], stages: [] } as never }) },
    episode: { save: async (folder, episode) => (calls.push(`episode.save ${folder} ${(episode as typeof EPISODE).parts.length}`), episodeAnswer) },
  };
  return { api, calls };
}

test('accepting a part saves the landed script first (episode.json is checked against the saved one), then the episode, once', async () => {
  const { api, calls } = fakeApi();
  assert.equal(await savedEpisode(api, '/p', { script: SCRIPT, episode: EPISODE }), null);
  assert.deepEqual(calls, ['script.save /p 2', 'episode.save /p 2']);
});

test('a revision without an episode saves nothing here (the editor saves the script as always)', async () => {
  const { api, calls } = fakeApi();
  assert.equal(await savedEpisode(api, '/p', { script: SCRIPT }), null);
  assert.deepEqual(calls, []);
});

test("core's refusal of the episode is said, in one line", async () => {
  const { api } = fakeApi(REFUSED);
  assert.equal(await savedEpisode(api, '/p', { script: SCRIPT, episode: EPISODE }), 'parte "part-2": a fala "02" não existe no roteiro');
});
