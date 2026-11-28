import type { MouthOutline } from '../../domain/character/MouthLayout.ts';

/** Face units to an SVG point (`at`) and to a length (`px`), for one rig's face: where its mouth line is and how big. */
type Units = Readonly<{ at: (x: number, y: number) => string; px: (units: number) => number }>;
type Outline<Kind extends MouthOutline['kind']> = Extract<MouthOutline, { kind: Kind }>;

const PATHS: Readonly<{ [Kind in MouthOutline['kind']]: (outline: Outline<Kind>, units: Units) => string }> = {
  pressed: ({ width }, { at }) => `M${at(-width / 2, 0)} L${at(width / 2, 0)}`,
  line: ({ width, tilt, bend }, { at }) => `M${at(-width / 2, tilt / 2)} Q${at(0, bend)} ${at(width / 2, -tilt / 2)}`,
  wave: ({ width, tilt, wave }, { at }) => `M${at(-width / 2, tilt / 2)} Q${at(-width / 4, tilt / 2 - wave)} ${at(0, 0)} T${at(width / 2, -tilt / 2)}`,
  cubic: ({ width, tilt, upper, lower }, { at }) => {
    const [left, right] = [-width / 2, width / 2];
    return `M${at(left, 0)} C${at(left + 2, upper)} ${at(right - 2, upper)} ${at(right, -tilt / 2)}`
      + ` C${at(right - 1, lower)} ${at(left + 1, lower)} ${at(left, 0)} Z`;
  },
  oval: ({ width, height, center }, { at, px }) => {
    const [rx, ry] = [px(width / 2), px(height / 2)];
    return `M${at(-width / 2, center)} A${rx},${ry} 0 1,0 ${at(width / 2, center)} A${rx},${ry} 0 1,0 ${at(-width / 2, center)} Z`;
  },
  rounded: ({ width, height, center, corner }, { at }) => {
    const [x0, y0, x1, y1] = [-width / 2, center - height / 2, width / 2, center + height / 2];
    return `M${at(x0 + corner, y0)} L${at(x1 - corner, y0)} Q${at(x1, y0)} ${at(x1, y0 + corner)} L${at(x1, y1 - corner)}`
      + ` Q${at(x1, y1)} ${at(x1 - corner, y1)} L${at(x0 + corner, y1)} Q${at(x0, y1)} ${at(x0, y1 - corner)}`
      + ` L${at(x0, y0 + corner)} Q${at(x0, y0)} ${at(x0 + corner, y0)} Z`;
  },
};

/**
 * The SVG path of a mouth outline the domain laid out (`MouthLayout`), shared by every rig that draws the viseme mouth
 * (Gizzy, the animals): `at` turns face units into a point of the rig's drawing, `px` a length.
 */
export function mouthPath(outline: MouthOutline, at: (x: number, y: number) => string, px: (units: number) => number): string {
  return (PATHS[outline.kind] as (outline: MouthOutline, units: Units) => string)(outline, { at, px });
}
