import { test } from 'node:test';
import assert from 'node:assert/strict';
import { episodeStatus, type PartView } from '../../../src/application/use-cases/episode/EpisodeStatus.ts';
import { PublishPart } from '../../../src/application/use-cases/episode/PublishPart.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';
import { baseEpisode, episodeProject, InMemoryEpisodeFile, repositoryOf, voiced } from './episodeDoubles.ts';

const NOW = new Date('2026-12-01T10:00:00.000Z');

function setup() {
  const store = new InMemoryVoiceStore();
  voiced(store, ['1', '2', '3', '4', '5', '6']);
  const file = new InMemoryEpisodeFile();
  file.json = baseEpisode;
  let texts: Record<string, string> = {};
  const project = () => episodeProject(texts, file.json ?? null);
  const publisher = new PublishPart({ repository: repositoryOf(project), store: () => store, file, now: () => NOW });
  const status = () => episodeStatus(project(), store);
  return { store, file, publisher, status, edit: (next: Record<string, string>) => { texts = next; } };
}

test('without an episode there is nothing to show', async () => {
  assert.deepEqual(await episodeStatus(episodeProject({}, null), new InMemoryVoiceStore()), []);
});

test('publishing part 1 stamps it and nothing has changed', async () => {
  const { publisher, status, file } = setup();
  const view = await publisher.run('/p', 1);
  assert.equal(view.status, 'published');
  assert.equal(file.json?.parts[0]?.published?.at, NOW.toISOString());
  assert.equal(file.json?.parts[1]?.status, 'draft');
  assert.deepEqual((await status()).map((view) => view.changed), [false, false]);
});

test('editing a published line flags that part only', async () => {
  const { publisher, status, edit } = setup();
  await publisher.run('/p', 1);
  await publisher.run('/p', 2);
  edit({ '3': 'Outro texto.' });
  assert.deepEqual((await status()).map((view) => view.changed), [true, false]);
});

test('re-voicing a line flags the part until it is published again', async () => {
  const { publisher, status, store } = setup();
  await publisher.run('/p', 1);
  voiced(store, ['2'], 'b');
  assert.equal((await status())[0]?.changed, true);
  await publisher.run('/p', 1);
  assert.equal((await status())[0]?.changed, false);
});

test('changing the hook flags no part', async () => {
  const { publisher, status, edit } = setup();
  await publisher.run('/p', 1);
  edit({ '1': 'Outro gancho.' });
  assert.deepEqual((await status()).map((view) => view.changed), [false, false]);
});

test('seconds are measured when every line has a voice, estimated otherwise', async () => {
  const { status, store } = setup();
  const measured = (await status()).at(0) as PartView;
  assert.equal(measured.measured, true);
  assert.ok(Math.abs(measured.seconds - 5) < 0.05, `got ${measured.seconds}`);
  assert.deepEqual([measured.number, measured.id, measured.from, measured.to, measured.lines], [1, 'part-1', '2', '3', 2]);
  store.records.delete('3');
  const estimated = (await status()).at(0) as PartView;
  assert.equal(estimated.measured, false);
  assert.ok(estimated.seconds > 0);
});
