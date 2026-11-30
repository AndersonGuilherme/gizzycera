import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import type { EpisodeJson } from '../../../src/domain/episode/Episode.ts';
import { linesFingerprint } from '../../../src/domain/episode/partFingerprint.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject, type StageTestLine } from '../../doubles/stageProject.ts';

const check = (project: Project) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (list: readonly { line: string; message: string }[]) => list.map(({ line, message }) => `${line}: ${message}`);

const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }] };
const opening = (): StageTestLine => ({ scene });
const plain = (): StageTestLine => ({});
const episode = (parts: EpisodeJson['parts'], rest: Partial<EpisodeJson> = {}): EpisodeJson => ({ version: 1, parts, ...rest });
const draft = (id: string, from: string, to: string) => ({ id, from, to, status: 'draft' as const });
const run = (lines: StageTestLine[], json?: EpisodeJson) => check(stageProject(lines, json ? { episode: json } : {}));

test('a part that starts on a line without a scene is an error', () => {
  const errors = messages(run([opening(), plain(), plain()], episode([draft('part-1', '1', '1'), draft('part-2', '2', '3')])).errors);
  assert.ok(errors.includes('2: a parte 2 começa na fala 2, que não abre cena: comece cada parte com uma "scene"'), errors.join('\n'));
});

test('a hook that starts on a line without a scene is an error', () => {
  const json = episode([draft('part-1', '3', '3')], { blocks: { hook: { from: '2', to: '2' } } });
  const errors = messages(run([opening(), plain(), opening()], json).errors);
  assert.ok(errors.includes('2: o gancho começa na fala 2, que não abre cena'), errors.join('\n'));
});

test('parts that open scenes and a project without an episode have no part errors', () => {
  const json = episode([draft('part-1', '1', '2')]);
  assert.deepEqual(messages(run([opening(), plain()], json).errors).filter((text) => /parte|gancho/.test(text)), []);
  assert.deepEqual(messages(run([opening(), plain()]).warnings).filter((text) => /parte|episódio|fora das/.test(text)), []);
});

test('a part above 90 s warns with its estimate', () => {
  const text = Array.from({ length: 400 }, () => 'palavra').join(' ');
  const warnings = messages(run([{ scene, text }], episode([draft('part-1', '1', '1')])).warnings);
  assert.ok(warnings.some((warning) => /^1: parte 1: ~\d+ s; o alvo de uma parte é de 60 a 90 s \(divida-a\)$/.test(warning)), warnings.join('\n'));
  assert.equal(messages(run([opening()], episode([draft('part-1', '1', '1')])).warnings).some((warning) => /divida-a/.test(warning)), false);
});

test('a published part whose lines changed warns, and publishing again clears it', () => {
  const lines = [opening(), plain()];
  const project = stageProject(lines);
  const fingerprint = linesFingerprint(project, project.script().lines().each().slice(0, 1));
  const published = { at: '2026-11-30T00:00:00Z', lines: fingerprint, voices: 'x' };
  const part = { id: 'part-1', from: '1', to: '1', status: 'published' as const, published };
  const expected = '1: parte 1 mudou depois de publicada: publique de novo ou desfaça a mudança';
  assert.equal(messages(run([opening(), plain()], episode([part])).warnings).includes(expected), false);
  const edited = [{ scene, text: 'Outro texto completamente diferente.' }, plain()];
  assert.ok(messages(run(edited, episode([part])).warnings).includes(expected));
  const again = linesFingerprint(stageProject(edited), stageProject(edited).script().lines().each().slice(0, 1));
  assert.equal(messages(run(edited, episode([{ ...part, published: { ...published, lines: again } }])).warnings).includes(expected), false);
});

test('missing blocks warn once the episode is whole', () => {
  const warnings = messages(run([opening()], episode([draft('part-1', '1', '1')])).warnings);
  assert.ok(warnings.includes(': o episódio não tem gancho; a versão completa do YouTube precisa dele'));
  assert.ok(warnings.includes(': o episódio não tem abertura com o nome da série; a versão completa do YouTube precisa dele'));
  assert.ok(warnings.includes(': o episódio não tem fecho com uma pergunta; a versão completa do YouTube precisa dele'));
});

test('missing blocks stay quiet part by part, until the last part is published', () => {
  const following = episode([draft('part-1', '1', '1')], { mode: 'following' });
  assert.equal(messages(run([opening()], following).warnings).some((warning) => /o episódio não tem/.test(warning)), false);
  const published = { at: 'x', lines: 'y', voices: 'z' };
  const done = episode([{ ...draft('part-1', '1', '1'), status: 'published', published }], { mode: 'following' });
  assert.ok(messages(run([opening()], done).warnings).includes(': o episódio não tem gancho; a versão completa do YouTube precisa dele'));
});

test('lines outside parts and blocks warn on the first of them', () => {
  const warnings = messages(run([opening(), plain(), plain(), opening()], episode([draft('part-1', '1', '1')], { mode: 'following' })).warnings);
  assert.ok(warnings.includes('2: 3 fala(s) fora das partes e dos blocos (de 2 a 4): ficam só na versão completa'), warnings.join('\n'));
});
