import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import { LABEL_CORNERS, type InsertJson } from '../../../src/domain/script/Insert.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { Series } from '../../../src/domain/series/Series.ts';
import type { PropFacts } from '../../../src/domain/stage/ElementFacts.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject, type StageTestLine } from '../../doubles/stageProject.ts';

const CRACK: PropFacts = {
  id: 'wall-crack', names: { 'pt-BR': 'rachadura', en: 'wall crack' }, group: 'inserts', tags: { 'pt-BR': ['parede'], en: ['wall'] }, size: 1,
  viewBox: { x: 0, y: 0, width: 300, height: 100 }, ground: { x: 150, y: 100 }, anchors: {}, colors: {}, motions: {}, layer: 'behind',
};

/** The fake library with one drawing in the `inserts` group. */
class InsertLibrary extends FakeSceneLibrary {
  override prop(id: string): PropFacts | undefined {
    return id === CRACK.id ? CRACK : super.prop(id);
  }

  override props(): readonly PropFacts[] {
    return [...super.props(), CRACK];
  }
}

/** The test rig with its hand at the chin when thinking (the head of the 100 × 100 test rig is about y 11..51). */
class ThinkingRigCatalog extends FakeRigCatalog {
  override hand(rigId: string, pose?: Pose): Point | undefined {
    if (super.hand(rigId) === undefined) return undefined;
    return pose === 'think' ? { x: 55, y: 45 } : { x: 80, y: 85 };
  }
}

const check = (project: Project, rigs = new FakeRigCatalog()) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new InsertLibrary() }).run(project);
const messages = (list: readonly { line: string; message: string }[]) => list.map(({ line, message }) => `${line}: ${message}`);

const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'ball', position: 'right' }] };
const SERIES = Series.of({ version: 1, name: 'Turma', gauges: [{ id: 'h', kind: 'counter', label: 'Hipótese' }, { id: 'p', kind: 'counter', label: 'Provas' }] });
const insert = (extra: Partial<InsertJson> = {}): InsertJson => ({ paper: 'parchment', drawings: [{ id: 'wall-crack' }], label: { text: 'Fonderia Agnese · 1370' }, ...extra });

test('an unknown drawing id is an error that lists the drawings of the inserts group (and the close ones)', () => {
  const errors = messages(check(stageProject([{ scene: SCENE }, { insert: insert({ drawings: [{ id: 'wall-crak' }] }) }])).errors);
  assert.ok(errors.includes('2: desenho "wall-crak" do insert não existe na biblioteca (desenhos de insert: wall-crack; parecidos: wall-crack)'), errors.join('\n'));
});

test('a beat insert is checked too, and the message names the beat', () => {
  const line: StageTestLine = { text: 'A [parede] rachou.', beats: [{ insert: insert({ drawings: [{ id: 'nope' }] }) }] };
  const errors = messages(check(stageProject([{ scene: SCENE }, line])).errors);
  assert.ok(errors.some((error) => error.startsWith('2: beat 1: desenho "nope" do insert não existe')), errors.join('\n'));
});

test('any library prop may be an insert drawing', () => {
  assert.deepEqual(messages(check(stageProject([{ scene: SCENE }, { insert: insert({ drawings: [{ id: 'ball' }, { id: 'kite' }] }) }])).errors), []);
});

const CASES = (['16:9', '9:16'] as const).flatMap((aspect) => LABEL_CORNERS.map((corner) => ({ aspect, corner })));
for (const { aspect, corner } of CASES) {
  test(`${aspect}: an insert labelled at ${corner} under two gauge tags warns about nothing (caption and gauges clear)`, () => {
      const lines: StageTestLine[] = [{ scene: SCENE, gauges: { h: 1, p: 2 } }, { insert: insert({ label: { text: 'Fonderia Agnese · 1370 · o muro', corner } }) }];
      const report = check(stageProject(lines, { aspect, series: SERIES }));
      assert.deepEqual(messages(report.warnings).filter((warning) => warning.includes('insert')), []);
      assert.deepEqual(messages(report.errors), []);
  });
}

test('a face a held prop covers in a pose is not judged on a line under a full-frame insert (the stage is hidden)', () => {
  const rigs = new ThinkingRigCatalog();
  const lines = (extra: StageTestLine): StageTestLine[] => [{ scene: SCENE, hold: { character: 'nina', prop: 'ball' } }, { pose: 'think', ...extra }];
  const faces = (found: readonly string[]) => found.filter((warning) => /cobre a cabeça de nina/.test(warning));
  assert.equal(faces(messages(check(stageProject(lines({})), rigs).warnings)).length, 1);
  assert.deepEqual(faces(messages(check(stageProject(lines({ insert: insert() })), rigs).warnings)), []);
});

test('a beat that takes the insert away shows the stage again: the face is judged', () => {
  const rigs = new ThinkingRigCatalog();
  const lines: StageTestLine[] = [{ scene: SCENE, hold: { character: 'nina', prop: 'ball' } }, { pose: 'think', text: 'Olha [isso].', insert: insert(), beats: [{ insert: null }] }];
  assert.equal(messages(check(stageProject(lines), rigs).warnings).filter((warning) => /cobre a cabeça de nina/.test(warning)).length, 1);
});
