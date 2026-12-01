import { memo, type FC } from 'react';
import type { CrowdPose } from '../../../../domain/crowd/CrowdCycle.ts';
import { Silhouette } from '../../../../domain/drawing/Silhouette.ts';
import { CHALK, ChalkLine } from '../../../drawing/ChalkLine.tsx';
import { CROWD_BODY } from './crowdBody.ts';
import type { CrowdColors } from './crowdLook.ts';
import { PERIOD_BEHIND, PERIOD_OVER } from './crowdPeriodHair.tsx';

const RADIUS = CROWD_BODY.head.radius;
const OUTLINE = Silhouette.ellipse({ x: 0, y: 0 }, RADIUS, RADIUS * 0.97);
const Chalk = memo(ChalkLine);
const EYE = '#2a1a14';

/** `back`: we see the back of the head (a class from the back). */
type Hair = Readonly<{ look: CrowdColors; side: -1 | 1; back?: boolean }>;

// The fringe over the top of the head, the same for every shape but the curls.
const Cap: FC<Hair> = ({ look }) => (
  <path d="M-37 -1 C-39 -30 -20 -41 0 -41 C20 -41 39 -30 37 -1 C30 -12 16 -19 0 -19 C-14 -19 -27 -13 -37 -1 Z" fill={look.hair} />
);
const Curls: FC<Hair> = ({ look }) => (
  <g fill={look.hair}>
    {[[-28, -16, 11], [-22, -30, 12], [-6, -38, 13], [10, -37, 13], [25, -28, 12], [30, -14, 10]].map(([x, y, radius]) => <circle key={`${x}`} cx={x} cy={y} r={radius} />)}
  </g>
);

// Behind the head, by shape: nothing (short), a bob, two puffs, a ponytail to the figure's side, nothing (curls), then
// the period shapes (a hood, a veil, a tonsure).
const BEHIND: readonly FC<Hair>[] = [
  () => null,
  ({ look }) => <path d="M-40 -14 C-46 12 -42 30 -30 34 L30 34 C42 30 46 12 40 -14 Z" fill={look.hair} />,
  ({ look }) => <g fill={look.hair}><circle cx={-31} cy={-30} r={14} /><circle cx={31} cy={-30} r={14} /></g>,
  ({ look, side }) => <ellipse cx={side * 40} cy={-8} rx={11} ry={20} fill={look.hair} transform={`rotate(${side * -18} ${side * 40} -8)`} />,
  () => null,
  ...PERIOD_BEHIND,
];
const OVER: readonly FC<Hair>[] = [Cap, Cap, Cap, Cap, Curls, ...PERIOD_OVER];

// Dot eyes that look down when the head hangs and up at the sky in a cheer, sad brows, and a mouth from a frown to an
// open laugh.
const Face: FC<Readonly<{ pose: CrowdPose; look: CrowdColors }>> = ({ pose, look }) => {
  const [eyes, mouth] = [2 + 5 * pose.headDown, 16 + 3 * pose.headDown];
  return (
    <g>
      <ellipse cx={-20} cy={12} rx={6} ry={3.5} fill="#f2a08f" opacity={0.35} />
      <ellipse cx={20} cy={12} rx={6} ry={3.5} fill="#f2a08f" opacity={0.35} />
      <circle cx={-12} cy={eyes} r={3.6} fill={EYE} />
      <circle cx={12} cy={eyes} r={3.6} fill={EYE} />
      <path d={`M-17 ${eyes - 8} L-7 ${eyes - 12} M17 ${eyes - 8} L7 ${eyes - 12}`} stroke={EYE} strokeWidth={2.2} strokeLinecap="round" opacity={Math.max(0, -pose.smile)} />
      <path d={`M-8 ${mouth} Q0 ${mouth + 16} 8 ${mouth} Z`} fill="#7a2b2b" opacity={Math.max(0, (pose.smile - 0.6) / 0.4)} />
      <path d={`M-8 ${mouth} Q0 ${mouth + pose.smile * 8} 8 ${mouth}`} fill="none" stroke={look.line} strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
};

// The head's fill: the skin, or from behind the hair (or the hood or veil over it).
const headFill = (look: CrowdColors, back: boolean): string => (back ? (look.crown ?? look.hair) : look.skin);

type HeadProps = Readonly<{ pose: CrowdPose; look: CrowdColors; side: -1 | 1; back: boolean; seed: string }>;

/** The extra's head around (0, 0): hair behind, the skin with its shade, then the face (or the back of the hair) and the chalk line. */
export const CrowdHead: FC<HeadProps> = ({ pose, look, side, back, seed }) => {
  const [Behind, Over] = [BEHIND[look.hairShape] ?? BEHIND[0]!, OVER[look.hairShape] ?? Cap];
  return (
    <g transform={`rotate(${pose.headTilt * side} 0 ${RADIUS})`}>
      <Behind look={look} side={side} back={back} />
      <ellipse cx={0} cy={0} rx={RADIUS} ry={RADIUS * 0.97} fill={headFill(look, back)} />
      {!back && <path d="M-30 18 C-20 34 10 38 26 24 C10 32 -14 30 -30 18 Z" fill={look.skinShade} opacity={0.7} />}
      {!back && <Face pose={pose} look={look} />}
      <Over look={look} side={side} back={back} />
      <Chalk outline={OUTLINE} seed={`${seed}/head`} width={CROWD_BODY.chalk} color={CHALK} />
    </g>
  );
};
