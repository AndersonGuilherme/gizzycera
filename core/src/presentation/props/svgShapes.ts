import type { Point } from '../../domain/drawing/Silhouette.ts';
import { Silhouette } from '../../domain/drawing/Silhouette.ts';
import type { Rectangle } from '../../domain/layout/Box.ts';
import type { Paint, PropShape } from './PropArt.ts';
import { svgError, type SvgTag } from './svgTags.ts';

const SLOT = /^var\(--c-([a-z0-9-]+)\)$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const MOST_PATH_CHARACTERS = 20000;

/** A required number attribute of a tag. */
export function numberOf(tag: SvgTag, name: string, file: string): number {
  const text = tag.attributes[name];
  if (text === undefined) throw svgError(file, `${tag.name} precisa de "${name}"`);
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value)) throw svgError(file, `${name} "${text}" não é um número em ${tag.name}`);
  return value;
}

/** A length attribute: a number above 0. */
export function lengthOf(tag: SvgTag, name: string, file: string): number {
  const value = numberOf(tag, name, file);
  if (value <= 0) throw svgError(file, `${name} "${value}" em ${tag.name} precisa ser maior que 0`);
  return value;
}

function opacityOf(tag: SvgTag, file: string): number | undefined {
  if (tag.attributes.opacity === undefined) return undefined;
  const value = numberOf(tag, 'opacity', file);
  if (value < 0 || value > 1) throw svgError(file, `opacity "${value}" em ${tag.name} vai de 0 a 1`);
  return value;
}

function pathData(tag: SvgTag, file: string): string {
  const data = tag.attributes.d ?? '';
  if (data.length > MOST_PATH_CHARACTERS) throw svgError(file, `um path passa de ${MOST_PATH_CHARACTERS} caracteres (divida ou simplifique a forma)`);
  return data;
}

/** Numbers separated by spaces or commas (`viewBox`, `data-pivot`), exactly `count` of them. */
export function numbersOf(text: string, count: number, file: string): number[] {
  const values = text.trim().split(/[\s,]+/).map(Number);
  if (values.length !== count || !values.every(Number.isFinite)) throw svgError(file, `"${text}" precisa de ${count} números`);
  return values;
}

function paintOf(tag: SvgTag, attribute: string, file: string): Paint {
  const value = tag.attributes[attribute] ?? '';
  const slot = SLOT.exec(value);
  if (slot) return { slot: slot[1]! };
  if (HEX.test(value)) return { color: value.toLowerCase() };
  if (value === 'none') return 'none';
  throw svgError(file, `${attribute} "${value}" inválido em ${tag.name} (use var(--c-<cor>), #rrggbb ou none)`);
}

function plainRectangle({ x, y, width, height }: Rectangle): Silhouette {
  return Silhouette.parse(`M${x},${y} H${x + width} V${y + height} H${x} Z`);
}

const center = (tag: SvgTag, file: string): Point => ({ x: numberOf(tag, 'cx', file), y: numberOf(tag, 'cy', file) });
const rectangle = (tag: SvgTag, file: string): Rectangle =>
  ({ x: numberOf(tag, 'x', file), y: numberOf(tag, 'y', file), width: lengthOf(tag, 'width', file), height: lengthOf(tag, 'height', file) });

// Each shape element as one outline: ellipses, circles and rectangles become path data.
const OUTLINES: Readonly<Record<string, (tag: SvgTag, file: string) => Silhouette>> = {
  path: (tag, file) => Silhouette.parse(pathData(tag, file)),
  ellipse: (tag, file) => Silhouette.ellipse(center(tag, file), lengthOf(tag, 'rx', file), lengthOf(tag, 'ry', file)),
  circle: (tag, file) => Silhouette.ellipse(center(tag, file), lengthOf(tag, 'r', file), lengthOf(tag, 'r', file)),
  rect: (tag, file) => (tag.attributes.rx === undefined ? plainRectangle(rectangle(tag, file)) : Silhouette.roundedRect(rectangle(tag, file), lengthOf(tag, 'rx', file))),
};

// A path the domain refuses (relative or arc commands, two "M") gets the file's name in front.
function named(error: unknown, tag: SvgTag, file: string): Error {
  const message = (error as Error).message;
  return message.startsWith(`${file}:`) ? (error as Error) : svgError(file, `${tag.name}: ${message}`);
}

function outlineOf(tag: SvgTag, file: string): string {
  try {
    return OUTLINES[tag.name]!(tag, file).path(); // isShape (an own key) was checked when the tag opened
  } catch (error) {
    throw named(error, tag, file);
  }
}

function strokeOf(tag: SvgTag, file: string): PropShape['stroke'] {
  if (tag.attributes.stroke === undefined) return undefined;
  return { paint: paintOf(tag, 'stroke', file), width: lengthOf(tag, 'stroke-width', file) };
}

function chalkOf(tag: SvgTag, file: string): boolean {
  const value = tag.attributes['data-chalk'];
  if (value !== undefined && value !== 'none') throw svgError(file, `data-chalk "${value}" inválido (use "none" para tirar o contorno de giz)`);
  return value === undefined;
}

function glowOf(tag: SvgTag, file: string): boolean {
  const value = tag.attributes['data-glow'];
  if (value !== undefined && value !== 'soft') throw svgError(file, `data-glow "${value}" inválido (use "soft" para um halo de luz)`);
  return value === 'soft';
}

/** Whether this element draws a shape (and so has no children). */
export const isShape = (name: string): boolean => Object.hasOwn(OUTLINES, name);

/** One shape element as path data with its paints. */
export function shapeOf(tag: SvgTag, file: string): PropShape {
  if (tag.attributes.fill === undefined) throw svgError(file, `${tag.name} precisa de "fill" (var(--c-<cor>), #rrggbb ou none)`);
  const shape: PropShape = { 'd': outlineOf(tag, file), fill: paintOf(tag, 'fill', file), chalk: chalkOf(tag, file) };
  const stroke = strokeOf(tag, file);
  const opacity = opacityOf(tag, file);
  return { ...shape, ...(stroke && { stroke }), ...(opacity !== undefined && { opacity }), ...(glowOf(tag, file) && { glow: true as const }) };
}
