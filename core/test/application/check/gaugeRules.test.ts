import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { Beat } from '../../../src/domain/script/Line.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { Series } from '../../../src/domain/series/Series.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject, type StageTestLine } from '../../doubles/stageProject.ts';

const check = (project: Project) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (list: readonly { line: string; message: string }[]) => list.map(({ line, message }) => `${line}: ${message}`);

const SERIES = Series.of({ version: 1, name: 'Turma', gauges: [{ id: 'vento', kind: 'meter', label: 'Vento', max: 50 }, { id: 'dia', kind: 'day', label: 'Dia' }] });
const solo = (position: 'left' | 'center' | 'right'): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position }] });
const run = (lines: StageTestLine[], options: Parameters<typeof stageProject>[1] = { series: SERIES }) => check(stageProject(lines, options));

test('a gauge the series does not have is an error that lists the ones it has', () => {
  const errors = messages(run([{ scene: solo('left'), gauges: { fantasma: 1 } }]).errors);
  assert.ok(errors.includes('1: medidor "fantasma" não existe na série (há: vento, dia)'), errors.join('\n'));
});

test('a meter above its max is an error', () => {
  const errors = messages(run([{ scene: solo('left'), gauges: { vento: 60 } }]).errors);
  assert.ok(errors.includes('1: medidor "vento" passa do máximo (60 > 50)'), errors.join('\n'));
});

test('gauges without a series with gauges is an error', () => {
  const expected = '1: "gauges" precisa de uma série com medidores (project.json "series")';
  assert.ok(messages(run([{ scene: solo('left'), gauges: { vento: 1 } }], {}).errors).includes(expected));
  const empty = Series.of({ version: 1, name: 'Turma' });
  assert.ok(messages(run([{ scene: solo('left'), gauges: { vento: 1 } }], { series: empty }).errors).includes(expected));
});

test('valid gauges say nothing, and a hidden one (null) is fine', () => {
  const report = run([{ scene: solo('left'), gauges: { vento: 10 } }, { gauges: { vento: null } }]);
  assert.deepEqual(messages(report.errors), []);
});

test('9:16: a head under a gauge tag warns about that character', () => {
  const counters = ['a', 'b', 'c', 'd'].map((id) => ({ id, kind: 'counter' as const, label: id.toUpperCase() }));
  const series = Series.of({ version: 1, name: 'Turma', gauges: counters });
  const gauges = { a: 1, b: 2, c: 3, d: 4 };
  const warnings = messages(run([{ scene: { ...solo('right'), hud: { fields: [{ label: 'DIA', value: '1' }] } }, gauges }], { series, aspect: '9:16' }).warnings);
  assert.ok(warnings.some((warning) => /^1: medidor .* cobre a cabeça de nina$/.test(warning)), warnings.join('\n'));
});

test('16:9: a day change over three characters and a HUD says nothing about the card, errors or warnings', () => {
  const characters = [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'center' }, { character: 'miau', position: 'right' }] as const;
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [...characters], hud: { fields: [{ label: 'X', value: '1' }] } };
  const report = run([{ scene, gauges: { dia: 2 } }, {}]);
  assert.deepEqual(messages(report.errors).filter((text) => /cartão|medidor/.test(text)), []);
  assert.deepEqual(messages(report.warnings).filter((text) => /cartão|medidor/.test(text)), []);
});

test('a beat\'s gauges are checked like the line\'s, pointing at the line and naming the beat', () => {
  const beats: Beat[] = [{ gauges: { vento: 10 } }, { gauges: { fantasma: 1 } }, { gauges: { vento: 60 } }];
  const errors = messages(run([{ scene: solo('left'), text: '[Um], [dois], [três].', beats }]).errors);
  assert.ok(errors.includes('1: beat 2: medidor "fantasma" não existe na série (há: vento, dia)'), errors.join('\n'));
  assert.ok(errors.includes('1: beat 3: medidor "vento" passa do máximo (60 > 50)'), errors.join('\n'));
  assert.equal(errors.filter((text) => text.includes('beat 1')).length, 0, errors.join('\n'));
});

test('a beat\'s gauges without a series with gauges is an error too', () => {
  const errors = messages(run([{ scene: solo('left'), text: '[Um].', beats: [{ gauges: { vento: 1 } }] }], {}).errors);
  assert.ok(errors.includes('1: beat 1: "gauges" precisa de uma série com medidores (project.json "series")'), errors.join('\n'));
});

const TAGGED = Series.of({ version: 1, name: 'Turma', gauges: [{ id: 'hipotese', kind: 'tag', label: 'HIPÓTESE' }, { id: 'moedas', kind: 'counter', label: 'Moedas' }] });

test('a tag shows with true; a number on a tag or a true on a counter is an error', () => {
  assert.deepEqual(messages(run([{ scene: solo('left'), gauges: { hipotese: true } }, { gauges: { hipotese: null } }], { series: TAGGED }).errors), []);
  const errors = messages(run([{ scene: solo('left'), gauges: { hipotese: 2, moedas: true } }], { series: TAGGED }).errors);
  assert.ok(errors.includes('1: medidor "hipotese" é um rótulo: use true para mostrar e null para esconder'), errors.join('\n'));
  assert.ok(errors.includes('1: medidor "moedas" precisa de um número (true só vale para um rótulo, tag)'), errors.join('\n'));
});

test('9:16: a head under a tag warns about that character (the tag keeps faces clear like any gauge)', () => {
  const tags = ['a', 'b', 'c'].map((id) => ({ id, kind: 'tag' as const, label: id.toUpperCase() }));
  const series = Series.of({ version: 1, name: 'Turma', gauges: [...tags, { id: 'd', kind: 'counter', label: 'D' }] });
  const gauges = { a: true, b: true, c: true, d: 4 } as const;
  const warnings = messages(run([{ scene: { ...solo('right'), hud: { fields: [{ label: 'DIA', value: '1' }] } }, gauges }], { series, aspect: '9:16' }).warnings);
  assert.ok(warnings.some((warning) => /^1: medidor .* cobre a cabeça de nina$/.test(warning)), warnings.join('\n'));
});
