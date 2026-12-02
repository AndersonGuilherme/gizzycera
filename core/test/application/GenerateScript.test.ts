import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../../src/application/use-cases/CheckProject.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { GenerateScript } from '../../src/application/use-cases/script/GenerateScript.ts';
import { CAPTION_LAYOUTS } from '../../src/domain/caption/captionLayouts.ts';
import { Episode } from '../../src/domain/episode/Episode.ts';
import { Idea } from '../../src/domain/idea/Idea.ts';
import { createLayoutRegistry } from '../../src/domain/layout/defaultLayoutRegistry.ts';
import { DiskScriptMaterials } from '../../src/infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskProjectFolder } from '../../src/infrastructure/disk/DiskProjectFolder.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';
import { FakeTextProvider } from '../doubles/FakeTextProvider.ts';

const CORE = fileURLToPath(new URL('../../', import.meta.url));
const CAST_FOLDERS = ['presets/present', 'presets/past', 'presets/future', 'presets/creatures', 'example'].map((folder) => join(CORE, 'casts', folder));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: CAST_FOLDERS, scenes: join(CORE, 'presets', 'scenes') });
const rigs = new RigCatalogFromRegistry(rigRegistry);
const repository = new DiskProjectRepository({ catalog: rigs });
const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });

const FIXTURES = join(CORE, 'test/fixtures/ai');
// A 30 s story idea and a valid answer for it: a narrator defined in the answer plus two presets.
const IDEA = JSON.parse(readFileSync(join(FIXTURES, 'story-idea.json'), 'utf8'));
const VALID = JSON.parse(readFileSync(join(FIXTURES, 'story-answer.json'), 'utf8'));
const NARRATOR = VALID.cast[0];

// The same answer with a speaker outside the cast and a pose that does not exist.
const INVALID = structuredClone(VALID);
INVALID.script.lines[2]!.speaker = 'zeca';
(INVALID.script.lines[1] as Record<string, unknown>).pose = 'dance';

function generator(answers: readonly unknown[], cut: readonly number[] = []) {
  const text = new FakeTextProvider(answers, cut);
  const generate = new GenerateScript({ text, materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check });
  return { text, generate };
}

async function withFolder(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-generate-'));
  try {
    await use(join(parent, 'projeto'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

const readJson = async (folder: string, file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'));
const exists = (path: string) => access(path).then(() => true, () => false);

test('a valid first answer becomes a project folder that passes the check, after a single call', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder });
    assert.equal(text.requests.length, 1);
    assert.equal(result.repairs, 0);
    assert.deepEqual(result.usage, { calls: 1, inputTokens: 1000, outputTokens: 200 });
    assert.deepEqual(await readJson(folder, 'project.json'), {
      version: 2, title: 'E se os gatos falassem?', format: 'story', language: 'pt-BR', aspect: '9:16',
      cast: ['narrator', 'bia', 'caio'], voice: { provider: 'qwen' },
    });
    assert.deepEqual(await readJson(folder, 'script.json'), VALID.script);
    assert.deepEqual(await readJson(folder, 'idea.json'), IDEA);
    // The preset is copied whole; it has no voice style, so it gets the language's default.
    const preset = JSON.parse(await readFile(join(CORE, 'casts/presets/present/bia.json'), 'utf8'));
    assert.deepEqual(await readJson(folder, 'cast/bia.json'), { ...preset, voice: { ...preset.voice, style: 'Fale em português do Brasil, com sotaque brasileiro, de forma natural' } });
    assert.deepEqual(await readJson(folder, 'cast/narrator.json'), NARRATOR);
    assert.deepEqual(check.run(await repository.load(folder)).errors, []);
  });
});

