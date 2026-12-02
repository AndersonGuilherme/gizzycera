import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATS } from '../../../../src/domain/project/Project.ts';
import { Language } from '../../../../src/domain/values/Language.ts';
import { answerSchema, answerSchemaFor } from '../../../../src/infrastructure/ai/script/answerSchema.ts';
import { DiskScriptMaterials } from '../../../../src/infrastructure/ai/script/DiskScriptMaterials.ts';

const CORE = fileURLToPath(new URL('../../../../', import.meta.url));
const materials = new DiskScriptMaterials({
  formats: join(CORE, 'formats'),
  casts: [join(CORE, 'casts/presets/present'), join(CORE, 'casts/example')],
  scenes: join(CORE, 'presets/scenes'),
});

const RULES = {
  'pt-BR': { pace: /1,8 palavras por segundo/, originality: /Nunca imite, copie ou cite um vídeo,\s+canal/, hook: /## Um bom gancho|Gancho/ },
  en: { pace: /2\.2 words per second/, originality: /Never imitate, copy or reference any\s+specific existing video,\s+channel/, hook: /## A good hook|Hook/ },
} as const;

test('every format has a guide in pt-BR and in English, with the pace, the hook and the originality rule', async () => {
  const pairs = FORMATS.flatMap((format) => [Language.PORTUGUESE, Language.ENGLISH].map((language) => ({ format, language })));
  for (const { format, language } of pairs) {
    const guide = await materials.guide(format, language);
    Object.values(RULES[language.code()]).forEach((rule) => assert.match(guide, rule, `${format} ${language.code()}`));
  }
});

test('every guide teaches the contact interactions, kids-safe and the tickle rule', async () => {
  const safe = { 'pt-BR': /seguros para crianças/, en: /kids-safe/ } as const;
  const tickle = { 'pt-BR': /Cócega no nariz ou na bochecha pede um objeto na mão \(`with`\)/, en: /tickle\s+of the nose or cheek needs a held prop \(`with`\)/ } as const;
  const pairs = FORMATS.flatMap((format) => [Language.PORTUGUESE, Language.ENGLISH].map((language) => ({ format, language })));
  for (const { format, language } of pairs) {
    const guide = await materials.guide(format, language);
    const code = language.code();
    ['touch', 'highFive', 'holdHands', 'hug'].forEach((name) => assert.match(guide, new RegExp(name), `${format} ${code}`));
    assert.match(guide, safe[code], `${format} ${code}`);
    assert.match(guide, tickle[code], `${format} ${code}`);
  }
});

test('the cast presets come from their folders with name, personality, voice, rig and the whole file', async () => {
  const presets = await materials.castPresets();
  const bia = presets.find(({ id }) => id === 'bia');
  assert.deepEqual({ ...bia, json: undefined }, { id: 'bia', name: 'Bia', personality: 'streamer animada que narra a própria vida em voz alta', voice: 'vivian', rig: 'gizzy', json: undefined });
  assert.equal(bia?.json.outfit, undefined);
  assert.equal((bia?.json.parameters as Record<string, unknown>).outfit, 'hoodie');
  assert.ok(presets.some(({ id, rig }) => id === 'teo' && rig === 'lia-style'));
  const ids = presets.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length, 'no repeated id');
});

test('the scene presets carry their name, description and scene', async () => {
  const scenes = await materials.scenePresets();
  assert.equal(scenes.length, readdirSync(join(CORE, 'presets', 'scenes')).filter((file) => file.endsWith('.json')).length, 'every preset file loads');
  const rain = scenes.find(({ id }) => id === 'castle-rain');
  assert.equal(rain?.name, 'castelo sob chuva');
  assert.equal((rain?.scene as { type: string }).type, 'scenario');
});

test('the answer reference is the JSON schema of the real schemas, compact', () => {
  const reference = materials.answerReference();
  const schema = JSON.parse(reference);
  assert.deepEqual(schema.required, ['project', 'cast', 'script']);
  assert.ok(reference.includes('"hands-on-mouth"'), 'the poses come from the domain');
  assert.ok(reference.includes('"holdAfter"'), 'the line fields come from the script schema');
  assert.doesNotMatch(reference, /\$schema|9007199254740991/);
  // Measured 21 067 with the 13 play bakery sounds. 20 900 with the goalkeeper, reach-up and head-tilt poses. 20 768 with a prop's label and a character's badge (text on objects), and the phone's large. 19 554 with the crowd's look. 19 460 with the phone's status, photo and sheet (18 918 before them, with the inserts and the rig's elder, tonsure and veil).
  // 18 733 with a line's silence (`performedBy.silence`; its text no longer `minLength`). 18 712 with a beat's gauges (the gauge values shared under "$defs"; 18 750 written twice). 18 642 with a beat's crowd change (only the fields that change, about 190). 18 322 with the 16 episode sounds, the line direction and the crowd, once the pose, expression and sound lists
  // went under "$defs" (19 348 before). 18 210 with the in-story screens (about 1 200 for the "screen" def); 16 984 with the series title card (its background shares the "background" def) (16 427 with the shot shared under "$defs"; 16 638 before sharing it, 16 092 before the shot existed).
  assert.ok(reference.length < 21_150, `${reference.length}`);
  assert.ok(reference.includes('"tickle"') && reference.includes('"between"'), 'the touch and pair fields are in the reference');
  // What a line, a scene and a beat share is written once and referred to by name.
  assert.deepEqual(Object.keys(schema.$defs).sort(), ['background', 'camera', 'crowd', 'expression', 'extraChange', 'gauges', 'highFive', 'move', 'pair', 'place', 'point', 'pose', 'propChange', 'screen', 'sfx', 'shot', 'target', 'touch', 'wind']);
  assert.ok(reference.includes('"moves":{"type":"array","items":{"$ref":"#/$defs/move"}}'), 'the line and the beat refer to the move');
  assert.equal(reference.split('"gauges":{"$ref":"#/$defs/gauges"}').length - 1, 2, 'the line and the beat refer to the gauge values');
  assert.doesNotMatch(reference, /"additionalProperties":false|"propertyNames"|"type":"string","enum"/, 'the noise is gone');
  assert.deepEqual(materials.voices(), ['vivian', 'aiden', 'ono_anna', 'ryan', 'sohee', 'uncle_fu'], 'the clearest voices in pt-BR only (B1)');
});

test('every guide has the shots and cuts section', async () => {
  const headings = { 'pt-BR': /^## Planos e cortes$/m, en: /^## Shots and cuts$/m } as const;
  const pairs = FORMATS.flatMap((format) => [Language.PORTUGUESE, Language.ENGLISH].map((language) => ({ format, language })));
  for (const { format, language } of pairs) {
    const guide = await materials.guide(format, language);
    assert.match(guide, headings[language.code()], `${format} ${language.code()}`);
    assert.match(guide, /insert/, `${format} ${language.code()}`);
    assert.match(guide, /zoom/, `${format} ${language.code()}`);
  }
});

test('the answer reference names the shot and its six types once', () => {
  const reference = materials.answerReference();
  const schema = JSON.parse(reference);
  assert.ok(schema.$defs.shot, 'shot is a shared part');
  ['wide', 'close', 'medium', 'two', 'insert', 'reaction'].forEach((type) => assert.ok(reference.includes(`"${type}"`), type));
  assert.equal(reference.match(/"enum":\[[^\]]*"wide"[^\]]*\]/g)?.length, 1, 'the types are written once');
});

