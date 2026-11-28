import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { safeMoveMinimums } from '../../../src/application/use-cases/check/elementMotionRules.ts';
import { estimatedRuns } from '../../../src/application/use-cases/check/stageTracks.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const check = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (problems: readonly { message: string }[]) => problems.map(({ message }) => message).join('\n');
const BALL_FIELD: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'ball', position: 'center' }] };

// exit-right from center in 16:9 travels 0.65 frame widths: the safe minimum (smooth) is 1.5 × 0.65 / 0.6 = 1.625 s
test('a move asked faster than 0.6 frame widths per second is an error with the safe duration', () => {
  const { errors } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 0.5 }] }]));
  assert.match(messages(errors), /o movimento de "ball" pede 0\.5 s, mas o mais rápido seguro é 1\.7 s/);
  // the minimum shown rounds up (both places), so following it passes: 1.625 → 1.7
  assert.match(messages(errors), /tire "duration" ou use 1\.7 ou mais/);
  const followed = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 1.7 }] }]));
  assert.deepEqual(followed.errors, []);
});

test('the safe minimum of each move of a line, rounded up as the check shows it; a beat\'s move is not the line\'s', () => {
  const facts = { rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() };
  const project = stageProject([{ scene: BALL_FIELD }, { text: 'Olha só o que tem [aqui] no campo hoje.', moves: [{ who: 'ball', path: 'exit-right' }], beats: [{ moves: [{ who: 'nina', path: 'exit-left' }] }] }]);
  assert.deepEqual(safeMoveMinimums(project, facts), [{ line: '2', who: 'ball', seconds: 1.7 }]);
  // asked faster or not, the minimum is the same: it is what the check accepts
  const asked = stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 0.2 }] }]);
  assert.deepEqual(safeMoveMinimums(asked, facts), [{ line: '1', who: 'ball', seconds: 1.7 }]);
});

test('near the limit is a warning; at a comfortable duration there is nothing', () => {
  const near = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 1.7 }] }]));
  assert.deepEqual(near.errors, []);
  assert.match(messages(near.warnings), /perto do limite de velocidade: prefira 1\.9 s ou mais/);
  const calm = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 3 }] }]));
  assert.deepEqual([...calm.errors, ...calm.warnings].filter(({ message }) => /movimento de "ball"/.test(message)), []);
});

test('gentle motion warns that an asked move goes slower', () => {
  const { warnings } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 2 }] }], { motion: 'gentle' }));
  assert.match(messages(warnings), /movimento suave \(motion: gentle\): o movimento de "ball" fica mais lento \(3\.3 s\)/);
});

test('a move cut by the next scene is a warning (Review Focus 3)', () => {
  const { warnings } = check(stageProject([{ text: 'Vai.', scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 6 }] }, { scene: { ...BALL_FIELD, props: [] } }]));
  assert.match(messages(warnings), /o movimento de "ball" leva 6\.0 s e a cena muda antes de ele terminar/);
});

test('a move that ends before the scene changes, or in the last scene, is not cut', () => {
  const { warnings } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 2 }] }, {}, {}, { scene: { ...BALL_FIELD, props: [] } }]));
  assert.doesNotMatch(messages(warnings), /a cena muda antes/);
  const last = check(stageProject([{ text: 'Vai.', scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 6 }] }]));
  assert.doesNotMatch(messages(last.warnings), /a cena muda antes/);
});

test('the speed is judged on the move as planned: a hold or a give without duration raises nothing', () => {
  const scene: ScenarioScene = { ...BALL_FIELD, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }] };
  const { errors } = check(stageProject([{ scene, hold: { character: 'nina', prop: 'ball' } }, { give: { from: 'nina', to: 'pino', prop: 'ball' } }]));
  assert.deepEqual(errors, []);
});

test('a point outside the frame is an error', () => {
  const { errors } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'points', points: [{ x: 0.5, y: 0.5 }, { x: 1.2, y: 0.5 }] }] }]));
  assert.match(messages(errors), /o ponto \(1\.2, 0\.5\) de "ball" sai do quadro \(x e y vão de 0 a 1\)/);
});

test('a prop or extra position, a move target or a throw target outside the frame is an error', () => {
  const scene: ScenarioScene = { ...BALL_FIELD, props: [{ prop: 'ball', position: { x: -0.1, y: 0.5 } }], extras: [{ id: 'gato', animal: 'cat', position: { x: 0.5, y: 1.5 } }] };
  const { errors } = check(stageProject([{ scene, text: 'Olha [a] bola.', beats: [{ moves: [{ who: 'ball', path: 'arc', to: { x: 0.5, y: -0.2 } }] }] }]));
  assert.match(messages(errors), /o ponto \(-0\.1, 0\.5\) de "ball" sai do quadro/);
  assert.match(messages(errors), /o ponto \(0\.5, 1\.5\) de "gato" sai do quadro/);
  assert.match(messages(errors), /o ponto \(0\.5, -0\.2\) de "ball" sai do quadro/);
});