test('an invalid first answer gets its readable errors back and the corrected one is saved', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([INVALID, VALID]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder });
    assert.equal(text.requests.length, 2);
    assert.equal(result.repairs, 1);
    assert.deepEqual(result.usage, { calls: 2, inputTokens: 2000, outputTokens: 400 });
    const repair = text.requests[1]!;
    assert.ok(repair.prompt.startsWith(text.requests[0]!.prompt), 'the repair keeps the whole first prompt');
    assert.ok(repair.prompt.includes(`# Your previous answer\n<previous-answer>\n${JSON.stringify(INVALID)}\n</previous-answer>`));
    assert.equal(repair.stablePrefix, text.requests[0]!.prompt.length, 'the first prompt is the cached prefix of the repair');
    assert.equal(repair.maxTokens, 11_000, 'an answer that was not cut keeps the limit');
    assert.match(repair.prompt, /- script\.json › lines\[1\]\.pose: "dance" inválido \(use neutral, explain/);
    assert.match(repair.prompt, /Answer again with the whole corrected JSON object\.$/);
    assert.equal(repair.system, text.requests[0]!.system);
    assert.deepEqual(await readJson(folder, 'script.json'), VALID.script);
  });
});

test('the cast and speaker problems found after the schema also go back to the AI', async () => {
  await withFolder(async (folder) => {
    const speakerOnly = structuredClone(VALID);
    speakerOnly.script.lines[2]!.speaker = 'zeca';
    const { text, generate } = generator([speakerOnly, '```json\n' + JSON.stringify(VALID) + '\n```']);
    await generate.run(Idea.fromJson(IDEA), { folder });
    assert.match(text.requests[1]!.prompt, /- script\.json › lines\[2\]\.speaker: .*zeca/);
    assert.equal(text.requests.length, 2, 'a fenced JSON answer is accepted');
  });
});

test('still invalid after 3 repair rounds: a readable pt-BR error, 4 calls, the last answer kept beside the folder, the folder untouched', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator(['isto não é JSON', { project: {}, cast: ['ninguem'], script: {} }, INVALID]);
    await assert.rejects(generate.run(Idea.fromJson(IDEA), { folder }), (error: Error) => {
      assert.equal(error.name, 'ScriptGenerationError');
      assert.match(error.message, /^a IA não chegou a um roteiro válido depois de 3 rodada\(s\) de correção\. Problemas da última resposta:\n- /);
      assert.match(error.message, /lines\[1\]\.pose: "dance" inválido/);
      assert.ok(error.message.endsWith(`a última resposta e a lista de problemas ficaram em ${folder}.draft; a pasta do projeto não foi alterada`), error.message);
      assert.doesNotMatch(error.message, /at .*\.ts:\d+/);
      return true;
    });
    assert.equal(text.requests.length, 4);
    assert.match(text.requests[1]!.prompt, /- a resposta não é um JSON válido/);
    assert.match(text.requests[2]!.prompt, /- cast\[0\]: personagem pronto "ninguem" não existe/);
    assert.match(text.requests[2]!.prompt, /- cast: a ideia pede o personagem "bia", que ficou de fora/);
    assert.equal(await exists(folder), false);
    assert.deepEqual(await readJson(`${folder}.draft`, 'answer.json'), INVALID);
    const problems = await readFile(join(`${folder}.draft`, 'problems.txt'), 'utf8');
    assert.match(problems, /^script\.json › lines\[1\]\.pose: "dance" inválido/m);
  });
});