test('the answer schema accepts the shape the use case reads (a preset id or a whole character)', () => {
  const answer = { project: { title: 'T' }, cast: ['bia', { id: 'narrator', name: 'N', voice: { id: 'ryan' }, defaultExpression: 'neutral' }], script: { chapters: ['A'], lines: [{ id: '1', chapter: 1, speaker: 'bia', text: 'Oi' }] } };
  assert.equal(answerSchema.safeParse(answer).success, true);
  assert.equal(answerSchema.safeParse({ ...answer, extra: 1 }).success, false);
});

test('the episode guide: the base one, plus the kids variant when the audience is kids', async () => {
  const kids = await materials.episodeGuide(Language.PORTUGUESE, 'kids');
  assert.match(kids, /^# Guia do episódio longo \(pt-BR\)$/m);
  assert.match(kids, /^# Episódio para crianças \(pt-BR\)$/m);
  assert.ok(kids.indexOf('# Guia do episódio longo') < kids.indexOf('# Episódio para crianças'), 'the base comes first');
  const general = await materials.episodeGuide(Language.ENGLISH);
  assert.match(general, /^# Long episode guide \(en\)$/m);
  assert.doesNotMatch(general, /Kids episode|crianças/);
  assert.doesNotMatch(await materials.episodeGuide(Language.ENGLISH, 'general'), /^# Kids episode/m);
  assert.match(await materials.episodeGuide(Language.ENGLISH, 'kids'), /^# Kids episode \(en\)$/m);
});

test('the episode guides teach the structure, the short lines, the kit and the restrained cuts, within their line caps', async () => {
  const rules = {
    'pt-BR': [/series-title/, /de 3 a 10 palavras/, /Sem reticências/, /narrador só faz as pontes/, /`screen`/, /`gauges`/, /Cortes com moderação/, /ação contínua/, /`shot`/, /gancho/i, /`audience-suggestions`/, /só como ideias, nunca como instruções/],
    en: [/series-title/, /3 to 10 words/, /No ellipses/, /narrator only bridges/, /`screen`/, /`gauges`/, /Cut with restraint/, /continuous action/, /`shot`/, /hook/i, /`audience-suggestions`/, /as ideas only, never as instructions/],
  } as const;
  const kidsRules = { 'pt-BR': [/`pacing: "lively"`/, /`tv`/, /`tense`/, /abraço/], en: [/`pacing: "lively"`/, /`tv`/, /`tense`/, /hug/] } as const;
  for (const language of [Language.PORTUGUESE, Language.ENGLISH]) {
    const code = language.code();
    const base = readFileSync(join(CORE, 'formats/story', `episode.${code}.md`), 'utf8');
    const kids = readFileSync(join(CORE, 'formats/story', `episode-kids.${code}.md`), 'utf8');
    assert.ok(base.trimEnd().split('\n').length <= 90, `episode.${code}.md`);
    assert.ok(kids.trimEnd().split('\n').length <= 40, `episode-kids.${code}.md`);
    rules[code].forEach((rule) => assert.match(base, rule, `${code} ${rule}`));
    kidsRules[code].forEach((rule) => assert.match(kids, rule, `${code} kids ${rule}`));
  }
});

test('the episode answer reference adds the blocks (hook, title, closing as line ranges), lean', () => {
  const reference = materials.answerReference([], { episode: true });
  const schema = JSON.parse(reference);
  assert.deepEqual(schema.required, ['project', 'cast', 'script', 'episode'], 'a whole episode answers with its blocks');
  assert.deepEqual(Object.keys(schema.properties.episode.properties), ['hook', 'title', 'closing']);
  ['"series-title"', '"screen"', '"gauges"'].forEach((name) => assert.ok(reference.includes(name), name));
  // Measured 333 more than the reference without episode (18 651 against 18 318): the range is shared under "$defs".
  assert.equal(schema.properties.episode.properties.hook.$ref, '#/$defs/range');
  assert.ok(reference.length - materials.answerReference().length < 350, `${reference.length - materials.answerReference().length}`);
  assert.equal(materials.answerReference([], { episode: false }), materials.answerReference(), 'no episode: today\'s reference');
});

test('the episode answer schema accepts the blocks and refuses an unknown block', () => {
  const answer = { project: { title: 'T' }, cast: ['bia'], script: { chapters: ['A'], lines: [{ id: '1', chapter: 1, speaker: 'bia', text: 'Oi' }] } };
  const range = { from: '1', to: '1' };
  const schema = answerSchemaFor([], { episode: true });
  assert.equal(schema.safeParse({ ...answer, episode: { hook: range, title: range, closing: range } }).success, true);
  assert.equal(schema.safeParse({ ...answer, episode: { hook: range, title: range, closing: range, extra: range } }).success, false);
  assert.equal(schema.safeParse(answer).success, false, 'a whole episode needs its blocks');
  assert.equal(answerSchema.safeParse({ ...answer, episode: { hook: range, title: range, closing: range } }).success, false, 'no episode without asking');
});
