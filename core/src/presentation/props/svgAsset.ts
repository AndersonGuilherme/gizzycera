import type { Point } from '../../domain/drawing/Silhouette.ts';
import type { Rectangle } from '../../domain/layout/Box.ts';
import type { Paint, PropArt, PropPart, PropShape } from './PropArt.ts';
import { isShape, numbersOf, shapeOf } from './svgShapes.ts';
import { svgError, svgTagsOf, type SvgTag } from './svgTags.ts';

const PART_ID = /^[a-z0-9-]+$/;
// Limits that keep a drawing light enough to trace in chalk every frame.
const MOST_SHAPES = 500;
const DEEPEST_PART = 8;

type Group = { id: string; pivot?: Point; shapes: PropShape[]; parts: PropPart[] };
type Open = Readonly<{ name: string; group: Group }>;
type Reading = {
  file: string; stack: Open[]; root?: Group; viewBox?: Rectangle; done: boolean; parts: string[]; slots: Set<string>; shapes: number;
};

export type ParsedPropSvg = Readonly<{ viewBox: Rectangle; art: PropArt; parts: readonly string[]; slots: readonly string[] }>;

const slotOf = (paint: Paint | undefined) => (paint && paint !== 'none' && 'slot' in paint ? [paint.slot] : []);

function openSvg(tag: SvgTag, reading: Reading): Group {
  if (reading.root) throw svgError(reading.file, 'svg dentro de svg não é aceito');
  const text = tag.attributes.viewBox;
  if (text === undefined) throw svgError(reading.file, 'o svg precisa de viewBox="minX minY largura altura"');
  const [x, y, width, height] = numbersOf(text, 4, reading.file) as [number, number, number, number];
  if (!(width > 0 && height > 0)) throw svgError(reading.file, `viewBox "${text}" precisa de largura e altura maiores que 0`);
  reading.viewBox = { x, y, width, height };
  reading.root = { id: '', shapes: [], parts: [] };
  return reading.root;
}

function checkPart(id: string | undefined, reading: Reading): asserts id is string {
  if (!id) throw svgError(reading.file, 'todo g precisa de id (o nome da parte)');
  if (!PART_ID.test(id)) throw svgError(reading.file, `id de parte "${id}" inválido (use a-z, 0-9 e "-")`);
  if (reading.stack.length > DEEPEST_PART) throw svgError(reading.file, `a parte "${id}" passa de ${DEEPEST_PART} níveis de g dentro de g`);
  if (reading.parts.includes(id)) throw svgError(reading.file, `a parte "${id}" aparece mais de uma vez`);
}

function openGroup(tag: SvgTag, reading: Reading, parent: Group): Group {
  const { id, 'data-pivot': pivot } = tag.attributes;
  checkPart(id, reading);
  reading.parts.push(id);
  const [x, y] = pivot === undefined ? [] : numbersOf(pivot, 2, reading.file);
  const group: Group = { id, ...(pivot !== undefined && { pivot: { x: x!, y: y! } }), shapes: [], parts: [] };
  parent.parts.push(group);
  return group;
}

function addShape(tag: SvgTag, reading: Reading, parent: Group): Group {
  reading.shapes += 1;
  if (reading.shapes > MOST_SHAPES) throw svgError(reading.file, `o desenho passa de ${MOST_SHAPES} formas (simplifique)`);
  const shape = shapeOf(tag, reading.file);
  [...slotOf(shape.fill), ...slotOf(shape.stroke?.paint)].forEach((slot) => reading.slots.add(slot));
  parent.shapes.push(shape);
  return parent;
}

function parentOf(tag: SvgTag, reading: Reading): Group {
  const top = reading.stack.at(-1);
  if (!top) throw svgError(reading.file, 'o desenho precisa começar com <svg>');
  if (isShape(top.name)) throw svgError(reading.file, `${tag.name} dentro de ${top.name} não é aceito`);
  return top.group;
}

function open(tag: SvgTag, reading: Reading): void {
  if (reading.done) throw svgError(reading.file, `${tag.name} depois do fim do svg`);
  if (tag.name === 'svg') return void reading.stack.push({ name: tag.name, group: openSvg(tag, reading) });
  const parent = parentOf(tag, reading);
  const group = isShape(tag.name) ? addShape(tag, reading, parent) : openGroup(tag, reading, parent);
  reading.stack.push({ name: tag.name, group });
}

function close(tag: SvgTag, reading: Reading): void {
  const top = reading.stack.pop();
  if (top?.name !== tag.name) throw svgError(reading.file, `</${tag.name}> não fecha nada aberto`);
  reading.done = reading.stack.length === 0;
}

function step(tag: SvgTag, reading: Reading): void {
  if (tag.kind !== 'close') open(tag, reading);
  if (tag.kind !== 'open') close(tag, reading);
}

/**
 * Reads a library drawing in the SVG subset (g, path, ellipse, circle, rect, slot or hex paints): its view box, its
 * art as absolute path data, its part ids (in order) and the colour slots it uses. Anything else names the file.
 */
export function parsePropSvg(text: string, file: string): ParsedPropSvg {
  const reading: Reading = { file, stack: [], done: false, parts: [], slots: new Set(), shapes: 0 };
  svgTagsOf(text, file).forEach((tag) => step(tag, reading));
  if (!reading.done || !reading.root || !reading.viewBox) throw svgError(file, 'o svg não foi fechado (falta </svg> ou um </g>)');
  const { shapes, parts } = reading.root;
  return { viewBox: reading.viewBox, art: { shapes, parts }, parts: reading.parts, slots: [...reading.slots] };
}
