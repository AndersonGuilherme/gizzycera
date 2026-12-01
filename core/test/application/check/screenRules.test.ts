import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StoryScreen } from '../../../src/domain/script/StoryScreens.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const check = (project: Project) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (list: readonly { line: string; message: string }[]) => list.map(({ line, message }) => `${line}: ${message}`);

const PHONE: StoryScreen = { kind: 'phone', owner: 'Vovó Lia', bubbles: [{ from: 'them', text: 'Cadê você, meu bem?' }, { from: 'me', text: 'Já estou chegando!' }] };
const sceneWith = (screen: StoryScreen, position: 'left' | 'right'): ScenarioScene =>
  ({ type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position }], screen });

test('a phone on the right over a character standing there warns about the character', () => {
  const found = messages(check(stageProject([{ scene: sceneWith(PHONE, 'right') }])).warnings);
  assert.ok(found.some((warning) => /^1: tela \(.+\) cobre a cabeça de nina$/.test(warning)), found.join('\n'));
});

test('the same phone on the left says nothing about a character on the right', () => {
  const report = check(stageProject([{ scene: sceneWith({ ...PHONE, side: 'left' }, 'right') }]));
  assert.deepEqual(messages(report.warnings).filter((warning) => /cobre/.test(warning)), []);
  assert.deepEqual(report.errors, []);
});

test('9:16: a screen under a HUD is no overlap error', () => {
  const hud = { fields: [{ label: 'DIA', value: '3' }], bar: { label: 'ENERGIA', value: 70 } };
  const scene: ScenarioScene = { ...sceneWith({ kind: 'message', from: 'Nina', text: 'Vem logo, a pipa vai voar!' }, 'right'), hud };
  const report = check(stageProject([{ scene }], { aspect: '9:16' }));
  assert.deepEqual(messages(report.errors), []);
});

test('9:16: a screen without room above the caption is an overlap error', () => {
  const bubbles = Array.from({ length: 4 }, () => ({ from: 'them', text: 'x'.repeat(60) }) as const);
  const scene = sceneWith({ kind: 'phone', owner: 'A', notification: { app: 'B', text: 'x'.repeat(60) }, video: { title: 'T' }, bubbles }, 'right');
  const hud = { fields: [{ label: 'DIA', value: '3' }], bar: { label: 'E', value: 7 } };
  const report = check(stageProject([{ scene: { ...scene, hud } }], { aspect: '9:16' }));
  assert.ok(messages(report.errors).some((error) => /tela \(.+\)/.test(error)), messages(report.errors).join('\n'));
});

test('9:16: a full phone over one character shrinks to clear the head: no error and no warning about a face', () => {
  const bubbles = (['them', 'me', 'them', 'me'] as const).map((from) => ({ from, text: 'x'.repeat(60) }));
  const scene = sceneWith({ kind: 'phone', video: { title: 'T' }, bubbles }, 'right');
  const report = check(stageProject([{ scene: { ...scene, characters: [{ character: 'nina', position: 'center' }] } }], { aspect: '9:16' }));
  assert.deepEqual(messages(report.errors), []);
  assert.deepEqual(messages(report.warnings).filter((warning) => /cobre a cabeça/.test(warning)), []);
});

test('a phone photo names a library drawing: an unknown one is an error, in the scene or in a beat', () => {
  const photo = (drawing: string): StoryScreen => ({ kind: 'phone', status: { battery: 7 }, photo: { drawing, caption: 'Melhor tia do mundo' } });
  const known = check(stageProject([{ scene: sceneWith(photo('ball'), 'left') }]));
  assert.deepEqual(messages(known.errors).filter((error) => /biblioteca/.test(error)), []);
  const unknown = messages(check(stageProject([{ scene: sceneWith(photo('caneca'), 'left') }, { beats: [{ screen: photo('xicara') }] }])).errors);
  assert.ok(unknown.some((error) => /^1: objeto "caneca" não existe na biblioteca/.test(error)), unknown.join('\n'));
  assert.ok(unknown.some((error) => /^2: objeto "xicara" não existe na biblioteca/.test(error)), unknown.join('\n'));
});

test('an off phone given anything to show warns that it shows nothing of it; off alone, or with its status, says nothing', () => {
  const dark = (extra: object): StoryScreen => ({ kind: 'phone', status: { battery: 5, dark: true }, ...extra });
  const quiet = messages(check(stageProject([{ scene: sceneWith(dark({}), 'left') }])).warnings);
  assert.deepEqual(quiet.filter((warning) => /apagado/.test(warning)), []);
  const lines = [{ scene: sceneWith(dark({ owner: 'Helena', bubbles: [{ from: 'me', text: 'Oi' }] }), 'left') }, { beats: [{ screen: dark({ photo: { drawing: 'ball' } }) }] }];
  const warnings = messages(check(stageProject(lines)).warnings);
  assert.ok(warnings.includes('1: telefone apagado (status.dark) não mostra owner, bubbles: tire esses campos ou acenda a tela'), warnings.join('\n'));
  assert.ok(warnings.includes('2: beat 1: telefone apagado (status.dark) não mostra photo: tire esses campos ou acenda a tela'), warnings.join('\n'));
});