test('the prompt carries the rules, the idea, the format guide, the answer schema and the presets', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder });
    const [{ system, prompt, maxTokens, json }] = text.requests as [typeof text.requests[0]];
    assert.match(system, /single JSON object/);
    assert.match(system, /Never imitate, copy or reference any specific existing video, channel, creator/);
    assert.match(system, /Brazilian Portuguese \(pt-BR\)/);
    assert.equal(maxTokens, 11_000);
    assert.equal(json, true);
    const sections = ['# Idea', '# Format guide', '# Answer', '# Cast presets', '# Rigs and parameters', '# Voices:', '# Vector backgrounds:', '# Scene presets', '# Scene elements library (use only these ids)'];
    const positions = sections.map((section) => prompt.indexOf(section));
    assert.ok(positions.every((position) => position >= 0), JSON.stringify(positions));
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'the sections come in order');
    assert.match(prompt, /- target duration: 30 s \(about 54 words of speech in total\)/);
    assert.match(prompt, /- theme: E se os gatos acordassem falando\?/);
    assert.match(prompt, /- cast: use these cast presets: bia, caio/);
    assert.match(prompt, /- scenes: choose the backgrounds and scene presets that fit/);
    ['touch', 'highFive', 'holdHands', 'release', 'hug', 'tickle'].forEach((name) => assert.match(prompt, new RegExp(name)), 'the guide and the schema name the contact');
    const guide = (await readFile(join(CORE, 'formats/story/guide.pt-BR.md'), 'utf8')).trim();
    // The guide goes between tags, its headings two levels down: they never read as the prompt's own sections.
    assert.ok(prompt.includes(`# Format guide\n<format-guide>\n${guide.replace(/^#/gm, '###')}\n</format-guide>`));
    assert.match(prompt, /^### Guia do formato história \(pt-BR\)$/m);
    assert.match(prompt, /^#### Estrutura$/m);
    assert.doesNotMatch(prompt, /^#{1,2} (Estrutura|Ritmo|Originalidade)/m);
    assert.equal(text.requests[0]!.stablePrefix, prompt.length);
    assert.match(prompt, /audience's pacing/, 'the prompt says what the audience pacing means for the camera');
    assert.match(prompt, /1,8 palavras por segundo/);
    assert.match(prompt, /\{"type":"object","properties":\{"project":/);
    // The expressions are written once under "$defs" (a line, a reaction and a character refer to them).
    assert.match(prompt, /"defaultExpression":\{"\$ref":"#\/\$defs\/expression"\}/);
    assert.match(prompt, /"expression":\{"enum":\["neutral","happy"/);
    assert.match(prompt, /No object takes keys beyond the ones its schema lists\./);
    assert.match(prompt, /- ball \(bola; toys; motions: none; can be held\)/);
    assert.match(prompt, /- cat \(gato; quadruped; motions: idle, walk\)/);
    assert.match(prompt, /- bia: Bia, streamer animada que narra a própria vida em voz alta \(rig gizzy, voice vivian\)/);
    assert.match(prompt, /- lia: Lia, mentora de tecnologia \(rig lia-style, voice vivian\)/);
    assert.match(prompt, /## rig "gizzy"\n- species: human \| zombie/);
    assert.match(prompt, /- eyeScale: number from 0\.8 to 1\.4 \(default 1\)/);
    assert.match(prompt, /# Voices: vivian, aiden, ono_anna, ryan, sohee, uncle_fu\n/);
    assert.match(prompt, /# Vector backgrounds: room, street, field/);
    assert.match(prompt, /- castle-rain \(castelo sob chuva: Céu fechado sobre o castelo, chuva caindo e cores frias\.\): \{"type":"scenario","background":\{"vector":"medieval-castle"/);
  });
});

test('asked scenes narrow the scene presets; an English idea gets the English guide', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    const idea = Idea.fromJson({ ...IDEA, language: 'en', cast: undefined, scenes: ['castle-rain', 'street'] });
    await generate.run(idea, { folder });
    const { system, prompt } = text.requests[0]!;
    assert.match(system, /English \(en\)/);
    assert.match(prompt, /- scenes: use these backgrounds or scene presets: castle-rain, street/);
    assert.match(prompt, /- castle-rain \(/);
    assert.doesNotMatch(prompt, /- cave-campfire \(/);
    assert.match(prompt, /2\.2 words per second/);
    assert.match(prompt, /- cast: choose from the cast presets below or create new characters/);
  });
});

test('an idea that asks for a preset that does not exist fails before any paid call', async () => {
  const { text, generate } = generator([VALID]);
  const idea = Idea.fromJson({ ...IDEA, cast: ['bia', 'zeca'], scenes: ['praia'] });
  await assert.rejects(generate.estimate(idea), { name: 'DomainError', message: /^ideia inválida:\n- cast\[1\]: "zeca" não existe \(use .*bia/ });
  await assert.rejects(generate.run(idea, { folder: '/nao/usada' }), /- scenes\[0\]: "praia" não existe \(use room, street/);
  assert.equal(text.requests.length, 0);
});

test('the estimate before the call: the first call, and the most with 3 repairs, each cut at a limit that grows', async () => {
  const { text, generate } = generator([VALID]);
  const { firstCall, maximum } = await generate.estimate(Idea.fromJson(IDEA));
  assert.equal(text.requests.length, 0, 'estimating calls nothing');
  // The fake prices one dollar per million characters of request and per million output tokens.
  const base = (firstCall.dollars() ?? 0) * 1_000_000 - 11_000;
  // Repair k resends the base plus the previous answer at its whole limit (4 characters per token), with a grown limit.
  const limits = [11_000, 16_500, 24_750, 37_125];
  const repairs = [1, 2, 3].map((round) => base + limits[round - 1]! * 4 + limits[round]!);
  const extra = (maximum.dollars() ?? 0) * 1_000_000 - base - 11_000 - repairs.reduce((sum, cost) => sum + cost, 0);
  assert.ok(extra > 0 && extra < 3 * 400, `the repair text: ${extra}`);
});

test('a cut answer is a problem of its own and the repair gets 1.5 times the room', async () => {
  await withFolder(async (folder) => {
    const cut = JSON.stringify(VALID).slice(0, 200);
    const { text, generate } = generator([cut, VALID], [0]);
    await generate.run(Idea.fromJson(IDEA), { folder });
    const repair = text.requests[1]!;
    assert.equal(repair.maxTokens, 16_500);
    assert.match(repair.prompt, /- a resposta foi cortada no limite de 11000 tokens de saída: responda com o JSON inteiro, mais enxuto\n- a resposta não é um JSON válido/);
  });
});

test('a character id that is not a valid id never becomes a path: it is a problem sent back', async () => {
  await withFolder(async (folder) => {
    const escape = structuredClone(VALID);
    escape.cast[0] = { ...NARRATOR, id: '../../fora' };
    const { text, generate } = generator([escape, VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder });
    assert.match(text.requests[1]!.prompt, /- cast\[0\]\.id: id de personagem "\.\.\/\.\.\/fora" inválido/);
    assert.equal(await exists(join(folder, '..', 'fora.json')), false);
  });
});

test('a new rigged character with a parameter the rig does not have is a readable problem from the real loader', async () => {
  await withFolder(async (folder) => {
    const zeca = { id: 'zeca', name: 'Zeca', rig: 'gizzy', parameters: { outfit: 'pijama', skin: 'roxo' }, voice: { id: 'eric' }, defaultExpression: 'happy' };
    const answer = structuredClone(VALID);
    answer.cast.push(zeca);
    const { text, generate } = generator([answer, VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder });
    assert.match(text.requests[1]!.prompt, /- cast\/zeca\.json › parameters\.outfit: .*pijama/);
    assert.match(text.requests[1]!.prompt, /- cast\/zeca\.json › parameters\.skin: .*roxo/);
  });
});

test('the JSON is found inside prose or a fence in the middle of the text', async () => {
  for (const answer of [`Claro! Aqui está o roteiro:\n${JSON.stringify(VALID)}\nEspero que goste.`, `Segue:\n\n\`\`\`json\n${JSON.stringify(VALID, null, 2)}\n\`\`\`\nQualquer coisa, me avise.`]) {
    await withFolder(async (folder) => {
      const { text, generate } = generator([answer]);
      await generate.run(Idea.fromJson(IDEA), { folder });
      assert.equal(text.requests.length, 1, answer.slice(0, 20));
    });
  }
});

test('an English project gets the English default style on presets without one', async () => {
  await withFolder(async (folder) => {
    const { generate } = generator([VALID]);
    await generate.run(Idea.fromJson({ ...IDEA, language: 'en' }), { folder });
    assert.equal((await readJson(folder, 'cast/caio.json')).voice.style, 'Speak in natural American English');
    assert.equal((await readJson(folder, 'cast/narrator.json')).voice.style, NARRATOR.voice.style, 'a character written by the AI is kept as it came');
  });
});

test('regenerating keeps the voice the project already had', async () => {
  await withFolder(async (folder) => {
    const { generate } = generator([VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder, voice: { provider: 'qwen', model: '0.6b' } });
    assert.deepEqual((await readJson(folder, 'project.json')).voice, { provider: 'qwen', model: '0.6b' });
  });
});

test('each call is announced before it is made: call 1 of 4, then 2 of 4 for the repair', async () => {
  await withFolder(async (folder) => {
    const { generate } = generator([INVALID, VALID]);
    const calls: Array<[number, number]> = [];
    await generate.run(Idea.fromJson(IDEA), { folder, onCall: (call, most) => calls.push([call, most]) });
    assert.deepEqual(calls, [[1, 4], [2, 4]]);
  });
});

test('an aborted signal stops before the next call and never saves the folder', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([INVALID, VALID]);
    const controller = new AbortController();
    const run = generate.run(Idea.fromJson(IDEA), { folder, signal: controller.signal, onCall: (call) => (call === 2 ? controller.abort() : undefined) });
    await assert.rejects(run, { name: 'AbortError' });
    assert.equal(text.requests.length, 1);
    assert.equal(await exists(folder), false);
    assert.equal(await exists(`${folder}.draft`), false);
  });
});

test('an answer that arrives after the abort is not saved', async () => {
  await withFolder(async (folder) => {
    const controller = new AbortController();
    const text = new FakeTextProvider([VALID]);
    const late = { generate: async (request: Parameters<typeof text.generate>[0]) => { const answer = await text.generate(request); controller.abort(); return answer; }, estimate: text.estimate.bind(text) };
    const generate = new GenerateScript({ text: late, materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check });
    await assert.rejects(generate.run(Idea.fromJson(IDEA), { folder, signal: controller.signal }), { name: 'AbortError' });
    assert.equal(await exists(folder), false);
  });
});

test('the signal goes down to the text provider with each call (it can stop the call in flight)', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([INVALID, VALID]);
    const controller = new AbortController();
    await generate.run(Idea.fromJson(IDEA), { folder, signal: controller.signal });
    assert.deepEqual(text.signals, [controller.signal, controller.signal]);
  });
});
test('an answer may ask for gentle motion (a sensitive audience): project.json keeps it; the prompt offers it', async () => {
  await withFolder(async (folder) => {
    const gentle = { ...VALID, project: { ...VALID.project, motion: 'gentle' } };
    const { text, generate } = generator([gentle]);
    await generate.run(Idea.fromJson(IDEA), { folder });
    assert.equal((await readJson(folder, 'project.json')).motion, 'gentle');
    assert.match(text.requests[0]!.prompt, /optional "motion"/);
  });
});

// The valid answer with a kite in its opening scene: `kite` is in the library, `kiet` is not.
function withProp(prop: string) {
  const answer = structuredClone(VALID);
  answer.script.lines[0].scene.props = [{ prop, id: 'pipa', position: 'far-right' }];
  return answer;
}

test('a prop the library does not have goes back to the AI with the close matches, and the corrected answer is saved', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([withProp('kiet'), withProp('kite')]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder });
    assert.equal(result.repairs, 1);
    assert.match(text.requests[1]!.prompt, /objeto "kiet" não existe na biblioteca/);
    assert.match(text.requests[1]!.prompt, /kite/);
    assert.deepEqual((await readJson(folder, 'script.json')).lines[0].scene.props, [{ prop: 'kite', id: 'pipa', position: 'far-right' }]);
  });
});

