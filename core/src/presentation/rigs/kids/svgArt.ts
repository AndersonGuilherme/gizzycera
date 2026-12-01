import { INK } from '../../../domain/drawing/Crayon.ts';

/** SVG markup of a piece of hand-drawn art (the kids' rigs are drawn from the approved art as markup). */
export type Art = string;

/** A centre and two radii. */
export type Oval = Readonly<{ x: number; y: number; rx: number; ry: number }>;

const pen = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** A filled path with the ink outline (`width` 0: no outline). */
export const shape = (path: string, fill: string, width = 8): Art => `<path d="${path}" fill="${fill}" ${width ? pen(INK, width) : ''}/>`;

/** An open stroke, in ink unless another colour is given. */
export const line = (path: string, width = 5, color = INK): Art => `<path d="${path}" fill="none" ${pen(color, width)}/>`;

/** A filled ellipse with the ink outline (`width` 0: none). */
export const ellipse = ({ x, y, rx, ry }: Oval, fill: string, width = 0): Art =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${width ? pen(INK, width) : ''}/>`;

/** Art under a transform. */
export const group = (transform: string, art: Art): Art => `<g transform="${transform}">${art}</g>`;

/** Art moved to (x, y). */
export const at = (x: number, y: number, art: Art): Art => group(`translate(${x} ${y})`, art);
