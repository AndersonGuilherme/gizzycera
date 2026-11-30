import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Beat } from '../../../src/domain/script/Line.ts';
import { placedAt } from '../../../src/application/use-cases/check/shotPlacement.ts';
import { estimatedRuns } from '../../../src/application/use-cases/check/stageTracks.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { fitMessage } from '../../../src/application/use-cases/check/namedShotFit.ts';
import { timelineShots } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { built, dialogue, PAIR, shotFacts, shotProject, type ShotTestLine } from '../shots/shotFixture.ts';

// Task 8: named shots and runs without cuts, as `check` errors and warnings (pt-BR).
const check = (project: Project) => new CheckProject({ ...shotFacts(new FakeRigCatalog()) }).run(project);
const listed = (problems: readonly { line: string; message: string }[]) => problems.map(({ line, message }) => `${line}: ${message}`);
const errorsOf = (lines: readonly ShotTestLine[]) => listed(check(shotProject(lines)).errors);
const warningsOf = (lines: readonly ShotTestLine[], setup = {}) => listed(check(shotProject(lines, setup)).warnings);
const withShot = (shot: ShotTestLine['shot']) => dialogue(2, PAIR, { 0: { shot } });
const has = (list: readonly string[], expected: string) => assert.ok(list.includes(expected), `missing «${expected}» in:\n${list.join('\n')}`);
const none = (list: readonly string[], part: string) => assert.ok(!list.some((each) => each.includes(part)), `unexpected «${part}» in:\n${list.join('\n')}`);

test('a shot needs the right number of characters in "who"', () => {
  has(errorsOf(withShot({ type: 'close' })), '1: plano "close" precisa de 1 personagem(ns) em "who"');
  has(errorsOf(withShot({ type: 'two', who: 'a' })), '1: plano "two" precisa de 2 personagem(ns) em "who"');
  has(errorsOf(withShot({ type: 'wide', who: 'a' })), '1: plano "wide" precisa de 0 personagem(ns) em "who"');
  has(errorsOf(withShot({ type: 'reaction' })), '1: plano "reaction" precisa de 1 personagem(ns) em "who"');
});

test('a well formed shot is no error', () => {
  assert.deepEqual(errorsOf(withShot({ type: 'close', who: 'a' })), []);
  assert.deepEqual(errorsOf(withShot({ type: 'two', who: ['a', 'b'] })), []);
  assert.deepEqual(errorsOf(withShot({ type: 'wide' })), []);
});

test('who must be on stage at the line', () => {
  has(errorsOf(withShot({ type: 'close', who: 'zeca' })), '1: plano "close": "zeca" não está em cena nesta fala');
  has(errorsOf(withShot({ type: 'two', who: ['a', 'zeca'] })), '1: plano "two": "zeca" não está em cena nesta fala');
});

test('an insert needs a prop or an animal of the scene', () => {
  const message = '1: plano "insert" precisa de um objeto ou animal da cena em "who"';
  has(errorsOf(withShot({ type: 'insert' })), message);
  has(errorsOf(withShot({ type: 'insert', who: 'a' })), message);
  const scene: ScenarioScene = { ...PAIR, props: [{ prop: 'ball', position: 'center' }] };
  assert.deepEqual(errorsOf(dialogue(2, scene, { 0: { shot: { type: 'insert', who: 'ball' } } })), []);
});

test('a named shot that has to zoom out to keep the faces clear: the check says how far, as the build frames it', async () => {
  // A cat lying on the caption line beside a: the close on a opens up so the cat's face is not under the caption.
  const cat: ScenarioScene = { ...PAIR, extras: [{ animal: 'cat', id: 'cat', position: { x: 0.3, y: 0.95 } }] };
  const lines = dialogue(2, cat, { 0: { shot: { type: 'close', who: 'a' } } });
  const warning = warningsOf(lines).find((each) => each.startsWith('1: plano "close" de a'));
  assert.ok(warning, warningsOf(lines).join('\n'));
  const [, zoom] = /abre para zoom (\d,\d)$/.exec(warning) ?? [];
  const project = shotProject(lines);
  const close = timelineShots(project, await built(project, false), shotFacts()).find(({ type }) => type === 'close')!;
  assert.equal(zoom, close.framing.zoom.toFixed(1).replace('.', ','), 'the check and the build frame the shot alike');
  none(warningsOf(dialogue(2, cat, { 0: { shot: { type: 'wide' } } })), 'plano "wide"');
  none(warningsOf(dialogue(2, PAIR, { 0: { shot: { type: 'close', who: 'a' } } })), 'plano "close"');
});

test('a named shot that falls back to wide, or under the visibility floor, gets its own message', () => {
  const at = (zoom: number, fell: boolean) => ({ framing: Framing.of({ zoom, x: 0, y: 0, rotation: 0 }), fell });
  assert.deepEqual(fitMessage({ type: 'close', who: ['a'] }, at(1, true)), ['plano "close" de a deixaria o rosto sob o texto ou fora do quadro: vira plano geral']);
  assert.deepEqual(fitMessage({ type: 'close', who: ['a'] }, at(1.2, true)), ['plano "close" de a ficaria quase igual ao plano geral (zoom 1,2): vira plano médio ou geral']);
  assert.deepEqual(fitMessage({ type: 'two', who: ['a', 'b'] }, at(1.1, false)), ['plano "two" de a e b ficaria quase igual ao plano geral (zoom 1,1): vira plano geral']);
  assert.deepEqual(fitMessage({ type: 'close', who: ['a'] }, at(1.8, true)), ['plano "close" de a deixaria o rosto sob o texto ou fora do quadro: abre para zoom 1,8']);
  assert.deepEqual(fitMessage({ type: 'close', who: ['a'] }, at(2.2, false)), []);
});

