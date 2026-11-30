import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicErrorRule, musicAudienceRule } from '../../../src/application/use-cases/check/musicRules.ts';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import type { MusicChoice } from '../../../src/domain/music/MusicSettings.ts';
import type { Audience } from '../../../src/domain/project/Audience.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { FakeMusicLibrary } from '../../doubles/FakeMusicLibrary.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

type Setup = Readonly<{ music?: MusicChoice; lines?: readonly (MusicChoice | undefined)[]; audience?: Audience; absentFiles?: readonly string[] }>;

const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });

function project({ music, lines = [undefined], audience, absentFiles }: Setup): Project {
  const list = lines.map((choice, index) =>
    Line.of(CharacterId.NARRATOR, { id: String(index + 1), chapter: Chapter.of(1), text: 'Era uma vez.', scene: { type: 'title', overline: 'A', title: 'Oi' }, ...(choice === undefined ? {} : { music: choice }) }));
  const profile = { title: 'T', format: 'lesson' as const, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice: { provider: 'qwen' as const }, music, audience };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(list)), warnings: [], absentFiles });
}

const library = new FakeMusicLibrary();
const errors = (setup: Setup) => musicErrorRule(library)(project(setup));
const warnings = (setup: Setup) => musicAudienceRule(library)(project(setup));

test('no music at all, a pack track, false and a volume inside 0.5–1.5 are fine', () => {
  assert.deepEqual(errors({}), []);
  assert.deepEqual(errors({ music: { track: 'sunny-day', volume: 1.5 }, lines: [false, { volume: 0.5 }] }), []);
});

test('an unknown track id is an error on its line, naming the close ids', () => {
  const [problem, ...rest] = errors({ lines: [undefined, { track: 'bunny-hopp' }] });
  assert.deepEqual(rest, []);
  assert.equal(problem!.line, '2');
  assert.match(problem!.message, /a trilha "bunny-hopp" não existe no pacote de músicas \(parecidas: bunny-hop/);
});

test('an unknown track id in project.json is a project error', () => {
  const [problem] = errors({ music: { track: 'xyz' } });
  assert.equal(problem!.line, '');
  assert.match(problem!.message, /project\.json › music: a trilha "xyz" não existe/);
});

test('an own file outside the project, absolute or missing is an error', () => {
  assert.match(errors({ music: { file: '../x.ogg' } })[0]!.message, /"\.\.\/x\.ogg" sai da pasta do projeto/);
  assert.match(errors({ lines: [{ file: '/home/x.ogg' }] })[0]!.message, /caminho absoluto/);
  const [missing] = errors({ lines: [{ file: 'music/mine.ogg' }], absentFiles: ['music/mine.ogg'] });
  assert.equal(missing!.line, '1');
  assert.match(missing!.message, /music\.file: music\/mine\.ogg não foi encontrado na pasta do projeto/);
});

test('an own file in the reserved pack folder, or both track and file, is an error', () => {
  assert.match(errors({ music: { file: 'music-pack/mine.ogg' } })[0]!.message, /music-pack\/ é reservada às trilhas do pacote/);
  assert.deepEqual(errors({ music: { file: 'music/sunny-day.ogg' } }), []);
  assert.match(errors({ music: { track: 'sunny-day', file: 'mine.ogg' } })[0]!.message, /use "track" ou "file", não os dois/);
});

test('an own file must be an audio format the render and the preview both play', () => {
  for (const file of ['a.ogg', 'a.oga', 'a.opus', 'a.mp3', 'a.wav', 'a.m4a', 'a.FLAC']) assert.deepEqual(errors({ music: { file } }), [], file);
  const [refused] = errors({ lines: [{ file: 'music/theme.aac' }] });
  assert.equal(refused!.line, '1');
  assert.match(refused!.message, /music\.file: music\/theme\.aac não é um formato de áudio aceito \(use \.ogg, \.oga, \.opus, \.mp3, \.wav, \.m4a ou \.flac\)/);
  assert.match(errors({ music: { file: 'music/theme' } })[0]!.message, /não é um formato de áudio aceito/);
});

test('a volume out of 0.5–1.5 is an error', () => {
  assert.match(errors({ music: { volume: 2 } })[0]!.message, /music\.volume 2 fora do intervalo 0\.5–1\.5/);
  assert.match(errors({ lines: [{ track: 'sunny-day', volume: 0.1 }] })[0]!.message, /music\.volume 0\.1 fora/);
});

test('a pack track that does not suit the project audience is a warning; without an audience, nothing', () => {
  const [problem] = warnings({ audience: 'kids', lines: [{ track: 'dark-cave' }] });
  assert.equal(problem!.line, '1');
  assert.equal(problem!.message, 'a trilha "dark-cave" não combina com o público infantil');
  assert.deepEqual(warnings({ lines: [{ track: 'dark-cave' }] }), []);
  assert.deepEqual(warnings({ audience: 'kids', music: { track: 'bunny-hop' } }), []);
});

test('the check runs the music rules when it has the music library', () => {
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary(), music: library });
  const report = check.run(project({ audience: 'kids', music: { track: 'dark-cave' }, lines: [{ track: 'nope' }] }));
  assert.ok(report.errors.some(({ message }) => /"nope" não existe/.test(message)));
  assert.ok(report.warnings.some(({ message }) => /"dark-cave" não combina/.test(message)));
});