test('an arc that ends inside the frame but peaks above it warns (F26)', () => {
  const { errors, warnings } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'arc', to: { x: 0.8, y: 0.1 } }] }]));
  assert.doesNotMatch(messages(errors), /sai do quadro/);
  assert.match(messages(warnings), /o trajeto de "ball" sai do quadro por cima no meio do movimento/);
  const low = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'arc', to: { x: 0.8, y: 0.7 } }] }]));
  assert.doesNotMatch(messages(low.warnings), /trajeto de "ball"/);
});

test('lights switched twice within a second are an error', () => {
  const { errors } = check(stageProject([{ text: 'Apaga [e] [acende].', scene: BALL_FIELD, beats: [{ lights: 'off' }, { lights: 'on' }] }]));
  assert.match(messages(errors), /as luzes mudam de novo .* s depois \(fala 1\): luz piscando pode causar/);
});

test('lights on two short lines in a row are a line and its pause apart: no blinking', () => {
  const { errors } = check(stageProject([{ text: 'Apagou.', scene: BALL_FIELD, lights: 'off' }, { text: 'Acendeu.', lights: 'on' }]));
  assert.doesNotMatch(messages(errors), /as luzes mudam/);
});

test('a prop switched off and on again within a second blinks: an error naming it', () => {
  const { errors } = check(stageProject([{ text: 'Apaga [e] [acende].', scene: BALL_FIELD, beats: [{ props: [{ id: 'ball', lit: false }] }, { props: [{ id: 'ball', lit: true }] }] }]));
  assert.match(messages(errors), /a luz de "ball" muda de novo .* s depois \(fala 1\): luz piscando pode causar/);
});

test('a prop switched a line apart, set again to the light it has, or two props switched together do not blink', () => {
  const twoBalls: ScenarioScene = { ...BALL_FIELD, props: [{ prop: 'ball', position: 'center' }, { prop: 'ball', id: 'other', position: 'left' }] };
  const { errors } = check(stageProject([
    { scene: twoBalls, props: [{ id: 'ball', lit: false }, { id: 'other', lit: false }] }, { props: [{ id: 'ball', lit: false }] }, { props: [{ id: 'ball', lit: true }] },
  ]));
  assert.doesNotMatch(messages(errors), /a luz de/);
});

test('an automatic exit on the last line of a scene has the line pause to finish: not cut', () => {
  const ballLeft: ScenarioScene = { ...BALL_FIELD, props: [{ prop: 'ball', position: 'left' }] };
  const { warnings } = check(stageProject([{ scene: ballLeft }, { text: 'Lá vai a bola.', moves: [{ who: 'ball', path: 'exit-right' }] }, { scene: { ...BALL_FIELD, props: [] } }]));
  assert.doesNotMatch(messages(warnings), /a cena muda antes/);
});

test('lights a line apart, or set again to the same light, are fine', () => {
  const { errors } = check(stageProject([{ scene: BALL_FIELD, lights: 'off' }, { lights: 'off' }, { lights: 'on' }]));
  assert.doesNotMatch(messages(errors), /as luzes mudam/);
});

test('a camera aimed at a character who walks in later warns: it frames an empty place', () => {
  const scene: ScenarioScene = { ...BALL_FIELD, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], camera: { type: 'zoom-in', target: 'pino' } };
  const { warnings } = check(stageProject([{ scene }, { moves: [{ who: 'pino', path: 'enter-right' }] }]));
  assert.match(messages(warnings), /a câmera mira "pino", que entra andando depois/);
  const present = check(stageProject([{ scene }, { moves: [{ who: 'nina', path: 'enter-left' }] }]));
  assert.doesNotMatch(messages(present.warnings), /a câmera mira/);
});

test('a beat camera aimed at a character before it walks in warns; after its entrance it does not', () => {
  const scene: ScenarioScene = { ...BALL_FIELD, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }] };
  const early = check(stageProject([{ scene, text: 'Olha [quem] vem.', beats: [{ camera: { type: 'zoom-in', target: 'pino' } }] }, { moves: [{ who: 'pino', path: 'enter-right' }] }]));
  assert.match(messages(early.warnings), /a câmera mira "pino", que entra andando depois/);
  const late = check(stageProject([{ scene }, { moves: [{ who: 'pino', path: 'enter-right' }] }, { text: 'Olha [ele] aqui.', beats: [{ camera: { type: 'zoom-in', target: 'pino' } }] }]));
  assert.doesNotMatch(messages(late.warnings), /a câmera mira/);
});

test('estimated runs: a line lasts its estimated seconds, its beats fall at their fractions', () => {
  const [run, second] = estimatedRuns(stageProject([
    { text: 'Um dois [três] quatro.', scene: BALL_FIELD, beats: [{ lights: 'off' }] },
    { text: 'Cinco seis.', lights: 'on' },
    { scene: { type: 'talk' } },
    { scene: BALL_FIELD },
  ]));
  assert.equal(run!.lines.length, 2);
  assert.equal(run!.base, BALL_FIELD);
  const [beat, own] = run!.events;
  assert.ok(beat!.frame > 0 && beat!.frame < run!.ends[0]!, `beat at ${beat!.frame}`);
  assert.equal(own!.frame, run!.ends[0]);
  assert.deepEqual(own!.changes, { lights: 'on' });
  assert.ok(run!.ends[1]! > run!.ends[0]!);
  assert.equal(second!.lines.length, 1);
});
