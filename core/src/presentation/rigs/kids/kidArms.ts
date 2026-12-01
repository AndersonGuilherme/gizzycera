import type { Arm, Hand } from '../../../domain/character/ArmGeometry.ts';
import type { ArmChain } from '../../../domain/character/HandReach.ts';
import { ellipse, group, line, shape, type Art } from './svgArt.ts';

/** How a kid's arm is dressed: a long sleeve (with its cuff) or a short one over the bare arm, the hand's colour; `tucked`: the hand is in a pocket. */
export type ArmStyle = Readonly<{ sleeve: string; long: boolean; cuff?: string; skin: string; thickness: number; paw?: boolean; tucked?: boolean }>;

type Drawn = Readonly<{ arm: Arm; chain: ArmChain; style: ArmStyle }>;

// A rounded limb segment hanging down from 0, `length` long.
const limb = (length: number, width: number, fill: string): Art =>
  `<rect x="${-width / 2}" y="${-width * 0.45}" width="${width}" height="${length + width * 0.9}" rx="${width / 2}" fill="${fill}" stroke="#4a2a1e" stroke-width="4.5"/>`;

const HANDS: Readonly<Record<Hand, (radius: number, fill: string) => Art>> = {
  open: (radius, fill) => ellipse({ x: radius * 0.75, y: -radius * 0.2, rx: radius * 0.38, ry: radius * 0.6 }, fill, 4) + ellipse({ x: 0, y: radius * 0.25, rx: radius, ry: radius * 1.15 }, fill, 4.5),
  fist: (radius, fill) => ellipse({ x: 0, y: radius * 0.1, rx: radius * 1.02, ry: radius }, fill, 4.5),
  index: (radius, fill) => `<rect x="${-radius * 0.28}" y="0" width="${radius * 0.56}" height="${radius * 2.3}" rx="${radius * 0.28}" fill="${fill}" stroke="#4a2a1e" stroke-width="4"/>` + ellipse({ x: 0, y: 0, rx: radius, ry: radius }, fill, 4.5),
};

// The hand at the end of the forearm, with the paw's toe lines for a furry one.
function hand(arm: Arm, style: ArmStyle): Art {
  const radius = style.thickness * 0.62;
  const toes = style.paw && arm.hand !== 'index' ? line(`M${-radius * 0.35} ${radius * 0.75} l0 ${radius * 0.4} M${radius * 0.25} ${radius * 0.8} l0 ${radius * 0.4}`, 3) : '';
  return HANDS[arm.hand](radius, style.skin) + toes;
}

// The forearm (sleeved or bare, with the cuff of a long sleeve) turned at the elbow, the hand at its end.
function forearm({ arm, chain, style }: Drawn, side: -1 | 1): Art {
  const length = chain.fore - style.thickness * 0.5;
  const cuff = style.long && style.cuff ? group(`translate(0 ${length - style.thickness * 0.5})`, shape(`M${-style.thickness * 0.55} 0 h${style.thickness * 1.1} v${style.thickness * 0.45} h${-style.thickness * 1.1} Z`, style.cuff, 4)) : '';
  const hanging = style.tucked ? '' : group(`translate(0 ${chain.fore}) rotate(${-side * arm.wrist})`, hand(arm, style));
  return group(`translate(0 ${chain.upper * arm.foreshortening}) rotate(${-side * arm.elbow})`, limb(length, style.thickness * 0.92, style.long ? style.sleeve : style.skin) + cuff + hanging);
}

/**
 * One arm in a pose, in rig units: the upper arm turned at the shoulder (`rotate(-side · angle)`, as the Gizzy arms and
 * the arm chains turn), the forearm at the elbow, the hand at the palm; a short sleeve covers the top of the upper arm.
 */
export function kidArm(drawn: Drawn, side: -1 | 1): Art {
  const { arm, chain, style } = drawn;
  const upper = chain.upper * arm.foreshortening;
  const sleeve = style.long ? '' : limb(Math.min(upper, chain.upper * 0.55), style.thickness * 1.12, style.sleeve);
  const art = limb(upper, style.thickness, style.long ? style.sleeve : style.skin) + forearm(drawn, side) + sleeve;
  return group(`translate(${chain.shoulder.x} ${chain.shoulder.y}) rotate(${-side * arm.shoulder})`, art);
}
