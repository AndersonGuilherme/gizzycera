import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revisedScript, scriptShapeOf } from '../../src/application/use-cases/script/revisionMerge.ts';
import { Episode, type EpisodeJson } from '../../src/domain/episode/Episode.ts';
import { ScriptRevision } from '../../src/domain/idea/ScriptRevision.ts';

const CURRENT = scriptShapeOf({
  chapters: ['Começo'],
  lines: [
    { id: '01', chapter: 1, speaker: 'bia', text: 'Oi, gente.', scene: { type: 'scenario', background: { vector: 'room' } } },
    { id: '02', chapter: 1, speaker: 'caio', text: 'Olha só isso aqui.', pronunciation: 'Ólha só isso aqui', holdAfter: 0.5, sfx: 'pop', reading: 'devagar' },
    { id: '03', chapter: 1, speaker: 'bia', text: 'Que coisa estranha.' },
  ],
});

const revision = (json: unknown) => ScriptRevision.fromJson(json);
const answer = (json: unknown) => JSON.stringify(json);

test('the current script must be a script.json with lines that have ids', () => {
  assert.throws(() => scriptShapeOf({ chapters: [] }), /o roteiro atual precisa de "lines"/);
  assert.throws(() => scriptShapeOf({ lines: [{ text: 'sem id' }] }), /lines\[0\]: cada fala precisa de um "id"/);
  assert.deepEqual(scriptShapeOf({ lines: [] }).chapters, []);
});

