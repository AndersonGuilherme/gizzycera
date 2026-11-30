import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTACTS, contactOfForm, filledContact, formOfContact } from '../../src/renderer/editor/contactChanges.ts';
import { armedOn, heldBy, touchableOn } from '../../src/renderer/editor/stageCast.ts';
import { withStageField } from '../../src/renderer/editor/stageChanges.ts';
import type { LineJson } from '../../src/shared/script.ts';
import { INHERITING, OPENING } from './elementFixtures.ts';
import portuguese from '../../src/shared/i18n/script.pt-BR.json' with { type: 'json' };
import english from '../../src/shared/i18n/script.en.json' with { type: 'json' };

const LISTS = { armed: ['nina', 'fofo'], touchable: ['nina', 'fofo', 'cat'], kinds: ['tickle', 'poke', 'touch', 'pat'], anchors: ['nose', 'head-top'], held: [] };
const SCENE = {
  type: 'scenario',
  characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'center' }, { character: 'fofo', position: 'right' }, { character: 'narrator', position: 'center' }],
  extras: [{ animal: 'cat', id: 'cat', position: 'far-left' }],
};
const CAST = [
  { id: 'nina', name: 'Nina', body: true, hands: true },
  { id: 'miau', name: 'Miau', body: true, hands: false },
  { id: 'fofo', name: 'Fofo', body: true, hands: true },
  { id: 'narrator', name: 'Narrador', body: false, hands: false },
];

test('a new touch: the first armed actor, the first other touchable and a tickle', () => {
  assert.deepEqual(filledContact('touch', {}, LISTS), { by: 'nina', target: 'fofo', kind: 'tickle' });
  assert.deepEqual(filledContact('touch', { by: 'fofo' }, LISTS), { by: 'fofo', target: 'nina', kind: 'tickle' });
});

test('the anchor and the held prop stay empty (automatic) until picked', () => {
  const touch = CONTACTS.touch;
  assert.deepEqual(touch.filter((slot) => slot.optional).map(({ key }) => key), ['at', 'with']);
  assert.equal('at' in filledContact('touch', {}, { ...LISTS, held: ['flower'] }), false);
});

test('a pair: two different characters with arms', () => {
  assert.deepEqual(filledContact('highFive', {}, LISTS), { first: 'nina', second: 'fofo' });
  assert.deepEqual(filledContact('hug', { first: 'fofo' }, LISTS), { first: 'fofo', second: 'nina' });
});

test('a pair is written as the script has it: `between` for most, a bare pair for a release (other fields kept)', () => {
  assert.deepEqual(contactOfForm('highFive', { first: 'nina', second: 'fofo', pop: true }), { between: ['nina', 'fofo'], pop: true });
  assert.deepEqual(contactOfForm('release', { first: 'nina', second: 'fofo' }), ['nina', 'fofo']);
  assert.deepEqual(formOfContact('holdHands', { between: ['nina', 'fofo'] }), { first: 'nina', second: 'fofo' });
  assert.deepEqual(formOfContact('release', ['nina', 'fofo']), { first: 'nina', second: 'fofo' });
  assert.deepEqual(formOfContact('touch', { by: 'nina', target: 'cat', kind: 'pat' }), { by: 'nina', target: 'cat', kind: 'pat' });
  assert.deepEqual(formOfContact('hug', undefined), {});
});

test('only characters with arms touch; any body on stage, an extra too, can be touched', () => {
  const line = { ...OPENING, scene: SCENE } as LineJson;
  assert.deepEqual(armedOn(line, SCENE, CAST), ['nina', 'fofo']);
  assert.equal(armedOn(line, SCENE, CAST).includes('miau'), false);
  assert.deepEqual(touchableOn(line, SCENE, CAST), ['nina', 'miau', 'fofo', 'cat']);
});

