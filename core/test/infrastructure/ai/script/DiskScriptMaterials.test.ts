import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATS } from '../../../../src/domain/project/Project.ts';
import { Language } from '../../../../src/domain/values/Language.ts';
import { answerSchema } from '../../../../src/infrastructure/ai/script/answerSchema.ts';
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
  // Measured 18 210 with the in-story screens (phone, message, news: about 1 200 characters, shared under "$defs" as "screen"); 16 984 with the series title card (its background shares the "background" def) (16 427 with the shot shared under "$defs"; 16 638 before sharing it, 16 092 before the shot existed).
  assert.ok(reference.length < 18_500, `${reference.length}`);
  assert.ok(reference.includes('"tickle"') && reference.includes('"between"'), 'the touch and pair fields are in the reference');
  // What a line, a scene and a beat share is written once and referred to by name.
  assert.deepEqual(Object.keys(schema.$defs).sort(), ['background', 'camera', 'extraChange', 'highFive', 'move', 'pair', 'place', 'point', 'propChange', 'screen', 'shot', 'target', 'touch', 'wind']);
  assert.ok(reference.includes('"moves":{"type":"array","items":{"$ref":"#/$defs/move"}}'), 'the line and the beat refer to the move');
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