test('whole: the answer is the new script, chapters and lines', () => {
  const next = { chapters: ['Um', 'Dois'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Novo.' }] };
  assert.deepEqual(revisedScript(`Aqui está:\n${answer(next)}`, revision({ kind: 'whole' }), { script: CURRENT }), { script: next, problems: [] });
  assert.deepEqual(revisedScript(answer({ lines: [] }), revision({ kind: 'whole' }), { script: CURRENT }).problems, ['a resposta precisa de "chapters" (uma lista de nomes de capítulo)']);
});

test('an answer that is not a JSON object with "lines" is a problem', () => {
  assert.match(revisedScript('nada disso', revision({ kind: 'whole' }), { script: CURRENT }).problems[0]!, /^a resposta não é um JSON válido/);
  assert.deepEqual(revisedScript(answer({ falas: [] }), revision({ kind: 'continue', count: 1 }), { script: CURRENT }).problems, ['a resposta precisa de "lines" (uma lista de falas)']);
});

test('continue: exactly the lines asked for go at the end, with new ids after the last number', () => {
  const lines = [{ id: 'x', chapter: 1, speaker: 'caio', text: 'E então?' }, { chapter: 1, speaker: 'bia', text: 'Fim.' }];
  const { script, problems } = revisedScript(answer({ lines }), revision({ kind: 'continue', count: 2 }), { script: CURRENT });
  assert.deepEqual(problems, []);
  assert.deepEqual(script!.lines.map(({ id }) => id), ['01', '02', '03', '04', '05']);
  assert.equal(script!.lines[4]!.text, 'Fim.');
  assert.deepEqual(script!.chapters, ['Começo']);
  assert.deepEqual(revisedScript(answer({ lines }), revision({ kind: 'continue', count: 3 }), { script: CURRENT }).problems, ['a resposta precisa de exatamente 3 fala(s) nova(s) em "lines" (vieram 2)']);
});

test('rewrite: the chosen lines are replaced in place, by id; a missing or extra line is a problem', () => {
  const rewritten = { lines: [{ id: '03', chapter: 1, speaker: 'bia', text: 'Estranho!' }, { id: '01', chapter: 1, speaker: 'bia', text: 'Olá!' }] };
  const { script, problems } = revisedScript(answer(rewritten), revision({ kind: 'rewrite', lineIds: ['01', '03'] }), { script: CURRENT });
  assert.deepEqual(problems, []);
  assert.deepEqual(script!.lines.map(({ text }) => text), ['Olá!', 'Olha só isso aqui.', 'Estranho!']);
  const wrong = { lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Olá!' }, { id: '02', chapter: 1, speaker: 'caio', text: 'Ei.' }] };
  assert.deepEqual(revisedScript(answer(wrong), revision({ kind: 'rewrite', lineIds: ['01', '03'] }), { script: CURRENT }).problems, [
    'a resposta precisa da fala "03" (devolva cada fala pedida, com o mesmo id)',
    'a fala "02" não foi pedida: devolva só as falas 01, 03',
  ]);
});

test('stage: the words of each line stay; brackets for beats may be added', () => {
  const staged = { lines: [{ id: '02', chapter: 1, speaker: 'caio', text: 'Olha só [isso] aqui.', pose: 'point', beats: [{ expression: 'surprised' }] }] };
  const { script, problems } = revisedScript(answer(staged), revision({ kind: 'stage', lineIds: ['02'] }), { script: CURRENT });
  assert.deepEqual(problems, []);
  assert.equal(script!.lines[1]!.pose, 'point');
  const changed = { lines: [{ id: '02', chapter: 1, speaker: 'caio', text: 'Veja isto.', pose: 'point' }] };
  assert.deepEqual(revisedScript(answer(changed), revision({ kind: 'stage', lineIds: ['02'] }), { script: CURRENT }).problems, [
    'fala 02: o texto mudou ("Veja isto."); aqui só mude cena, pose, expressão, olhar, beats e os elementos (props, extras, moves, hold, give, throw, point, wind, lights, open, touch, highFive, holdHands, release, hug); pode pôr [colchetes] nas palavras',
  ]);
});

test('stage takes only the scene, pose, expression, look, reaction, beats and the bracketed text; every other field stays', () => {
  const answer = { lines: [{ id: '02', chapter: 2, speaker: 'bia', text: 'Olha só [isso] aqui.', pose: 'point', look: 'viewer', reaction: { expression: 'happy' }, beats: [{ expression: 'surprised' }], pronunciation: 'outra', holdAfter: 3 }] };
  const { script, problems } = revisedScript(JSON.stringify(answer), revision({ kind: 'stage', lineIds: ['02'] }), { script: CURRENT });
  assert.deepEqual(problems, []);
  assert.deepEqual(script!.lines[1], {
    id: '02', chapter: 1, speaker: 'caio', text: 'Olha só [isso] aqui.', pronunciation: 'Ólha só isso aqui', holdAfter: 0.5, sfx: 'pop', reading: 'devagar',
    pose: 'point', look: 'viewer', reaction: { expression: 'happy' }, beats: [{ expression: 'surprised' }],
  });
});

test('rewrite keeps holdAfter, reading and sfx unless the answer sets them', () => {
  const kept = { lines: [{ id: '02', chapter: 1, speaker: 'caio', text: 'Veja.' }] };
  assert.deepEqual(revisedScript(JSON.stringify(kept), revision({ kind: 'rewrite', lineIds: ['02'] }), { script: CURRENT }).script!.lines[1], {
    id: '02', chapter: 1, speaker: 'caio', text: 'Veja.', holdAfter: 0.5, sfx: 'pop', reading: 'devagar',
  });
  const set = { lines: [{ id: '02', chapter: 1, speaker: 'caio', text: 'Veja.', holdAfter: 1, sfx: 'ding' }] };
  const line = revisedScript(JSON.stringify(set), revision({ kind: 'rewrite', lineIds: ['02'] }), { script: CURRENT }).script!.lines[1]!;
  assert.deepEqual([line.holdAfter, line.sfx, line.reading], [1, 'ding', 'devagar']);
});

test('a line that comes twice in the answer is a problem sent back', () => {
  const twice = { lines: [{ id: '02', chapter: 1, speaker: 'caio', text: 'A.' }, { id: '02', chapter: 1, speaker: 'caio', text: 'B.' }] };
  assert.deepEqual(revisedScript(JSON.stringify(twice), revision({ kind: 'rewrite', lineIds: ['02'] }), { script: CURRENT }).problems, ['a fala "02" aparece duas vezes na resposta: devolva cada fala uma vez só']);
});

// Line 01 staged before: the lights went off on it.
const LIGHTS_OFF = scriptShapeOf({
  chapters: ['Começo'],
  lines: [
    { id: '01', chapter: 1, speaker: 'bia', text: 'Oi.', lights: 'off', wind: { strength: 1 }, sfx: 'pop', scene: { type: 'scenario', background: { vector: 'room' }, characters: [] } },
  ],
});

test('staging keeps the moves and stage changes the answer brings and drops the old ones', () => {
  const merged = revisedScript('{"lines":[{"id":"01","text":"Oi.","moves":[{"who":"ball","path":"fall"}]}]}', revision({ kind: 'stage', lineIds: ['01'] }), { script: LIGHTS_OFF });
  assert.deepEqual(merged.problems, []);
  const line = merged.script!.lines[0]!;
  assert.deepEqual(line.moves, [{ who: 'ball', path: 'fall' }]);
  assert.equal(line.lights, undefined);
  assert.equal(line.wind, undefined);
  assert.equal(line.sfx, 'pop', 'the sound stays as the person wrote it');
});

test('staging takes every element field from the answer: props, extras, moves, hold, give, throw, point, wind, lights, open', () => {
  const fields = {
    moves: [{ who: 'gato', path: 'enter-left' }], hold: { character: 'bia', prop: 'bola' }, give: { from: 'bia', to: 'caio', prop: 'bola' },
    throw: { character: 'bia', prop: 'bola', to: 'right' }, point: { character: 'bia', at: 'gato' }, wind: { strength: 0.4 }, lights: 'dim', open: { prop: 'porta' },
    props: [{ id: 'bola', remove: true }], extras: [{ id: 'gato', position: 'left' }],
  };
  const merged = revisedScript(JSON.stringify({ lines: [{ id: '01', text: 'Oi.', ...fields }] }), revision({ kind: 'stage', lineIds: ['01'] }), { script: LIGHTS_OFF });
  assert.deepEqual(merged.problems, []);
  assert.deepEqual(merged.script?.lines[0], { id: '01', chapter: 1, speaker: 'bia', sfx: 'pop', text: 'Oi.', ...fields });
});

test('stage: an answer key that is no line field is a problem sent back, never dropped in silence', () => {
  const staged = { lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.', move: [{ who: 'ball', path: 'fall' }], windy: true }] };
  assert.deepEqual(revisedScript(JSON.stringify(staged), revision({ kind: 'stage', lineIds: ['01'] }), { script: LIGHTS_OFF }).problems, [
    'fala 01: campo desconhecido "move" (aqui só valem scene, pose, expression, look, reaction, beats, text, shot, props, extras, moves, hold, give, throw, point, wind, lights, open, touch, highFive, holdHands, release, hug)',
    'fala 01: campo desconhecido "windy" (aqui só valem scene, pose, expression, look, reaction, beats, text, shot, props, extras, moves, hold, give, throw, point, wind, lights, open, touch, highFive, holdHands, release, hug)',
  ]);
});

const scene = { type: 'scenario', background: { vector: 'room' }, characters: [] };
const numbered = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_value, index) => String(from + index).padStart(2, '0'));
// 22 lines in two parts (01–11 and 12–22), each opening a scene.
const EPISODE_SCRIPT = scriptShapeOf({
  chapters: ['Um', 'Dois'],
  lines: numbered(1, 22).map((id) => ({ id, chapter: 1, speaker: 'bia', text: `Fala ${id}.`, ...(['01', '12'].includes(id) ? { scene } : {}) })),
});
const TWO_PARTS: EpisodeJson = { version: 1, mode: 'following', parts: [
  { id: 'part-1', from: '01', to: '11', status: 'published', published: { at: '2026-11-30T10:00:00Z', lines: 'a', voices: 'b' } },
  { id: 'part-2', from: '12', to: '22', status: 'draft' },
] };
const IN_EPISODE = { script: EPISODE_SCRIPT, episode: TWO_PARTS };
const NEW_PART = [{ id: 'x', chapter: 2, speaker: 'bia', text: 'Uma porta!', scene }, { chapter: 2, speaker: 'caio', text: 'Abre!' }, { chapter: 2, speaker: 'bia', text: 'E agora?' }];

test('part: the new lines go at the end with fresh ids, as a new draft part, and the summary is kept', () => {
  const merged = revisedScript(answer({ lines: NEW_PART, summary: 'A Bia achou uma porta.' }), revision({ kind: 'part', suggestions: 'uma porta' }), IN_EPISODE);
  assert.deepEqual(merged.problems, []);
  assert.deepEqual(merged.script!.lines.slice(-3).map(({ id }) => id), ['23', '24', '25']);
  assert.deepEqual(merged.script!.lines.slice(0, 22), EPISODE_SCRIPT.lines);
  assert.equal(merged.script!.lines[22]!.text, 'Uma porta!');
  assert.deepEqual(merged.episode!.parts.at(-1), { id: 'part-3', from: '23', to: '25', status: 'draft' });
  assert.deepEqual(merged.episode!.parts.slice(0, 2), TWO_PARTS.parts, 'the published part keeps its record');
  assert.deepEqual(merged.episode!.summary, { text: 'A Bia achou uma porta.', through: 'part-3' });
});

test('part: a first line without "scene", or a missing or long summary, goes back to the AI', () => {
  const part = revision({ kind: 'part' });
  const sceneless = NEW_PART.map(({ chapter, speaker, text }) => ({ chapter, speaker, text }));
  assert.deepEqual(revisedScript(answer({ lines: sceneless, summary: 'Ok.' }), part, IN_EPISODE).problems, ['a primeira fala da parte precisa de "scene"']);
  assert.deepEqual(revisedScript(answer({ lines: NEW_PART }), part, IN_EPISODE).problems, ['"summary" precisa de um texto de até 1200 caracteres']);
  assert.deepEqual(revisedScript(answer({ lines: NEW_PART, summary: 'x'.repeat(1201) }), part, IN_EPISODE).problems, ['"summary" precisa de um texto de até 1200 caracteres']);
  assert.deepEqual(revisedScript(answer({ lines: [], summary: 'Ok.' }), part, IN_EPISODE).problems, ['a resposta precisa de ao menos uma fala nova em "lines"']);
});

test('part: with a closing already there, the new part goes before it', () => {
  const closed: EpisodeJson = { ...TWO_PARTS, parts: [TWO_PARTS.parts[0]!, { id: 'part-2', from: '12', to: '20', status: 'draft' }], blocks: { closing: { from: '21', to: '22' } } };
  const merged = revisedScript(answer({ lines: NEW_PART, summary: 'Ok.' }), revision({ kind: 'part' }), { script: EPISODE_SCRIPT, episode: closed });
  assert.deepEqual(merged.script!.lines.map(({ id }) => id).slice(-5), ['23', '24', '25', '21', '22']);
  assert.deepEqual(merged.episode!.blocks, { closing: { from: '21', to: '22' } });
});

const HOOK = [{ chapter: 1, speaker: 'bia', text: 'Tudo caiu!', scene }, { chapter: 1, speaker: 'narrator', text: 'Mas vamos voltar um pouco.' }];
const TITLE = { chapter: 1, speaker: 'narrator', text: 'Quem derrubou a cidade?', scene: { type: 'series-title', question: 'Quem derrubou a cidade?' } };
const CLOSING = [{ chapter: 2, speaker: 'bia', text: 'Que dia!' }, { chapter: 2, speaker: 'narrator', text: 'E você, o que faria?' }];

test('blocks: the hook and title go before part 1, the closing after the last line, all with fresh ids', () => {
  const merged = revisedScript(answer({ hook: HOOK, title: TITLE, closing: CLOSING }), revision({ kind: 'blocks' }), IN_EPISODE);
  assert.deepEqual(merged.problems, []);
  const ids = merged.script!.lines.map(({ id }) => id);
  assert.deepEqual(ids, ['23', '24', '25', ...numbered(1, 22), '26', '27']);
  assert.deepEqual(merged.episode!.blocks, { hook: { from: '23', to: '24' }, title: { from: '25', to: '25' }, closing: { from: '26', to: '27' } });
  assert.deepEqual(merged.script!.lines[2], { ...TITLE, id: '25' });
  assert.deepEqual(merged.episode!.parts, TWO_PARTS.parts);
  assert.doesNotThrow(() => Episode.of(merged.episode!, ids));
});

test('blocks: blocks written again replace the old ones, whose lines are removed', () => {
  const once = revisedScript(answer({ hook: HOOK, title: TITLE, closing: CLOSING }), revision({ kind: 'blocks' }), IN_EPISODE);
  const again = revisedScript(answer({ hook: HOOK.slice(0, 1), title: TITLE, closing: CLOSING.slice(1) }), revision({ kind: 'blocks' }), { script: once.script!, episode: once.episode! });
  assert.deepEqual(again.problems, []);
  const ids = again.script!.lines.map(({ id }) => id);
  assert.deepEqual(ids, ['28', '29', ...numbered(1, 22), '30']);
  assert.deepEqual(again.episode!.blocks, { hook: { from: '28', to: '28' }, title: { from: '29', to: '29' }, closing: { from: '30', to: '30' } });
  assert.doesNotThrow(() => Episode.of(again.episode!, ids));
});

test('blocks: an answer without the hook, the title or the closing goes back to the AI', () => {
  assert.deepEqual(revisedScript(answer({ hook: [], title: 'Quem?' }), revision({ kind: 'blocks' }), IN_EPISODE).problems, [
    '"hook" precisa de uma lista de falas',
    '"title" precisa de uma fala (um objeto)',
    '"closing" precisa de uma lista de falas',
  ]);
});

test('the other kinds leave the episode alone', () => {
  assert.equal(revisedScript(answer({ lines: [{ chapter: 1, speaker: 'bia', text: 'Mais.' }] }), revision({ kind: 'continue', count: 1 }), IN_EPISODE).episode, undefined);
});

test('part and blocks refuse a script without its episode (ReviseScript refuses it before any call)', () => {
  const lines = answer({ lines: NEW_PART, summary: 'Ok.' });
  assert.throws(() => revisedScript(lines, revision({ kind: 'part' }), { script: EPISODE_SCRIPT }), /este projeto não tem episode\.json/);
  assert.throws(() => revisedScript(answer({ hook: HOOK, title: TITLE, closing: CLOSING }), revision({ kind: 'blocks' }), { script: EPISODE_SCRIPT }), /este projeto não tem episode\.json/);
});
