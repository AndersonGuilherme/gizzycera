import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import { parsePropSvg } from '../../../src/presentation/props/svgAsset.ts';

const SAMPLE_SVG = fileURLToPath(new URL('../../fixtures/library/props/toys/sample.svg', import.meta.url));

test('the subset parses: view box, nested parts with pivots, slot paints, circles as path data', async () => {
  const parsed = parsePropSvg(await readFile(SAMPLE_SVG, 'utf8'), 'sample.svg');
  assert.deepEqual(parsed.viewBox, { x: 0, y: 0, width: 100, height: 100 });
  assert.deepEqual(parsed.parts, ['lid', 'knob']);
  assert.deepEqual([...parsed.slots].sort(), ['accent', 'main']); // slots is readonly: sort a copy
  const knob = parsed.art.parts[0]!.parts[0]!;
  assert.deepEqual(knob.pivot, { x: 50, y: 20 });
  assert.doesNotThrow(() => Silhouette.parse(knob.shapes[0]!.d)); // a <circle> became absolute path data
});

test('paints, strokes, the chalk switch and opacity are read from the attributes', async () => {
  const { art } = parsePropSvg(await readFile(SAMPLE_SVG, 'utf8'), 'sample.svg');
  const [body, line] = art.shapes;
  assert.deepEqual(body!.fill, { slot: 'main' });
  assert.equal(body!.chalk, true);
  assert.deepEqual(line!.stroke, { paint: { color: '#ffffff' }, width: 3 });
  assert.equal(line!.fill, 'none');
  assert.equal(line!.opacity, 0.6);
  assert.equal(art.parts[0]!.parts[0]!.shapes[0]!.chalk, false);
});

test('anything outside the subset is refused, naming the file', () => {
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><text>oi</text></svg>', 'bad.svg'), /bad\.svg: text não é aceito \(use g, path, ellipse, circle, rect\)/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="m 0 0 l 5 5 z" fill="#ffffff"/></svg>', 'rel.svg'), /rel\.svg/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="M0 0 L5 5 Z" fill="red"/></svg>', 'red.svg'), /red\.svg/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="M0 0 L5 5 Z" transform="rotate(4)"/></svg>', 'tr.svg'), /atributo "transform" não é aceito em path/);
});

test('broken structure is refused: no view box, unclosed or duplicate parts, stray text', () => {
  assert.throws(() => parsePropSvg('<svg><path d="M0 0 L5 5 Z" fill="none"/></svg>', 'nobox.svg'), /nobox\.svg: .*viewBox/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><g id="lid"></svg>', 'open.svg'), /open\.svg/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><g id="lid"></g><g id="lid"></g></svg>', 'twice.svg'), /twice\.svg: .*"lid"/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10">oi</svg>', 'stray.svg'), /stray\.svg/);
});
