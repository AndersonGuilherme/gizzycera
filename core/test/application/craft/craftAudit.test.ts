import { test } from 'node:test';
import assert from 'node:assert/strict';
import { craftAudit, type CraftFinding } from '../../../src/application/use-cases/craft/craftAudit.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { Episode, type EpisodeJson } from '../../../src/domain/episode/Episode.ts';
import type { Audience } from '../../../src/domain/project/Audience.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';

type Spoken = Readonly<{ who: string; text: string; translation?: string; scene?: boolean }>;
type Setup = Readonly<{ lines: readonly Spoken[]; audience?: Audience; format?: 'story' | 'lesson'; linePause?: number; episode?: EpisodeJson }>;

const character = (id: string, name: string) => (id === 'narrator'
  ? Character.of(CharacterId.NARRATOR, { name, parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' })
  : Character.of(CharacterId.of(id), { name, rig: 'gizzy', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' }));
const CAST = Cast.of([character('narrator', 'Narradora'), character('stella', 'Stella'), character('nini', 'Nini'), character('andy', 'Andy')]);

function project({ lines, audience = 'kids', format = 'story', linePause, episode }: Setup): Project {
  const list = lines.map((line, index) => Line.of(CharacterId.of(line.who), {
    id: String(index + 1), chapter: Chapter.of(1), text: line.text, ...(line.translation ? { translation: line.translation } : {}),
    ...(index === 0 || line.scene ? { scene: { type: 'title', overline: 'A', title: 'B' } } : {}),
  }));
  const voice = { provider: 'qwen' as const, ...(linePause === undefined ? {} : { linePause }) };
  const profile = { title: 'T', format, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice, audience };
  const ids = list.map((line) => line.id());
  return Project.of(profile, { cast: CAST, script: Script.of(['A'], Lines.of(list)), warnings: [], ...(episode ? { episode: Episode.of(episode, ids) } : {}) });
}

const find = (findings: readonly CraftFinding[], check: string) => findings.find((finding) => finding.check === check);
const GOOD: Spoken[] = [
  { who: 'stella', text: 'Nini! Olha o bolo!' }, { who: 'nini', text: 'Tá torto, Stella.' }, { who: 'stella', text: 'Tá não.' }, { who: 'andy', text: 'Oi!' }, { who: 'stella', text: 'Andy! Chegou!' },
];

test('a kids script with short sentences, introduced speakers and tight pauses passes every measure it can take', () => {
  const findings = craftAudit(project({ lines: GOOD }));
  const statuses = Object.fromEntries(findings.map((finding) => [finding.check, finding.status]));
  assert.deepEqual(statuses, { 'sentence-length': 'ok', 'long-lines': 'ok', ellipsis: 'ok', 'line-pause': 'ok', 'speaker-introduced': 'ok', translation: 'ok', 'part-seconds': 'sem-dados', 'held-shots': 'sem-dados' });
});

test('kids sentences: the median and the share up to 4 words are measured against ~4 and at least half', () => {
  const long = Array.from({ length: 4 }, () => ({ who: 'stella', text: 'Eu acho que a gente precisa de muito mais creme agora.' }));
  const finding = find(craftAudit(project({ lines: long })), 'sentence-length')!;
  assert.equal(finding.status, 'falha');
  assert.match(finding.message, /mediana de 11 palavras.*0% com até 4/);
  const story = find(craftAudit(project({ lines: long, audience: 'general' })), 'sentence-length')!;
  assert.equal(story.status, 'falha');
  assert.match(story.message, /fala mediana de 11 palavras \(alvo: 3 a 10\)/);
});

test('a kid line over 12 words is listed; the narrator is not a kid', () => {
  const lines = [...GOOD, { who: 'stella', text: 'um dois três quatro cinco seis sete oito nove dez onze doze treze' }, { who: 'narrator', text: 'um dois três quatro cinco seis sete oito nove dez onze doze treze' }];
  const finding = find(craftAudit(project({ lines })), 'long-lines')!;
  assert.deepEqual([finding.status, finding.lines], ['falha', ['6']]);
  assert.equal(find(craftAudit(project({ lines, audience: 'general' })), 'long-lines'), undefined, 'only for kids');
});

test('ellipses for effect are listed by line', () => {
  const finding = find(craftAudit(project({ lines: [...GOOD, { who: 'stella', text: 'Eu até podia... mas' }, { who: 'nini', text: 'Hum…' }] })), 'ellipsis')!;
  assert.deepEqual([finding.status, finding.lines], ['falha', ['6', '7']]);
});

test('the pause between lines: the project\'s own or its audience\'s, up to 0.3 s', () => {
  assert.equal(find(craftAudit(project({ lines: GOOD, linePause: 0.6 })), 'line-pause')!.status, 'falha');
  assert.equal(find(craftAudit(project({ lines: GOOD, linePause: 0.22 })), 'line-pause')!.status, 'ok');
});

test('a character who speaks with no one saying their name around it (the line before, its own or the next) is listed', () => {
  const lines = [{ who: 'stella', text: 'Oi!' }, { who: 'nini', text: 'Bom dia.' }, { who: 'stella', text: 'Vamos?' }, { who: 'andy', text: 'Eu faço entrega!' }, { who: 'stella', text: 'Legal.' }];
  const finding = find(craftAudit(project({ lines })), 'speaker-introduced')!;
  assert.equal(finding.status, 'falha');
  assert.deepEqual(finding.lines, ['1', '2', '4']);
  assert.match(finding.message, /Andy \(fala 4\)/);
});

test('in an episode, each part is read alone: a speaker named only in an earlier part is listed again', () => {
  const lines = [...GOOD, { who: 'nini', text: 'De novo.', scene: true }, { who: 'stella', text: 'Sim!' }];
  const episode: EpisodeJson = { version: 1, parts: [{ id: 'part-1', from: '1', to: '5', status: 'draft' }, { id: 'part-2', from: '6', to: '7', status: 'draft' }] };
  const finding = find(craftAudit(project({ lines, episode })), 'speaker-introduced')!;
  assert.deepEqual(finding.lines, ['6', '7']);
});

test('a line in another language without a translation is listed; with one it passes', () => {
  const lines = [...GOOD, { who: 'nini', text: 'Chi è lei?' }, { who: 'nini', text: 'Pax vobis.', translation: 'A paz esteja com vocês.' }];
  const finding = find(craftAudit(project({ lines })), 'translation')!;
  assert.deepEqual([finding.status, finding.lines], ['falha', ['6']]);
});

test('every episode part is estimated against 60 to 90 s', () => {
  const lines = [...GOOD, { who: 'stella', text: 'Stella de novo.', scene: true }];
  const episode: EpisodeJson = { version: 1, parts: [{ id: 'part-1', from: '1', to: '5', status: 'draft' }, { id: 'part-2', from: '6', to: '6', status: 'draft' }] };
  const finding = find(craftAudit(project({ lines, episode })), 'part-seconds')!;
  assert.equal(finding.status, 'falha');
  assert.deepEqual(finding.lines, ['1', '6']);
  assert.match(finding.message, /parte 1: ~\d+ s; parte 2: ~\d+ s \(alvo: 60 a 90 s\)/);
});

test('with the built shots, a shot held longer than 15 s is listed by the line it starts on', () => {
  const built = { fps: 30, totalFrames: 1200, shots: [{ from: 0 }, { from: 150 }, { from: 750 }], segments: [{ lineId: '1', start: 0 }, { lineId: '2', start: 140 }, { lineId: '3', start: 700 }] };
  const finding = find(craftAudit(project({ lines: GOOD }), { built }), 'held-shots')!;
  assert.deepEqual([finding.status, finding.lines], ['falha', ['2']]);
  assert.match(finding.message, /20 s/);
  assert.equal(find(craftAudit(project({ lines: GOOD }), { built: { ...built, shots: [{ from: 0 }, { from: 400 }, { from: 800 }] } }), 'held-shots')!.status, 'ok');
});