// A long-episode answer: a hook, the title card, 4 scenes of 5 lines of 10 words (≈ 30 s each) and a closing question.
function episodeAnswer() {
  const answer = structuredClone(VALID);
  const room = { type: 'scenario', background: { vector: 'room' }, characters: [] };
  const street = { type: 'scenario', background: { vector: 'street' }, characters: [{ character: 'bia', position: 'left' }, { character: 'caio', position: 'right' }] };
  const story = Array.from({ length: 20 }, (_, index) => ({
    id: `s${index + 1}`, chapter: 2 + Math.floor(index / 10), speaker: index % 2 === 0 ? 'bia' : 'caio',
    text: `Hoje o gato número ${index + 1} pediu mais um pote de ração.`, ...(index % 5 === 0 ? { scene: street } : {}),
  }));
  answer.script = {
    chapters: ['Gancho', 'O começo', 'O fim', 'Fecho'],
    lines: [
      { id: 'h1', chapter: 1, speaker: 'narrator', text: 'Um gato falante derrubou a cidade inteira!', scene: room },
      { id: 't1', chapter: 1, speaker: 'narrator', text: 'Quem derrubou a cidade? Vamos voltar.', scene: { type: 'series-title', question: 'Quem derrubou a cidade?' } },
      ...story,
      { id: 'c1', chapter: 4, speaker: 'narrator', text: 'E você, o que pediria ao seu gato?' },
    ],
  };
  answer.episode = { hook: { from: 'h1', to: 'h1' }, title: { from: 't1', to: 't1' }, closing: { from: 'c1', to: 'c1' } };
  return answer;
}

