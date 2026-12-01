import type { Point } from '../../drawing/Silhouette.ts';
import { blob, part } from '../HeadPart.ts';
import type { HeadProfile } from '../HeadProfile.ts';
import type { HeadwearDesign } from './HeadwearDesign.ts';
import { otherSide } from './fit.ts';

// How far the veil stands off the head, and where its opening frames the face (fractions of the head's width and top).
const GROW = 16;
const OPENING = { side: 0.8, brow: 0.58 } as const;

const mirroredBack = (right: readonly Point[]): Point[] => otherSide(right).reverse();

// Over the head and down both sides to the jaw, open on the face: from the right side of the face up across the brow
// and down the left side.
function hood(profile: HeadProfile) {
  const [width, top, chin] = [profile.halfWidthAt(0), profile.top(), profile.chin()];
  const rightEdge = [{ x: width * OPENING.side, y: chin * 0.6 }, { x: width * OPENING.side, y: 0 }, { x: profile.halfWidthAt(top * 0.4) * 0.72, y: top * 0.42 }];
  const brow = { x: 0, y: top * OPENING.brow };
  return blob([...profile.arc(130, 410, GROW), ...rightEdge, brow, ...mirroredBack(rightEdge)]);
}

// Round the neck: a band from one jaw to the other just under the chin, down onto the chest.
function wimple(profile: HeadProfile) {
  const [width, chin] = [profile.halfWidthAt(0), profile.chin()];
  const lower = [{ x: width * 0.98, y: chin * 0.72 }, { x: width * 0.62, y: chin + 22 }, { x: 0, y: chin + 27 }];
  return blob([...profile.arc(36, 144, 2), ...otherSide(lower), ...lower.slice(0, 2).reverse()]);
}

// The cloth behind the head, wider than it, falling behind the shoulders; it rises over the hair bound up at the back of
// the head (a bun stays under it).
function drape(profile: HeadProfile) {
  const [width, top] = [profile.halfWidthAt(0), profile.top()];
  const right = [{ x: width + 24, y: 70 }, { x: width + 36, y: 196 }, { x: width + 4, y: 212 }];
  // A low, wide dome over the back of the head (the upper half of a flat ellipse): round, never pointed.
  const crown = [200, 220, 240, 260, 280, 300, 320, 340].map((angle) => ({ x: 76 * Math.cos((angle * Math.PI) / 180), y: top + 2 + 50 * Math.sin((angle * Math.PI) / 180) }));
  return blob([...profile.arc(160, 196, GROW + 2), ...crown, ...profile.arc(344, 380, GROW + 2), ...right, ...mirroredBack(right)]);
}

/** A married woman's linen veil (Bologna, 1250): over the hair, framing the face, round the neck and down the back. */
export const VEILS = {
  veil: {
    palette: { main: '#f3eee2', accent: '#d9d0bd' },
    parts: (profile: HeadProfile) => [part('band', drape(profile), 'back'), part('accent', wimple(profile)), part('main', hood(profile))],
  },
} as const satisfies Readonly<Record<string, HeadwearDesign>>;
