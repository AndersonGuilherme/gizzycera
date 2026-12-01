import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { performedLineRule } from '../../../src/application/use-cases/check/performedLineRules.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { stageProject, type StageTestLine } from '../../doubles/stageProject.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const FIELD: Scene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }] };
const SNEEZE = { text: 'ATCHIIIM!', performedBy: { sfx: 'sneeze-big' } };
const warningsOf = (lines: readonly object[]) => {
  const project = stageProject(lines as StageTestLine[]);
  const placed = project.script().lines().each().map((line) => ({ project, line, opensChapter: false }));
  return placed.flatMap((one) => performedLineRule(one));
};

test('a sneeze performed by a character with a drawing is fine', () => {
  assert.deepEqual(warningsOf([{ scene: FIELD, ...SNEEZE }]), []);
});

test('the narrator has no body to sneeze with: a performed line of the narrator is warned', () => {
  assert.deepEqual(warningsOf([{ scene: FIELD, speaker: 'narrator', ...SNEEZE }]), [
    'a fala é feita por um efeito sonoro ("performedBy"), mas quem fala é o narrador, que não aparece em cena',
  ]);
});

test('a direction or a pronunciation on a performed line does nothing, and is warned', () => {
  assert.deepEqual(warningsOf([{ scene: FIELD, ...SNEEZE, direction: 'bem alto', pronunciation: 'atchim' }]), [
    '"direction" não muda nada numa fala feita por efeito sonoro ("performedBy"): não há voz',
    '"pronunciation" não muda nada numa fala feita por efeito sonoro ("performedBy"): não há voz',
  ]);
});

test('check runs the rule among its line warnings', () => {
  const project = stageProject([{ scene: FIELD, speaker: 'narrator', ...SNEEZE }] as StageTestLine[]);
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() });
  const { warnings } = check.run(project);
  assert.ok(warnings.some(({ line, message }) => line === '1' && /narrador/.test(message) && /performedBy/.test(message)), JSON.stringify(warnings));
});