test('a whole episode: the blocks of the answer and the parts cut between the title and the closing, saved as episode.json', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([episodeAnswer()]);
    const result = await generate.run(Idea.fromJson({ ...IDEA, targetSeconds: 180, episode: { mode: 'whole' } }), { folder });
    assert.equal(result.repairs, 0, text.requests[1]?.prompt.split('# Problems found')[1]);
    const episode = await readJson(folder, 'episode.json');
    assert.deepEqual(result.files.episode, episode);
    assert.equal(episode.mode, 'whole');
    assert.deepEqual(episode.blocks, episodeAnswer().episode);
    assert.ok(episode.parts.length >= 2, JSON.stringify(episode.parts));
    assert.deepEqual(episode.parts[0], { id: 'part-1', from: 's1', to: 's10', status: 'draft' });
    assert.equal(episode.parts.at(-1).to, 's20');
    const lineIds = episodeAnswer().script.lines.map((line: { id: string }) => line.id);
    assert.doesNotThrow(() => Episode.of(episode, lineIds));
    assert.deepEqual((await repository.load(folder)).episode()?.toJson(), episode);
    const { prompt } = text.requests[0]!;
    assert.match(prompt, /^### Guia do episódio longo \(pt-BR\)$/m, 'the episode guide joins the format guide');
    assert.ok(prompt.indexOf('### Guia do formato história') < prompt.indexOf('### Guia do episódio longo') && prompt.indexOf('### Guia do episódio longo') < prompt.indexOf('</format-guide>'));
    assert.doesNotMatch(prompt, /Episódio para crianças/, 'no kids variant without the kids audience');
    assert.match(prompt, /"episode"/, 'the answer line names the blocks');
    ['"series-title"', '"screen"', '"gauges"'].forEach((name) => assert.ok(prompt.includes(name), name));
  });
});

