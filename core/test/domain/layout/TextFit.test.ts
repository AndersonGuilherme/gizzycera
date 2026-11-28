import { test } from 'node:test';
import assert from 'node:assert/strict';
import { characterUnits, TextFit } from '../../../src/domain/layout/TextFit.ts';
import { Font } from '../../../src/domain/layout/Font.ts';

// A 9:16 caption-sized text font: 48 px, up to 6 lines.
const CAPTION_FONT = Font.of({ family: 'text', size: 48, lineHeight: 1.25, maximumLines: 6 });
const withoutSpaces = (lines: readonly string[]) => lines.join('').replace(/\s+/g, '');

test('a short text stays at the base size on one line', () => {
  const r = TextFit.measure('Oi, eu sou a Ana.', CAPTION_FONT, 908);
  assert.deepEqual(r, { lines: ['Oi, eu sou a Ana.'], size: CAPTION_FONT.baseSize(), fits: true });
});
test('a 300-character line in the 9:16 caption shrinks and fits', () => {
  const r = TextFit.measure('x '.repeat(150), CAPTION_FONT, 908);
  assert.ok(r.fits);
  assert.ok(r.size < CAPTION_FONT.baseSize());
  assert.ok(r.size >= CAPTION_FONT.baseSize() * 0.6);
  assert.equal(withoutSpaces(r.lines), 'x'.repeat(150));
});
test('a word longer than the line is broken without losing characters', () => {
  const font = Font.of({ family: 'text', size: 100, lineHeight: 1, maximumLines: 1 });
  const r = TextFit.measure('A'.repeat(80), font, 908);
  assert.equal(r.fits, false);
  assert.equal(r.size, 60);
  assert.ok(r.lines.length > 1);
  assert.equal(withoutSpaces(r.lines), 'A'.repeat(80));
});
test('Font rejects a non-positive size', () => {
  assert.throws(() => Font.of({ family: 'text', size: 0, lineHeight: 1, maximumLines: 1 }), /fonte/);
});

test('the display family (heavy caps) is measured wider and shrinks a long word whole instead of breaking it', () => {
  const display = Font.of({ family: 'display', size: 120, lineHeight: 1.05, maximumLines: 3 });
  const fit = TextFit.measure('INACREDITÁVEL', display, 908);
  assert.deepEqual(fit.lines, ['INACREDITÁVEL']);
  assert.ok(fit.fits);
  assert.ok('INACREDITÁVEL'.length * fit.size * 0.7 <= 908);
});

test('the display family still breaks a word that does not fit even at 60%, and reports it', () => {
  const display = Font.of({ family: 'display', size: 120, lineHeight: 1.05, maximumLines: 1 });
  const fit = TextFit.measure('A'.repeat(40), display, 908);
  assert.equal(fit.fits, false);
});

test('the text family keeps its 0.58 em estimate', () => {
  const text = Font.of({ family: 'text', size: 100, lineHeight: 1.2, maximumLines: 1 });
  assert.equal(TextFit.measure('a'.repeat(17), text, 1000).size, 100);
  assert.notEqual(TextFit.measure('a'.repeat(18), text, 1000).size, 100);
});
test('wide display capitals (M, W) count as more than one character; other families are unchanged', () => {
  assert.equal(characterUnits('MW', 'text'), 2);
  assert.equal(characterUnits('MW', 'mono'), 2);
  assert.ok(characterUnits('MW', 'display') > 2.9);
  assert.equal(characterUnits('VOCE', 'display'), 4, 'ordinary capitals keep the 0.70 average');
  assert.equal(characterUnits('mw', 'display'), characterUnits('MW', 'display'), 'measured as capitals');
});
test('a display line of wide capitals that would pass by length alone needs a smaller size', () => {
  const display = Font.of({ family: 'display', size: 80, lineHeight: 1.1, maximumLines: 1 });
  // 14 characters fit 825 px at 80 px by length (14 × 56 = 784), but 8 M and 4 W are about 11.6 em wide.
  const fit = TextFit.measure('MMMM WWWW MMMM', display, 825);
  assert.ok(fit.size < 80);
  assert.ok(characterUnits('MMMM WWWW MMMM', 'display') * fit.size * 0.7 <= 825);
});

test('a display URL too long for the line breaks after a dot or a slash, keeps every character and fits', () => {
  const display = Font.of({ family: 'display', size: 140, lineHeight: 1.05, maximumLines: 2 });
  const url = 'GIZZYCERA.COM/EXEMPLOS';
  const fit = TextFit.measure(url, display, 1100);
  assert.equal(fit.fits, true);
  assert.equal(fit.lines.join(''), url);
  assert.equal(fit.lines.length, 2);
  assert.match(fit.lines[0]!, /[./]$/);
});
test('pieces of a word broken after a dot are not joined to each other with a space', () => {
  const text = Font.of({ family: 'text', size: 100, lineHeight: 1, maximumLines: 3 });
  // 1000 px at 58 px per character: about 17 characters per line.
  const fit = TextFit.measure('www.exemplo.com.br/caminho', text, 1000);
  assert.equal(fit.lines.join(''), 'www.exemplo.com.br/caminho');
  assert.ok(fit.lines.every((line) => !line.includes(' ')));
  assert.ok(fit.lines[0]!.endsWith('.') || fit.lines[0]!.endsWith('/'));
});
test('a display word without dots or slashes that does not fit is still reported', () => {
  const display = Font.of({ family: 'display', size: 140, lineHeight: 1.05, maximumLines: 2 });
  assert.equal(TextFit.measure('GIZZYCERAGIZZYCERAGIZZYCERA', display, 1100).fits, false);
});
