import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../../src/application/use-cases/CheckProject.ts';
import { GenerateScript } from '../../src/application/use-cases/script/GenerateScript.ts';
import { revisedScript, scriptShapeOf } from '../../src/application/use-cases/script/revisionMerge.ts';
import { CAPTION_LAYOUTS } from '../../src/domain/caption/captionLayouts.ts';
import { Idea } from '../../src/domain/idea/Idea.ts';
import { ScriptRevision } from '../../src/domain/idea/ScriptRevision.ts';
import { createLayoutRegistry } from '../../src/domain/layout/defaultLayoutRegistry.ts';
import { answerSchemaFor } from '../../src/infrastructure/ai/script/answerSchema.ts';
import { DiskScriptMaterials } from '../../src/infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskProjectFolder } from '../../src/infrastructure/disk/DiskProjectFolder.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { FakeTextProvider } from '../doubles/FakeTextProvider.ts';

const CORE = fileURLToPath(new URL('../../', import.meta.url));
const CAST_FOLDERS = ['presets/present', 'presets/past', 'presets/future', 'presets/creatures', 'example'].map((folder) => join(CORE, 'casts', folder));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: CAST_FOLDERS, scenes: join(CORE, 'presets', 'scenes') });
const rigs = new RigCatalogFromRegistry(rigRegistry);
const repository = new DiskProjectRepository({ catalog: rigs });
const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });
const FIXTURES = join(CORE, 'test/fixtures/ai');
const IDEA = Idea.fromJson(JSON.parse(readFileSync(join(FIXTURES, 'story-idea.json'), 'utf8')));
const VALID = JSON.parse(readFileSync(join(FIXTURES, 'story-answer.json'), 'utf8'));

function answerWith(project: object, lineMusic?: unknown) {
  const answer = structuredClone(VALID);
  answer.project = { ...answer.project, ...project };
  if (lineMusic !== undefined) answer.script.lines[1].music = lineMusic;
  return answer;
}

async function run(answers: readonly unknown[], audience?: 'kids' | 'general', kept?: { audience: 'kids' | 'general' }) {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-music-ai-'));
  const text = new FakeTextProvider(answers);
  const generate = new GenerateScript({ text, materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check });
  try {
    const folder = join(parent, 'p');
    const result = await generate.run(IDEA, { folder, ...(audience ? { audience } : {}), ...(kept ? { kept } : {}) });
    return { text, result, project: JSON.parse(await readFile(join(folder, 'project.json'), 'utf8')) };
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('the prompt offers only the tracks that suit a kids audience, with their moods and the rule to match the tone', async () => {
  const { text } = await run([VALID], 'kids');
  const { prompt } = text.requests[0]!;
  assert.match(prompt, /- sunny-day \(sunny-day; moods: happy\)/);
  assert.match(prompt, /- bunny-hop/);
  assert.doesNotMatch(prompt, /dark-cave/);
  assert.match(prompt, /by the tone of the video/);
  assert.match(prompt, /Never set "file"/);
  assert.match(prompt, /"enum":\["sunny-day","bunny-hop"\]/, 'the answer schema lists only the offered ids');
});

test('without an audience every track is offered', async () => {
  const { text } = await run([VALID]);
  assert.match(text.requests[0]!.prompt, /- dark-cave/);
});

test('the answer schema accepts an offered track and rejects an unknown or unsuited one, an own file and a volume', () => {
  const schema = answerSchemaFor(['sunny-day', 'bunny-hop']);
  assert.equal(schema.safeParse(answerWith({ music: { track: 'sunny-day' } }, false)).success, true);
  assert.equal(schema.safeParse(answerWith({ music: { track: 'dark-cave' } })).success, false);
  assert.equal(schema.safeParse(answerWith({}, { track: 'nope' })).success, false);
  assert.equal(schema.safeParse(answerWith({}, { file: 'mine.mp3' })).success, false);
  assert.equal(schema.safeParse(answerWith({ music: { track: 'sunny-day', volume: 2 } })).success, false);
});

test('an offered project and line music is saved with the project', async () => {
  const { project, result } = await run([answerWith({ music: { track: 'bunny-hop' } }, { track: 'sunny-day' })], 'kids');
  assert.deepEqual(project.music, { track: 'bunny-hop' });
  assert.equal(result.repairs, 0);
  assert.deepEqual((result.files.script as { lines: { music?: unknown }[] }).lines[1]!.music, { track: 'sunny-day' });
});

test('a track not offered to the audience is sent back for repair, and the repair is saved', async () => {
  const { text, result, project } = await run([answerWith({ music: { track: 'dark-cave' } }), answerWith({ music: { track: 'sunny-day' } })], 'kids');
  assert.equal(result.repairs, 1);
  assert.match(text.requests[1]!.prompt, /project\.music: a trilha "dark-cave" não está na lista oferecida/);
  assert.deepEqual(project.music, { track: 'sunny-day' });
});

test('regenerating a stored kids project offers only kids tracks and repairs a general-only one', async () => {
  const { text, result, project } = await run([answerWith({ music: { track: 'dark-cave' } }), answerWith({ music: { track: 'sunny-day' } })], undefined, { audience: 'kids' });
  assert.doesNotMatch(text.requests[0]!.prompt, /- dark-cave/);
  assert.match(text.requests[0]!.prompt, /- sunny-day/);
  assert.equal(result.repairs, 1);
  assert.match(text.requests[1]!.prompt, /a trilha "dark-cave" não está na lista oferecida/);
  assert.deepEqual(project.music, { track: 'sunny-day' });
});

const CURRENT = scriptShapeOf({
  chapters: ['A'],
  lines: [
    { id: '01', chapter: 1, speaker: 'bia', text: 'Oi, gente.' },
    { id: '02', chapter: 1, speaker: 'caio', text: 'Olha só.', music: { file: 'minha.mp3' } },
  ],
});
const revise = (kind: string, lines: object[]) => revisedScript(JSON.stringify({ lines }), ScriptRevision.fromJson({ kind, lineIds: ['02'] }), { script: CURRENT });

test('a rewrite keeps the music the person set on the line; the answer may change it', () => {
  const kept = revise('rewrite', [{ id: '02', chapter: 1, speaker: 'caio', text: 'Outra fala.' }]);
  assert.deepEqual(kept.script?.lines[1]?.music, { file: 'minha.mp3' });
  const changed = revise('rewrite', [{ id: '02', chapter: 1, speaker: 'caio', text: 'Outra fala.', music: false }]);
  assert.equal(changed.script?.lines[1]?.music, false);
});

test('staging keeps the music the person set, and an echoed "music" is not an unknown field', () => {
  const staged = revise('stage', [{ id: '02', chapter: 1, speaker: 'caio', text: 'Olha só.', music: { track: 'bunny-hop' }, pose: 'wave' }]);
  assert.deepEqual(staged.problems, []);
  assert.deepEqual(staged.script?.lines[1]?.music, { file: 'minha.mp3' });
});
