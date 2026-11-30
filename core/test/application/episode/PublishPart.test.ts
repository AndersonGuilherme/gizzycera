import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublishPart } from '../../../src/application/use-cases/episode/PublishPart.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';
import { baseEpisode, episodeProject, InMemoryEpisodeFile, repositoryOf, voiced } from './episodeDoubles.ts';

const publisherOf = (store: InMemoryVoiceStore, withEpisode = true) => {
  const file = new InMemoryEpisodeFile();
  const project = episodeProject({}, withEpisode ? baseEpisode : null);
  return new PublishPart({ repository: repositoryOf(() => project), store: () => store, file });
};

test('refuses a part with a line without a voice', async () => {
  const store = new InMemoryVoiceStore();
  voiced(store, ['2']);
  await assert.rejects(publisherOf(store).run('/p', 1), { message: 'a parte 1 tem falas sem voz: 3 (gere as vozes antes de publicar)' });
});

test('lists every line without a voice', async () => {
  await assert.rejects(publisherOf(new InMemoryVoiceStore()).run('/p', 2), { message: 'a parte 2 tem falas sem voz: 4, 5 (gere as vozes antes de publicar)' });
});

test('refuses a project without an episode', async () => {
  await assert.rejects(publisherOf(new InMemoryVoiceStore(), false).run('/p', 1), { message: 'este projeto não é um episódio (falta o episode.json)' });
});

test('refuses a part that does not exist', async () => {
  await assert.rejects(publisherOf(new InMemoryVoiceStore()).run('/p', 9), { message: /a parte 9 não existe/ });
});
