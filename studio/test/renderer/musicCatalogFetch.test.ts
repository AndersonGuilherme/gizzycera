import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GizzyApi } from '../../src/shared/GizzyApi.ts';
import type { MusicCatalog } from '../../src/shared/music.ts';
import { fetchMusicCatalog } from '../../src/renderer/state/useMusicCatalog.ts';

const CATALOG: MusicCatalog = { audience: 'kids', defaultTrack: 'a', tracks: [], effects: [] };

function apiAnswering(answer: unknown) {
  const calls: string[] = [];
  const api = { music: { catalog: async (folder: string) => (calls.push(folder), answer) } } as unknown as GizzyApi;
  return { api, calls };
}

// The script editor reads the pack once (one call per read) and hands it to every line's picker.
test('one read of the pack is one catalog call, answering the catalog', async () => {
  const { api, calls } = apiAnswering({ ok: true, value: CATALOG });
  assert.deepEqual(await fetchMusicCatalog(api, '/p'), { catalog: CATALOG, failure: null });
  assert.deepEqual(calls, ['/p']);
});

test('a failed read answers its message and no catalog', async () => {
  const { api } = apiAnswering({ ok: false, failure: { code: 'failed', message: 'sem pacote', details: [] } });
  assert.deepEqual(await fetchMusicCatalog(api, '/p'), { catalog: null, failure: 'sem pacote' });
});

test('line music no longer fetches the catalog by itself', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../../src/renderer/components/editor/LineMusic.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /<MusicPicker\b|useMusicCatalog/, 'it reads the shared catalog from the editor tools');
});