test('emptying who takes the contact out of the line', () => {
  const touched = withStageField(INHERITING, 'touch', { by: 'nina', target: 'fofo', kind: 'tickle' });
  assert.deepEqual(touched.touch, { by: 'nina', target: 'fofo', kind: 'tickle' });
  assert.equal('touch' in withStageField(touched, 'touch', undefined), false);
  assert.equal('release' in withStageField(withStageField(INHERITING, 'release', ['nina', 'fofo']), 'release', undefined), false);
});

test('what an actor holds when the line plays: held, given to it, not yet thrown or given away', () => {
  const lines: LineJson[] = [
    { ...OPENING, scene: SCENE, hold: { character: 'nina', prop: 'flower' } },
    { ...INHERITING, give: { from: 'nina', to: 'fofo', prop: 'flower' } },
    { ...INHERITING, id: '03', hold: { character: 'nina', prop: 'ball' } },
    { ...INHERITING, id: '04', throw: { character: 'nina', prop: 'ball' } },
  ];
  assert.deepEqual(heldBy(lines, 0, 'nina'), ['flower']);
  assert.deepEqual(heldBy(lines, 2, 'nina'), ['ball']);
  assert.deepEqual(heldBy(lines, 2, 'fofo'), ['flower']);
  assert.deepEqual(heldBy(lines, 3, 'nina'), []);
  assert.deepEqual(heldBy(lines, 3, undefined), []);
});

// Final review: as stage and check accept it, a prop the scene attaches to the actor's hand is in its hand ("com" lists it).
test('a prop the scene attaches to the actor\'s hand (no anchor, or the hand) is held; another anchor is not', () => {
  const props = [
    { prop: 'flower', id: 'flower', at: { of: 'nina' } }, { prop: 'ball', id: 'ball', at: { of: 'nina', anchor: 'hand' } },
    { prop: 'hat', id: 'hat', at: { of: 'nina', anchor: 'head-top' } }, { prop: 'cup', id: 'cup', at: { of: 'fofo' } },
  ];
  const lines: LineJson[] = [{ ...OPENING, scene: { ...SCENE, props } }, { ...INHERITING, give: { from: 'nina', to: 'fofo', prop: 'ball' } }];
  assert.deepEqual(heldBy(lines, 0, 'nina'), ['flower', 'ball']);
  assert.deepEqual(heldBy(lines, 1, 'nina'), ['flower']);
  assert.deepEqual(heldBy(lines, 1, 'fofo'), ['ball', 'cup']);
  const added: LineJson[] = [{ ...OPENING, scene: SCENE }, { ...INHERITING, props: [{ prop: 'flower', id: 'flower', at: { of: 'nina' } }] }];
  assert.deepEqual(heldBy(added, 1, 'nina'), ['flower'], 'a prop a line adds in the hand');
});

test('every contact label is in both languages: the contacts, the touch kinds, every body anchor and the hint', () => {
  const kinds = ['touch', 'highFive', 'holdHands', 'release', 'hug'].map((kind) => `interaction.${kind}`);
  const touches = ['tickle', 'poke', 'touch', 'pat'].map((kind) => `touchKind.${kind}`);
  const anchors = ['nose', 'head-top', 'cheek-left', 'cheek-right', 'shoulder-left', 'shoulder-right', 'hand-left', 'hand-right', 'belly', 'back'].map((anchor) => `bodyAnchor.${anchor}`);
  const keys = [...kinds, ...touches, ...anchors, 'editor.contactHint', 'editor.contacts', 'editor.anchorAuto'];
  const missing = (messages: Readonly<Record<string, string>>) => keys.filter((key) => !Object.hasOwn(messages, key));
  assert.deepEqual([missing(portuguese), missing(english)], [[], []]);
  assert.deepEqual([portuguese['interaction.highFive' as keyof typeof portuguese], english['editor.contactHint' as keyof typeof english]], ['toca aqui', 'Anyone out of reach walks over first.']);
});
