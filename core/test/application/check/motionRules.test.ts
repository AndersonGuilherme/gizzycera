import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type Beat } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import type { CameraMoveJson } from '../../../src/domain/script/SceneElements.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

type TestLine = { text?: string; camera?: CameraMoveJson; beats?: Beat[] };

const LONG = 'Era uma vez um menino que espirrava tão forte que o vento mudava de lado todo santo dia.';
const set = (camera?: CameraMoveJson): Scene => ({ type: 'scenario', background: { vector: 'room' }, characters: [{ character: 'ana', position: 'center' }], ...(camera ? { camera } : {}) });

function project(lines: TestLine[], motion?: MotionMode): Project {
  const ana = CharacterId.of('ana');
  const list = lines.map(({ text = LONG, camera, beats }, index) =>
    Line.of(ana, { id: String(index + 1), chapter: Chapter.of(1), text, scene: camera || index === 0 ? set(camera) : undefined, beats }));
  const member = Character.of(ana, { name: 'Ana', rig: 'test', parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.of('16:9'), voice: { provider: 'qwen' }, ...(motion ? { motion } : {}) },
    { cast: Cast.of([member]), script: Script.of(['Abertura'], Lines.of(list)), warnings: [] },
  );
}

const check = (p: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(p);
const motionProblems = (problems: readonly { line: string; message: string }[]) => problems.filter(({ message }) => /câmera|tremor/.test(message));

test('a gentle shake within the limit passes without problems', () => {
  const report = check(project([{ camera: { type: 'shake', intensity: 1 } }, {}]));
  assert.deepEqual(motionProblems(report.errors), []);
  assert.deepEqual(motionProblems(report.warnings), []);
});

test('a shake stronger than the safe limit is an error that explains the risk', () => {
  const report = check(project([{ camera: { type: 'shake', intensity: 1.5 } }]));
  assert.equal(report.errors.length, 1);
  assert.equal(report.errors[0]!.line, '1');
  assert.match(report.errors[0]!.message, /tremor de câmera com intensity 1\.5 passa do limite seguro \(1\)/);
  assert.match(report.errors[0]!.message, /fotossensibilidade|labirintite/);
});

test('a shake set again by a beat strength above the limit is an error too', () => {
  const report = check(project([{ text: 'Ele [espirrou] forte.', beats: [{ camera: { type: 'shake', intensity: 3 } }] }]));
  assert.match(report.errors.map(({ message }) => message).join('\n'), /intensity 3 passa do limite seguro/);
});

test('two shakes back to back (the next line, or two in the same line) are an error', () => {
  const next = check(project([{ camera: { type: 'shake' } }, { camera: { type: 'shake' } }]));
  assert.deepEqual(next.errors.map(({ line }) => line), ['2']);
  assert.match(next.errors[0]!.message, /tremor logo depois de outro/);
  const same = check(project([{ text: 'Um [atchim] e [outro].', camera: { type: 'shake' }, beats: [{ camera: { type: 'still' } }, { camera: { type: 'shake' } }] }]));
  assert.deepEqual(same.errors.map(({ line }) => line), ['1']);
  const apart = check(project([{ camera: { type: 'shake' } }, { camera: { type: 'still' } }, { camera: { type: 'shake' } }]));
  assert.deepEqual(motionProblems(apart.errors), []);
});

test('a shake and a fast camera move in about the same second is a warning (a short line between them)', () => {
  const report = check(project([{ text: 'Atchim!', camera: { type: 'shake' } }, { text: 'Olha só que vento forte!', camera: { type: 'zoom-in' } }, { camera: { type: 'still' } }]));
  assert.deepEqual(motionProblems(report.errors), []);
  assert.deepEqual(report.warnings.map(({ line }) => line), ['2']);
  assert.match(report.warnings[0]!.message, /tremor e movimento de câmera quase juntos/);
  const inLine = check(project([{ text: 'Ele [espirrou] e [olhou].', camera: { type: 'shake' }, beats: [{}, { camera: { type: 'pan' } }] }]));
  assert.match(inLine.warnings.map(({ message }) => message).join('\n'), /tremor e movimento de câmera quase juntos/);
  const slowAfter = check(project([{ text: 'Atchim!', camera: { type: 'shake' } }, { camera: { type: 'zoom-in' } }]));
  assert.deepEqual(motionProblems(slowAfter.warnings), [], 'a slow zoom after a short shake is fine');
});

test('the last scene counts the tail of the video too', () => {
  const report = check(project([{ camera: { type: 'still' } }, { text: 'Até a próxima!', camera: { type: 'zoom-out' } }]));
  assert.deepEqual(motionProblems(report.warnings), []);
});

test('a camera move asked in too short a scene is a warning: it goes at the safe speed and may not reach its end', () => {
  const report = check(project([{ text: 'Olha!', camera: { type: 'zoom-in', to: { zoom: 2, x: 0, y: 0 } } }, { camera: { type: 'still' } }]));
  assert.equal(report.warnings.length, 1);
  assert.match(report.warnings[0]!.message, /câmera \(zoom-in\) rápida demais para a cena/);
  const slow = check(project([{ camera: { type: 'zoom-in' } }]));
  assert.deepEqual(motionProblems(slow.warnings), []);
});

test('in gentle motion a shake is a warning (the camera stays still) and the slower pace is the one checked', () => {
  const report = check(project([{ camera: { type: 'shake' } }], 'gentle'));
  assert.deepEqual(motionProblems(report.errors), []);
  assert.match(report.warnings.map(({ message }) => message).join('\n'), /movimento suave.*não treme/);
  const pan = check(project([{ text: 'Um dois três.', camera: { type: 'follow', target: 'ana', to: { zoom: 1.6, x: 0, y: 0 } } }, { camera: { type: 'still' } }], 'gentle'));
  assert.match(pan.warnings.map(({ message }) => message).join('\n'), /rápida demais/);
  const standard = check(project([{ text: 'Um dois três.', camera: { type: 'follow', target: 'ana', to: { zoom: 1.6, x: 0, y: 0 } } }, { camera: { type: 'still' } }]));
  assert.deepEqual(motionProblems(standard.warnings), []);
});