test('a kids whole episode gets the kids variant of the episode guide', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([episodeAnswer()]);
    await generate.run(Idea.fromJson({ ...IDEA, targetSeconds: 180, episode: { mode: 'whole' } }), { folder, audience: 'kids' });
    assert.match(text.requests[0]!.prompt, /^### Episódio para crianças \(pt-BR\)$/m);
  });
});

test('an episode part by part: one draft part over every line, and no blocks', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    await generate.run(Idea.fromJson({ ...IDEA, episode: { mode: 'following' } }), { folder });
    assert.deepEqual(await readJson(folder, 'episode.json'), { version: 1, mode: 'following', parts: [{ id: 'part-1', from: '01', to: '03', status: 'draft' }] });
    assert.match(text.requests[0]!.prompt, /### Guia do episódio longo/);
    assert.doesNotMatch(text.requests[0]!.prompt, /"episode"/, 'no blocks are asked for part by part');
  });
});

test('an idea without an episode: no episode.json, and the request is byte-identical to the one before episodes', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder });
    assert.equal(await exists(join(folder, 'episode.json')), false);
    assert.equal('episode' in result.files, false);
    // The SHA-256 of the whole request (system, prompt, limits): the one before the long-episode guide existed, with
    // only the story guide and the answer reference grown since (each line's voice `direction` and `performedBy`, the episode sounds, the
    // crowd, and the pose, expression and sound lists written once under "$defs"; the guide's crowd bullet, a beat's crowd that gives only what changes, a beat's gauges, a tag gauge's true, the phone's status, photo and sheet, the crowd's look (and the library's lines on looks, the phone's extras and the tag gauge), a line's silence, and a direction only where the delivery matters; the Bologna backgrounds and scenes in the lists; the rig's elder, tonsure and veil, and the period outfits; the big text's centred align; the water lab at dawn; the trestle bench in the props and the 1280 school; the big text's center-low; the large phone; a prop's label and a character's badge; the sad, proud and embarrassed expressions; the hands-in-pocket pose; a line performed by a series clip; the play bakery; the goalkeeper, reach-up and head-tilt poses; the play bakery sounds).
    const digest = createHash('sha256').update(JSON.stringify(text.requests[0])).digest('hex');
    assert.equal(digest, 'a67505e6a6e2ab03ce3e1f2c29621c66d3beae30988f1fc9b3419e90bb1dc8e3');
  });
});

