import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { InsertDocument } from '../../../src/domain/insert/Document.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject } from '../../doubles/stageProject.ts';
import { DAY_ONE, P8_BEFORE } from '../../domain/insert/documentSamples.ts';

const check = (project: Project) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (list: readonly { line: string; message: string }[]) => list.map(({ line, message }) => `${line}: ${message}`);
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }] };
const documentWarnings = (document: InsertDocument) =>
  messages(check(stageProject([{ scene: SCENE }, { insert: { paper: 'parchment', document } }])).warnings).filter((warning) => /não cabe/.test(warning));

// Four columns of about forty letters each: they share a 16:9 page, not a 9:16 one.
const LONG = 'Febre alta na casa do curtidor de couro';
const CROWDED: InsertDocument = {
  columns: ['Data', 'O que aconteceu', 'Quantos', 'Conferido por'],
  rows: [{ cells: [{ text: 'Segunda-feira, primeiro dia de março' }, { text: LONG }, { text: 'três pessoas da mesma casa e um vizinho' }, { text: 'Agnese, Ivo, o notário e o frei Tebaldo' }] }],
};

test('a text too long for its column warns in pt-BR, naming the column and the aspect (only the aspect it fails in)', () => {
  const warnings = documentWarnings(CROWDED);
  assert.ok(warnings.includes(`2: o texto "${LONG}" não cabe na coluna 2 em 9:16`), warnings.join('\n'));
  assert.ok(!warnings.some((warning) => warning.endsWith('em 16:9')), warnings.join('\n'));
});

test('the closing parchment and P8 fit both aspects: no warning', () => {
  assert.deepEqual(documentWarnings(DAY_ONE), []);
  assert.deepEqual(documentWarnings(P8_BEFORE), []);
});

test('a beat document is checked too, and the warning names the beat', () => {
  const crowded: InsertDocument = { lines: Array.from({ length: 6 }, (_unused, index) => ({ text: `${index} ${'palavra '.repeat(7)}`.trim() })), notes: [{ text: 'x'.repeat(40), side: 'left' }] };
  const lines = [{ scene: SCENE }, { text: 'A conta [mudou].', insert: { paper: 'table' as const, document: P8_BEFORE }, beats: [{ insert: { paper: 'table' as const, document: crowded } }] }];
  const warnings = messages(check(stageProject(lines)).warnings).filter((warning) => /não cabe/.test(warning));
  assert.ok(warnings.length > 0 && warnings.every((warning) => warning.startsWith('2: beat 1: ')), warnings.join('\n'));
  assert.deepEqual(messages(check(stageProject(lines)).errors), []);
});
