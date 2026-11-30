import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_RULES, chooseShot } from '../../../src/domain/shot/shotRules.ts';
import type { CutContext, PlannedShot, ShotLine } from '../../../src/domain/shot/ShotInput.ts';

const lineOf = (over: Partial<ShotLine> = {}): ShotLine => ({ start: 0, spokenEnd: 90, end: 100, sceneKey: 0, speaker: 'a', onStage: ['a', 'b'], question: false, named: [], ...over });
const cutOf = (over: Partial<CutContext> = {}): CutContext => ({
  from: 30, to: 90, sceneKey: 0, opening: false, named: false, line: lineOf(), speakers: ['a', 'b'], focuses: [], history: [], inserted: new Set(), ...over,
});
const shotOf = (type: PlannedShot['type'], who: string[] = [], from = 0): PlannedShot => ({ from, sceneKey: 0, type, who, named: false });
const always = () => true;
const pick = (cut: CutContext, present: (who: string, frame: number) => boolean = always) => {
  const shot = chooseShot(cut, present);
  return shot && [shot.type, shot.who];
};

test('seven rules, in order', () => assert.equal(SHOT_RULES.length, 7));

test('a named request wins as given, even at an opening with a contact', () => {
  const cut = cutOf({ opening: true, named: true, request: { type: 'two', who: ['b', 'a'] }, focuses: [{ from: 0, to: 60, kind: 'contact', who: ['a', 'b'] }] });
  assert.deepEqual(chooseShot(cut, always), { from: 30, sceneKey: 0, type: 'two', who: ['b', 'a'], named: true });
});

test('a contact gives a two-shot on its pair; inside holding hands it alternates with wide', () => {
  const hold = { from: 0, to: 300, kind: 'hold-hands' as const, who: ['a', 'b'] };
  assert.deepEqual(pick(cutOf({ focuses: [hold] })), ['two', ['a', 'b']]);
  assert.deepEqual(pick(cutOf({ focuses: [hold], previous: shotOf('two', ['a', 'b']) })), ['wide', []]);
});

test('the opening is wide', () => assert.deepEqual(pick(cutOf({ opening: true })), ['wide', []]));

test('the last third of a question cuts to the listener', () => {
  const line = lineOf({ question: true });
  assert.deepEqual(pick(cutOf({ line, from: 61, next: lineOf({ speaker: 'b' }) })), ['reaction', ['b']]);
  assert.deepEqual(pick(cutOf({ line, from: 61, next: lineOf({ speaker: 'c' }) })), ['reaction', ['b']]);
  assert.deepEqual(pick(cutOf({ line, from: 30, next: lineOf({ speaker: 'b' }) })), ['close', ['a']]);
});

test('a prop gets one insert per focus, never right after another insert', () => {
  const focus = { from: 0, to: 60, kind: 'prop' as const, who: ['kite'] };
  assert.deepEqual(pick(cutOf({ focuses: [focus] })), ['insert', ['kite']]);
  assert.deepEqual(pick(cutOf({ focuses: [focus], inserted: new Set([focus]) })), ['close', ['a']]);
  assert.deepEqual(pick(cutOf({ focuses: [focus], previous: shotOf('insert', ['ball']) })), ['close', ['a']]);
});

test('the speaker on stage gets a close, then a medium after its close', () => {
  assert.deepEqual(pick(cutOf()), ['close', ['a']]);
  assert.deepEqual(pick(cutOf({ history: [shotOf('close', ['a']), shotOf('close', ['b'])] })), ['medium', ['a']]);
});

test('a narrator gets a two-shot on the last two speakers on stage, else wide', () => {
  const line = lineOf({ speaker: 'narrator' });
  assert.deepEqual(pick(cutOf({ line })), ['two', ['a', 'b']]);
  assert.deepEqual(pick(cutOf({ line, speakers: ['a'] })), ['wide', []]);
  assert.deepEqual(pick(cutOf({ line: undefined, speakers: [] })), ['wide', []]);
});

test('a shot equal to the previous one takes its alternate', () => {
  assert.deepEqual(pick(cutOf({ previous: shotOf('close', ['a']) })), ['medium', ['a']]);
  assert.deepEqual(pick(cutOf({ line: lineOf({ speaker: 'narrator' }), speakers: ['a'], previous: shotOf('wide') })), ['medium', ['a']]);
  const question = cutOf({ line: lineOf({ question: true }), from: 61, next: lineOf({ speaker: 'b' }), previous: shotOf('reaction', ['b']) });
  assert.deepEqual(pick(question), ['close', ['a']]);
});

test('a subject missing at the cut moves on to the next rule', () => {
  assert.deepEqual(pick(cutOf(), (who) => who !== 'a'), ['wide', []]);
  const named = cutOf({ named: true, request: { type: 'close', who: 'b' } });
  assert.deepEqual(pick(named, (who) => who !== 'b'), ['close', ['a']]);
});
