import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../src/domain/DomainError.ts';
import { REVISION_LIMITS, ScriptRevision } from '../../../src/domain/idea/ScriptRevision.ts';

test('each kind of revision is read with what it needs, and the instruction is trimmed', () => {
  assert.deepEqual(ScriptRevision.fromJson({ kind: 'whole' }).toJson(), { kind: 'whole', lineIds: [], count: 0, instruction: '' });
  const more = ScriptRevision.fromJson({ kind: 'continue', count: 3, instruction: '  um final feliz ' });
  assert.equal(more.kind(), 'continue');
  assert.equal(more.count(), 3);
  assert.equal(more.instruction(), 'um final feliz');
  const rewrite = ScriptRevision.fromJson({ kind: 'rewrite', lineIds: ['02', '05'], instruction: 'mais curto' });
  assert.deepEqual(rewrite.lineIds(), ['02', '05']);
  assert.equal(rewrite.touchesLine('05'), true);
  assert.equal(rewrite.touchesLine('03'), false);
  assert.deepEqual(ScriptRevision.fromJson({ kind: 'stage', lineIds: ['01'] }).lineIds(), ['01']);
});

test('a revision without what it needs is refused in pt-BR, naming the field', () => {
  const refused = (json: unknown, message: RegExp) => assert.throws(() => ScriptRevision.fromJson(json), (error: Error) => error instanceof DomainError && message.test(error.message));
  refused(null, /revisão inválida: esperava um objeto/);
  refused({ kind: 'translate' }, /kind: "translate" inválido \(use whole, continue, rewrite, stage, part, blocks\)/);
  refused({ kind: 'continue' }, /count: um número inteiro de 1 a 20/);
  refused({ kind: 'continue', count: 21 }, /count: um número inteiro de 1 a 20/);
  refused({ kind: 'continue', count: 2.5 }, /count/);
  refused({ kind: 'rewrite' }, /lineIds: escolha ao menos uma fala/);
  refused({ kind: 'stage', lineIds: ['01', '01'] }, /lineIds: a fala "01" aparece duas vezes/);
  refused({ kind: 'stage', lineIds: [3] }, /lineIds: cada fala é o id dela/);
  refused({ kind: 'rewrite', lineIds: Array.from({ length: REVISION_LIMITS.lines + 1 }, (_value, index) => String(index)) }, /lineIds: no máximo 40 falas/);
  refused({ kind: 'whole', instruction: 'x'.repeat(REVISION_LIMITS.instruction + 1) }, /instruction: no máximo 600 caracteres/);
  refused({ kind: 'whole', instruction: 7 }, /instruction: um texto/);
});

test('a revision of lines refuses a line the script does not have', () => {
  const revision = ScriptRevision.fromJson({ kind: 'rewrite', lineIds: ['01', '09'] });
  assert.throws(() => revision.requireLines(['01', '02']), /a fala "09" não existe no roteiro/);
  assert.doesNotThrow(() => revision.requireLines(['01', '09']));
  assert.doesNotThrow(() => ScriptRevision.fromJson({ kind: 'whole' }).requireLines([]));
});

test('part takes the pasted suggestions (trimmed, at most 2000 characters); the other kinds ignore them', () => {
  const part = ScriptRevision.fromJson({ kind: 'part', suggestions: '  o Fofo devia voar \n' });
  assert.equal(part.kind(), 'part');
  assert.equal(part.suggestions(), 'o Fofo devia voar');
  assert.deepEqual(part.toJson(), { kind: 'part', lineIds: [], count: 0, instruction: '', suggestions: 'o Fofo devia voar' });
  assert.equal(ScriptRevision.fromJson({ kind: 'part' }).suggestions(), '');
  assert.equal(REVISION_LIMITS.suggestions, 2000);
  assert.equal(ScriptRevision.fromJson({ kind: 'part', suggestions: 'x'.repeat(2000) }).suggestions().length, 2000);
  assert.throws(() => ScriptRevision.fromJson({ kind: 'part', suggestions: 'x'.repeat(2001) }), (error: Error) => error instanceof DomainError && error.message === 'revisão inválida: suggestions: no máximo 2000 caracteres');
  assert.throws(() => ScriptRevision.fromJson({ kind: 'part', suggestions: 7 }), /revisão inválida: suggestions: um texto/);
  const rewrite = ScriptRevision.fromJson({ kind: 'rewrite', lineIds: ['01'], suggestions: 'ignorada' });
  assert.equal(rewrite.suggestions(), '');
  assert.equal('suggestions' in rewrite.toJson(), false, 'no new key for the other kinds');
  assert.deepEqual(ScriptRevision.fromJson({ kind: 'blocks' }).toJson(), { kind: 'blocks', lineIds: [], count: 0, instruction: '' });
});
