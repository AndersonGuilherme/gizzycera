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

const svg = (body: string) => `<svg viewBox="0 0 100 100">${body}</svg>`;

test('element names that are object prototype keys are refused like any other element', () => {
  assert.throws(() => parsePropSvg(svg('<constructor fill="none"/>'), 'proto.svg'), /proto\.svg: constructor não é aceito/);
  assert.throws(() => parsePropSvg(svg('<toString fill="#ffffff"/>'), 'proto.svg'), /proto\.svg: toString não é aceito/);
  assert.throws(() => parsePropSvg(svg('<path d="M0 0 L5 5 Z" fill="none" constructor="1"/>'), 'proto.svg'), /proto\.svg: atributo "constructor" não é aceito em path/);
});

test('a part id is lower-case letters, digits and "-"', () => {
  assert.throws(() => parsePropSvg(svg('<g id="Lid 2"></g>'), 'id.svg'), /id\.svg: .*"Lid 2".*a-z, 0-9/);
  assert.doesNotThrow(() => parsePropSvg(svg('<g id="lid-2"></g>'), 'id.svg'));
});

test('lengths are above 0 and opacity goes from 0 to 1', () => {
  const refused = [
    '<circle cx="5" cy="5" r="0" fill="none"/>',
    '<ellipse cx="5" cy="5" rx="-1" ry="2" fill="none"/>',
    '<ellipse cx="5" cy="5" rx="1" ry="0" fill="none"/>',
    '<rect x="0" y="0" width="0" height="5" fill="none"/>',
    '<rect x="0" y="0" width="5" height="-5" fill="none"/>',
    '<rect x="0" y="0" width="5" height="5" rx="0" fill="none"/>',
    '<path d="M0 0 L5 5" fill="none" stroke="#ffffff" stroke-width="0"/>',
    '<path d="M0 0 L5 5 Z" fill="#ffffff" opacity="1.5"/>',
    '<path d="M0 0 L5 5 Z" fill="#ffffff" opacity="-0.1"/>',
  ];
  refused.forEach((body) => assert.throws(() => parsePropSvg(svg(body), 'size.svg'), /size\.svg: /, body));
});

test('size limits: file, shapes, nesting depth and path data, each naming the file', () => {
  assert.throws(() => parsePropSvg(svg(`<!--${'x'.repeat(205 * 1024)}-->`), 'big.svg'), /big\.svg: .*200 KB/);
  assert.throws(() => parsePropSvg(svg('<circle cx="5" cy="5" r="1" fill="none"/>'.repeat(501)), 'many.svg'), /many\.svg: .*500 formas/);
  const nested = (depth: number) => Array.from({ length: depth }, (_, i) => `<g id="p${i}">`).join('') + '</g>'.repeat(depth);
  assert.doesNotThrow(() => parsePropSvg(svg(nested(8)), 'deep.svg'));
  assert.throws(() => parsePropSvg(svg(nested(9)), 'deep.svg'), /deep\.svg: .*8 níveis/);
  const long = `M0 0 ${'L1 1 '.repeat(4100)}Z`;
  assert.throws(() => parsePropSvg(svg(`<path d="${long}" fill="none"/>`), 'long.svg'), /long\.svg: .*20000 caracteres/);
});

test('data-glow="soft" marks a soft halo, the shapes a lit prop redraws over a dark room; another value is refused', () => {
  const { art } = parsePropSvg(svg('<g id="glow"><ellipse cx="50" cy="50" rx="40" ry="30" fill="#ffd98a" opacity="0.2" data-glow="soft"/><circle cx="50" cy="50" r="5" fill="#ffd98a"/></g>'), 'lamp.svg');
  const [halo, bulb] = art.parts[0]!.shapes;
  assert.equal(halo!.glow, true);
  assert.equal(bulb!.glow, undefined);
  assert.throws(() => parsePropSvg(svg('<circle cx="5" cy="5" r="5" fill="#ffffff" data-glow="yes"/>'), 'lamp.svg'), /lamp\.svg: data-glow "yes" inválido \(use "soft"/);
});