test('a scene with a camera move turns the automatic cuts off, said once when it stays uncut longer than 3 × the longest shot', () => {
  const scene: ScenarioScene = { ...PAIR, camera: { type: 'zoom-in' } };
  const message = '1: esta cena tem movimento de câmera (zoom-in): os cortes automáticos ficam desligados nela (tire o movimento ou dê um "shot" a uma fala)';
  has(warningsOf(dialogue(4, scene), { audience: 'general' }), message);
  assert.equal(warningsOf(dialogue(4, scene), { audience: 'general' }).filter((each) => each.includes('cortes automáticos')).length, 1);
  none(warningsOf(dialogue(4, scene)), 'cortes automáticos');
  none(warningsOf(dialogue(4, scene), { pacing: 'calm', audience: 'general' }), 'cortes automáticos');
  none(warningsOf(dialogue(4, { ...PAIR, camera: { type: 'shake' } }), { audience: 'general' }), 'cortes automáticos');
  none(warningsOf(dialogue(4, scene, { 2: { shot: { type: 'wide' } } }), { audience: 'general' }), 'cortes automáticos');
});

test('a short scene with a camera move (uncut for no more than 3 × the longest shot) gets no warning; calm never does', () => {
  const scene: ScenarioScene = { ...PAIR, camera: { type: 'zoom-in' } };
  // About 5.2 s a line: two lines (10.4 s) stay under tv's 3 × 4 s; four (20.8 s) go past it, and past lively's 3 × 6 s.
  none(warningsOf(dialogue(2, scene), { audience: 'general' }), 'cortes automáticos');
  none(warningsOf(dialogue(1, scene), { pacing: 'tv' }), 'cortes automáticos');
  has(warningsOf(dialogue(4, scene), { pacing: 'lively' }), '1: esta cena tem movimento de câmera (zoom-in): os cortes automáticos ficam desligados nela (tire o movimento ou dê um "shot" a uma fala)');
  none(warningsOf(dialogue(8, scene), { pacing: 'calm' }), 'cortes automáticos');
});

test('a move with a target inside a run with named shots is ignored, and the check says so', () => {
  const scene: ScenarioScene = { ...PAIR, camera: { type: 'follow', target: 'a' } };
  const message = '1: câmera com alvo dentro de um plano fechado é ignorada';
  has(warningsOf(dialogue(2, scene, { 1: { shot: { type: 'close', who: 'b' } } })), message);
  none(warningsOf(dialogue(2, scene)), 'plano fechado');
});

test('a project with no shot, pacing or audience gets no shot problem', () => {
  const all = check(shotProject(dialogue(6)));
  none(listed([...all.errors, ...all.warnings]), 'plano');
  none(listed(all.warnings), 'cortes automáticos');
});

test('a beat shot is judged where its beat falls: whoever has walked in by then is on stage', () => {
  const enter: Beat = { moves: [{ who: 'b', path: 'enter-right' }] };
  const text = 'Olha só [a] quem vem chegando [b] por ali agora mesmo [c] com muita pressa hoje';
  const beats = (shot: ShotTestLine['shot']) => [enter, {}, { shot }] as ShotTestLine['beats'];
  const lines = (extra: ShotTestLine): ShotTestLine[] => [{ speaker: 'a', scene: PAIR }, { speaker: 'a', text, ...extra }];
  assert.deepEqual(errorsOf(lines({ beats: beats({ type: 'close', who: 'b' }) })), []);
  has(errorsOf(lines({ shot: { type: 'close', who: 'b' }, beats: [enter] })), '2: plano "close": "b" não está em cena nesta fala');
});

test('an insert may name its object in a one-item list, never two; a two-shot may not repeat a character', () => {
  const scene: ScenarioScene = { ...PAIR, props: [{ prop: 'ball', position: 'center' }] };
  const insert = (who: string | [string, string]) => errorsOf(dialogue(2, scene, { 0: { shot: { type: 'insert', who } } }));
  assert.deepEqual(errorsOf(dialogue(2, scene, { 0: { shot: { type: 'insert', who: ['ball'] as unknown as string } } })), []);
  has(insert(['ball', 'a']), '1: plano "insert" precisa de um objeto ou animal da cena em "who"');
  has(errorsOf(withShot({ type: 'two', who: ['a', 'a'] })), '1: um plano de dois precisa de dois personagens diferentes');
});

test('a long project is planned once per run: every line of a run shares its run and its frames', () => {
  const project = shotProject(dialogue(40, PAIR, Object.fromEntries(Array.from({ length: 20 }, (_, index) => [index * 2, { shot: { type: 'close', who: 'a' } }]))));
  const facts = shotFacts(new FakeRigCatalog());
  const lines = project.script().lines().each();
  const placed = lines.map((line) => placedAt(project, line, facts)!);
  assert.equal(estimatedRuns(project), estimatedRuns(project), 'the runs are worked out once per project');
  assert.ok(placed.every((each) => each.frames === placed[0]!.frames && each.run === placed[0]!.run), 'one run, planned once');
  assert.equal(placedAt(project, lines[3]!, facts), placed[3], 'a line is placed once');
  assert.deepEqual(errorsOf(dialogue(40, PAIR)), []);
});
