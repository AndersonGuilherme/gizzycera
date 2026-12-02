import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LessonLedger } from '../../../src/domain/knowledge/LessonLedger.ts';
import type { Lesson, LessonDraft } from '../../../src/domain/knowledge/Lesson.ts';

const lesson = (id: string, extra: Partial<Lesson> = {}): Lesson => ({
  id, date: '2026-12-01', origin: 'EP002', kinds: ['kids'], outcome: 'erro', what: 'o que houve', rule: `regra ${id}`,
  why: 'porque', check: 'revisão', checkMode: 'revisao', severity: 'media', status: 'ativa', ...extra,
});

const draft = (extra: Partial<LessonDraft> = {}): LessonDraft => ({
  date: '2026-12-02', origin: 'EP003', kinds: ['kids', 'story'], outcome: 'erro', what: 'algo', rule: 'nova regra', why: 'porque', check: 'olhar', checkMode: 'revisao', severity: 'alta', ...extra,
});

test('a ledger reads lessons whose ids follow the sequence of its prefix', () => {
  const ledger = LessonLedger.of('L', [lesson('L001'), lesson('L002')]);
  assert.deepEqual(ledger.lessons().map(({ id }) => id), ['L001', 'L002']);
});

test('a repeated id, a gap in the sequence (a deleted lesson) or a foreign prefix is refused', () => {
  assert.throws(() => LessonLedger.of('L', [lesson('L001'), lesson('L001')]), /L001/);
  assert.throws(() => LessonLedger.of('L', [lesson('L001'), lesson('L003')]), /L002/);
  assert.throws(() => LessonLedger.of('S', [lesson('L001')]), /S001/);
});

test('a superseded lesson must point to a lesson of the same ledger, and an active one must not point anywhere', () => {
  assert.throws(() => LessonLedger.of('L', [lesson('L001', { status: 'substituida' })]), /replacedBy/);
  assert.throws(() => LessonLedger.of('L', [lesson('L001', { status: 'substituida', replacedBy: 'L009' })]), /L009/);
  assert.throws(() => LessonLedger.of('L', [lesson('L001', { replacedBy: 'L001' })]), /ativa/);
  assert.doesNotThrow(() => LessonLedger.of('L', [lesson('L001', { status: 'substituida', replacedBy: 'L002' }), lesson('L002')]));
});

test('adding a lesson gives it the next id and keeps every lesson before it', () => {
  const { ledger, added } = LessonLedger.of('S', [lesson('S001')]).adding(draft());
  assert.equal(added.id, 'S002');
  assert.equal(added.status, 'ativa');
  assert.deepEqual(ledger.lessons().map(({ id }) => id), ['S001', 'S002']);
  assert.equal(LessonLedger.of('L', []).adding(draft()).added.id, 'L001');
});

test('a lesson that replaces another marks the old one as superseded by it, never removing it', () => {
  const { ledger } = LessonLedger.of('L', [lesson('L001'), lesson('L002')]).adding(draft({ replaces: 'L001' }));
  const [old, , fresh] = ledger.lessons();
  assert.deepEqual([old!.status, old!.replacedBy], ['substituida', 'L003']);
  assert.equal(fresh!.status, 'ativa');
  assert.equal('replaces' in fresh!, false);
});

test('replacing a lesson that is not in the ledger, or one already superseded, is refused', () => {
  assert.throws(() => LessonLedger.of('L', [lesson('L001')]).adding(draft({ replaces: 'L007' })), /L007/);
  const superseded = LessonLedger.of('L', [lesson('L001', { status: 'substituida', replacedBy: 'L002' }), lesson('L002')]);
  assert.throws(() => superseded.adding(draft({ replaces: 'L001' })), /já foi substituída/);
});

test('a lesson needs a rule, and its date in the AAAA-MM-DD form', () => {
  assert.throws(() => LessonLedger.of('L', []).adding(draft({ rule: '  ' })), /regra/);
  assert.throws(() => LessonLedger.of('L', []).adding(draft({ date: '01/12/2026' })), /AAAA-MM-DD/);
});

test('the active lessons of a kind leave out superseded ones and the ones of other kinds', () => {
  const ledger = LessonLedger.of('L', [
    lesson('L001', { status: 'substituida', replacedBy: 'L003' }), lesson('L002', { kinds: ['course'] }), lesson('L003', { kinds: ['kids', 'story'] }),
  ]);
  assert.deepEqual(ledger.active('kids').map(({ id }) => id), ['L003']);
  assert.deepEqual(ledger.active('course').map(({ id }) => id), ['L002']);
});