test('the idea refuses an unknown episode mode', () => {
  assert.throws(() => Idea.fromJson({ ...IDEA, episode: { mode: 'live' } }), /episode\.mode: "live" inválido \(use whole, following\)/);
  assert.throws(() => Idea.fromJson({ ...IDEA, episode: 'whole' }), /episode: /);
  assert.throws(() => Idea.fromJson({ ...IDEA, episode: { mode: 'whole', parts: 3 } }), /episode\.parts: campo desconhecido/);
  assert.deepEqual(Idea.fromJson({ ...IDEA, episode: { mode: 'following' } }).episode(), { mode: 'following' });
  assert.equal(Idea.fromJson(IDEA).episode(), undefined);
});

test('a whole episode answer without its blocks goes back to the AI, and the corrected one is saved', async () => {
  await withFolder(async (folder) => {
    const missing = episodeAnswer();
    delete missing.episode;
    const partial = episodeAnswer();
    delete partial.episode.closing;
    const { text, generate } = generator([missing, partial, episodeAnswer()]);
    const result = await generate.run(Idea.fromJson({ ...IDEA, targetSeconds: 180, episode: { mode: 'whole' } }), { folder });
    assert.equal(result.repairs, 2);
    assert.match(text.requests[1]!.prompt, /- episode: a resposta de um episódio inteiro precisa de "episode" com "hook", "title" e "closing"/);
    assert.match(text.requests[2]!.prompt, /- episode\.closing: obrigatório/);
    assert.doesNotMatch(text.requests[2]!.prompt, /- episode\.hook: obrigatório/);
    assert.deepEqual((await readJson(folder, 'episode.json')).blocks, episodeAnswer().episode);
  });
});

test('part by part, an answer needs no blocks', async () => {
  await withFolder(async (folder) => {
    const { text, generate } = generator([VALID]);
    await generate.run(Idea.fromJson({ ...IDEA, episode: { mode: 'following' } }), { folder });
    assert.equal(text.requests.length, 1);
  });
});

test('regenerating a whole episode into its folder keeps the published records of the parts whose ids still exist', async () => {
  await withFolder(async (folder) => {
    const published = { at: '2026-11-30T10:00:00.000Z', lines: 'abc', voices: 'def' };
    const old = { version: 1, mode: 'whole', parts: [
      { id: 'part-1', from: 's1', to: 's10', status: 'published', published },
      { id: 'part-3', from: 's16', to: 's20', status: 'published', published },
    ] };
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'episode.json'), JSON.stringify(old));
    const { generate } = generator([episodeAnswer()]);
    const result = await generate.run(Idea.fromJson({ ...IDEA, targetSeconds: 180, episode: { mode: 'whole' } }), { folder });
    const saved = await readJson(folder, 'episode.json');
    assert.deepEqual(saved.parts[0], { id: 'part-1', from: 's1', to: 's10', status: 'published', published });
    assert.deepEqual(saved.parts[1], { id: 'part-2', from: 's11', to: 's20', status: 'draft' }, 'a part that was never published stays a draft');
    assert.equal(saved.parts.length, 2, 'a published part whose id is gone is not brought back');
    assert.deepEqual(result.files.episode, saved);
  });
});

test('a broken old episode.json keeps nothing and does not stop the regeneration', async () => {
  await withFolder(async (folder) => {
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'episode.json'), '{ quebrado');
    const { generate } = generator([episodeAnswer()]);
    await generate.run(Idea.fromJson({ ...IDEA, targetSeconds: 180, episode: { mode: 'whole' } }), { folder });
    assert.ok((await readJson(folder, 'episode.json')).parts.every((part: { status: string }) => part.status === 'draft'));
  });
});
