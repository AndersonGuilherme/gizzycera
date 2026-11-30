import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { importComponent, renderHtml } from '../doubles/renderComponent.ts';
import { episodeAfterRead } from '../../src/renderer/state/useEpisodeDocument.ts';
import type { PartRowView } from '../../src/renderer/video/episodeParts.ts';
import type { EpisodeDocument } from '../../src/shared/episode.ts';

type RowModule = typeof import('../../src/renderer/components/video/PartRow.tsx');
const rowPath = new URL('../../src/renderer/components/video/PartRow.tsx', import.meta.url).href;
const ROW: PartRowView = { number: 1, from: 3, to: 5, seconds: 78, statusKey: 'episode.status.draft', badgeKey: null, publishKey: 'episode.publish', url: null };
const publishButton = (html: string) => html.match(/<button[^>]*data-testid="episode-publish-1"[^>]*>/)?.[0] ?? '';

async function rowHtml(publishing: boolean): Promise<string> {
  const { PartRow } = await importComponent<RowModule>(rowPath);
  return renderHtml(createElement(PartRow, { row: ROW, blocked: false, publishing, onPublish: () => undefined, onRender: () => undefined, onWatch: () => undefined }));
}

test('the publish button is disabled while a publish request runs (no second click sends it again)', async () => {
  assert.match(publishButton(await rowHtml(true)), /disabled/);
  assert.doesNotMatch(publishButton(await rowHtml(false)), /disabled/);
});

test('a read that fails clears the episode shown (never a stale one under the failure)', () => {
  const episode: EpisodeDocument = { folder: '/p', parts: [], blocks: { hook: true, title: true, closing: true }, rendered: [] };
  assert.equal(episodeAfterRead({ ok: true, value: episode }), episode);
  assert.equal(episodeAfterRead({ ok: true, value: null }), null);
  assert.equal(episodeAfterRead({ ok: false, failure: { code: 'failed', message: 'x', details: [] } }), null);
});
