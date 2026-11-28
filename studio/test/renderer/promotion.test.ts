import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castFileChoice, crowdedLimit, promotedExtra, promotedName, promotedScript, promotionDefaults, promotionStanding } from '../../src/renderer/editor/promotion.ts';
import type { LineJson, ScriptJson } from '../../src/shared/script.ts';
import { CAT, INHERITING, KITE, OPENING } from './elementFixtures.ts';

test('promoting an extra moves it from extras to characters, keeping where it stands', () => {
  const line = { ...OPENING, scene: { ...(OPENING.scene as object), extras: [{ animal: 'cat', id: 'cat', position: 'far-left' }, { animal: 'bird', id: 'bird', position: 'sky-left' }] } };
  const promoted = promotedExtra(line, 'cat', 'mia').scene as { extras: unknown[]; characters: unknown[] };
  assert.deepEqual(promoted.extras, [{ animal: 'bird', id: 'bird', position: 'sky-left' }]);
  assert.deepEqual(promoted.characters, [{ character: 'mia', position: 'left' }]);
});

test('the cast file choice carries the animal\'s rig and parameters', () => {
  assert.deepEqual(castFileChoice(CAT, 'mia', 'Mia'), { id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' } });
});

test('a point stays a point, a center place stands at center; the last extra leaves no empty list; characters already there stay first', () => {
  const scene = { ...(OPENING.scene as object), characters: [{ character: 'nina', position: 'right' }], extras: [{ animal: 'cat', id: 'cat', position: { x: 0.4, y: 0.8 } }] };
  const promoted = promotedExtra({ ...OPENING, scene }, 'cat', 'mia').scene as Record<string, unknown>;
  assert.equal('extras' in promoted, false);
  assert.deepEqual(promoted.characters, [{ character: 'nina', position: 'right' }, { character: 'mia', position: { x: 0.4, y: 0.8 } }]);
  const centered = promotedExtra({ ...OPENING, scene: { ...scene, extras: [{ animal: 'cat', id: 'cat', position: 'sky-center' }] } }, 'cat', 'mia').scene as { characters: unknown[] };
  assert.deepEqual(centered.characters.at(-1), { character: 'mia', position: 'center' });
});

test('an id the line has no extra for, or a line without a scene, comes back unchanged', () => {
  assert.equal(promotedExtra(OPENING, 'cat', 'mia'), OPENING);
  const talk = { ...OPENING, scene: { type: 'talk' } };
  assert.equal(promotedExtra(talk, 'cat', 'mia'), talk);
});

test('the name offered first is the animal\'s in the project language, and its id a plain one', () => {
  assert.deepEqual(promotedName(CAT, 'pt-BR'), { name: 'Gato', id: 'gato' });
  assert.deepEqual(promotedName({ ...CAT, names: { 'pt-BR': 'cão', en: 'dog' } }, 'pt-BR'), { name: 'Cão', id: 'cao' });
  assert.deepEqual(promotedName(CAT, 'en'), { name: 'Cat', id: 'cat' });
});

test('a prop has no cast file choice (only an animal talks)', () => {
  assert.throws(() => castFileChoice(KITE, 'kite', 'Pipa'));
});

test('one more character than the aspect holds is said before the promotion (the check would refuse the scene)', () => {
  const two = { ...OPENING, scene: { ...(OPENING.scene as object), characters: [{ character: 'bia', position: 'left' }, { character: 'caio', position: 'right' }] } };
  assert.equal(crowdedLimit(two, '9:16'), 2);
  assert.equal(crowdedLimit(two, '16:9'), undefined);
  assert.equal(crowdedLimit(OPENING, '9:16'), undefined);
});

const catScene = (extras: unknown[] = [{ animal: 'cat', id: 'cat', position: 'far-left' }]) => ({ ...OPENING, scene: { ...(OPENING.scene as object), characters: [{ character: 'nina', position: 'right' }], extras } });

test('promoting under another id renames what the scene run says of the extra (moves, hold, give, throw, point); later patches of the extra go', () => {
  const lines: LineJson[] = [
    { ...catScene(), moves: [{ who: 'cat', path: 'arc', to: 'center' }, { who: 'kite', path: 'arc', to: 'cat' }] },
    { ...INHERITING, point: { character: 'nina', at: 'cat' }, throw: { character: 'nina', prop: 'ball', to: 'cat' }, extras: [{ id: 'cat', motion: 'walk' }, { id: 'dog', motion: 'idle' }] },
    { ...INHERITING, id: '03', hold: { character: 'nina', prop: 'ball' }, give: { from: 'nina', to: 'cat', prop: 'ball' } },
    { ...OPENING, id: '04', moves: [{ who: 'cat', path: 'fall' }] },
  ];
  const script: ScriptJson = { chapters: ['Um'], lines };
  const promoted = promotedScript(script, { index: 0, extraId: 'cat', characterId: 'mia' }).lines;
  assert.deepEqual(promoted[0]!.moves, [{ who: 'mia', path: 'arc', to: 'center' }, { who: 'kite', path: 'arc', to: 'mia' }]);
  assert.deepEqual((promoted[0]!.scene as { characters: unknown[] }).characters.at(-1), { character: 'mia', position: 'left' });
  assert.deepEqual(promoted[1]!.point, { character: 'nina', at: 'mia' });
  assert.deepEqual(promoted[1]!.throw, { character: 'nina', prop: 'ball', to: 'mia' });
  assert.deepEqual(promoted[1]!.extras, [{ id: 'dog', motion: 'idle' }]);
  assert.deepEqual(promoted[2]!.give, { from: 'nina', to: 'mia', prop: 'ball' });
  assert.equal(promoted[3], lines[3], 'the next scene is another stage: left alone');
  assert.equal(promoted[1]!.text, 'Olha.');
});

test("the dialog starts from the extra's own id when it is free, else from the name; a cast member on the same animal (not on stage) comes first", () => {
  const look = castFileChoice(CAT, 'x', 'X');
  assert.deepEqual(promotionDefaults({ entry: CAT, extraId: 'cat', language: 'pt-BR', look }, { cast: [], taken: [], onStage: [] }), { name: 'Gato', id: 'cat' });
  assert.deepEqual(promotionDefaults({ entry: CAT, extraId: 'cat', language: 'pt-BR', look }, { cast: [], taken: ['cat'], onStage: [] }), { name: 'Gato', id: 'gato' });
  const mia = { id: 'mia', name: 'Mia', body: true, hands: false, rig: 'quadruped', parameters: { animal: 'cat' } };
  assert.deepEqual(promotionDefaults({ entry: CAT, extraId: 'cat', language: 'pt-BR', look }, { cast: [mia], taken: ['mia'], onStage: [] }), { name: 'Mia', id: 'mia' });
  assert.deepEqual(promotionDefaults({ entry: CAT, extraId: 'cat', language: 'pt-BR', look }, { cast: [mia], taken: ['mia'], onStage: ['mia'] }), { name: 'Gato', id: 'cat' });
});

test('what the dialog makes of a name and id: new, reuse of the same animal, an id or a name in use, an id that is no plain name', () => {
  const look = castFileChoice(CAT, 'x', 'X');
  const mia = { id: 'mia', name: 'Mia', body: true, hands: false, rig: 'quadruped', parameters: { animal: 'cat' } };
  const rex = { id: 'rex', name: 'Rex', body: true, hands: false, rig: 'quadruped', parameters: { animal: 'dog' } };
  const context = { cast: [mia, rex], taken: ['mia', 'rex', 'kite'], onStage: [] as string[] };
  assert.equal(promotionStanding({ name: 'Lua', id: 'lua' }, look, context), 'new');
  assert.equal(promotionStanding({ name: 'Mia', id: 'mia' }, look, context), 'reuse');
  assert.equal(promotionStanding({ name: 'Mia', id: 'mia' }, look, { ...context, onStage: ['mia'] }), 'idTaken');
  assert.equal(promotionStanding({ name: 'Rexinho', id: 'rex' }, look, context), 'idTaken');
  assert.equal(promotionStanding({ name: 'Pipa', id: 'kite' }, look, context), 'idTaken');
  assert.equal(promotionStanding({ name: ' rex ', id: 'rex2' }, look, context), 'nameTaken');
  assert.equal(promotionStanding({ name: '', id: 'lua' }, look, context), 'noName');
  assert.equal(promotionStanding({ name: 'Lua', id: 'Lua!' }, look, context), 'badId');
});
