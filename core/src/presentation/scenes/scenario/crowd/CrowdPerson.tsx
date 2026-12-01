import { memo, type FC } from 'react';
import type { CrowdPose } from '../../../../domain/crowd/CrowdCycle.ts';
import type { CrowdFigure } from '../../../../domain/crowd/CrowdLayout.ts';
import type { CrowdLook } from '../../../../domain/crowd/CrowdPresets.ts';
import { CHALK, ChalkLine } from '../../../drawing/ChalkLine.tsx';
import { CrowdHead } from './CrowdHead.tsx';
import { CROWD_BODY, crowdBodyOf, limbPath, type CrowdBodyShape, type Limb } from './crowdBody.ts';
import { CapeBehind, CapeShoulders, torsoOf } from './crowdDress.tsx';
import type { CrowdColors } from './crowdLook.ts';
import { crowdLookColors } from './crowdPeriodLook.ts';

const { hips } = CROWD_BODY;
const Chalk = memo(ChalkLine);
const SEAT = '#8a6a52';

// A limb in its colour over a chalk edge, ending in a hand (skin) or a shoe.
const Noodle: FC<Readonly<{ limb: Limb; colour: string; end: string; width: number }>> = ({ limb, colour, end, width }) => (
  <g>
    <path d={limbPath(limb)} fill="none" stroke={CHALK} strokeWidth={width + 4} strokeLinecap="round" opacity={0.85} />
    <path d={limbPath(limb)} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" />
    <circle cx={limb.to.x} cy={limb.to.y} r={width * 0.6} fill={end} />
  </g>
);

// A pointing hand gets a finger up at the sky.
const Finger: FC<Readonly<{ limb: Limb; look: CrowdColors }>> = ({ limb, look }) => (
  <path d={`M${limb.to.x} ${limb.to.y} l0 -11`} stroke={look.skin} strokeWidth={4} strokeLinecap="round" />
);

// The back of a seat: behind the body when we see the faces, in front of it when we see their backs (a class from the back).
const Seat: FC<Readonly<{ drop: number; front: boolean }>> = ({ drop, front }) => (
  <rect x={front ? -32 : -36} y={hips + drop - (front ? 30 : 52)} width={front ? 64 : 72} height={front ? 36 : 58} rx={10}
    fill={SEAT} stroke={CHALK} strokeWidth={2} strokeOpacity={0.6} />
);

/** `clothes`: the crowd's look (none: today's clothes). */
type PersonProps = Readonly<{ figure: CrowdFigure; pose: CrowdPose; seed: string; clothes?: CrowdLook }>;

type Shaped = Readonly<{ figure: CrowdFigure; shape: CrowdBodyShape; look: CrowdColors; seed: string }>;

// The legs and the torso, or a seat (behind the body when we see the faces; legs hidden on a seat).
const Legs: FC<Shaped> = ({ figure, shape, look }) =>
  (figure.seated ? null : <>{shape.legs.map((leg, index) => <Noodle key={index} limb={leg} colour={look.pants} end="#3b2f2a" width={12} />)}</>);

// A cape (period friars) behind the body, or its shoulder piece over the torso; nothing without one.
const Cape: FC<Shaped & Readonly<{ part: 'behind' | 'shoulders' }>> = ({ shape, look, seed, part }) => {
  const dress = look.dress;
  if (!dress?.cape) return null;
  if (part === 'shoulders') return <CapeShoulders dress={dress} seed={seed} />;
  return <g transform={`translate(0 ${shape.drop})`}><CapeBehind dress={dress} drop={shape.drop} seed={seed} /></g>;
};

// The shirt, or a period tunic down to its hem, dropped with a seated body.
const Torso: FC<Shaped> = (props) => {
  const { shape, look, seed } = props;
  const torso = torsoOf(look.dress, shape.drop);
  return (
    <g transform={`translate(0 ${shape.drop})`}>
      <path d={torso.path()} fill={look.shirt} />
      <Chalk outline={torso} seed={`${seed}/torso`} width={CROWD_BODY.chalk} color={CHALK} />
      <Cape {...props} part="shoulders" />
    </g>
  );
};

// Sitting on the grass, the legs lie over the shirt's hem (the lap shows); standing, they come out from under it.
const Lower: FC<Shaped> = (props) => {
  const { figure, shape } = props;
  const lap = shape.drop > CROWD_BODY.leg / 2;
  return (
    <>
      {figure.seated && !figure.back && <Seat drop={shape.drop} front={false} />}
      <Cape {...props} part="behind" />
      {!lap && <Legs {...props} />}
      <Torso {...props} />
      {lap && <Legs {...props} />}
    </>
  );
};

// The arms, a finger up when one points at the sky.
const Upper: FC<Shaped> = ({ shape, look }) => {
  const [left, right] = shape.arms;
  return (
    <>
      {shape.arms.map((arm, index) => <Noodle key={index} limb={arm} colour={look.sleeve ?? look.shirt} end={look.skin} width={11} />)}
      {shape.pointing !== 0 && <Finger limb={shape.pointing < 0 ? left : right} look={look} />}
    </>
  );
};

// The body back to front: a seat behind, the legs, the torso, the arms, the head, a seat in front (a class from the back).
const Body: FC<PersonProps & Readonly<{ look: CrowdColors }>> = ({ figure, pose, seed, look }) => {
  const shape = crowdBodyOf(pose, figure.side);
  return (
    <g>
      <Lower figure={figure} shape={shape} look={look} seed={seed} />
      <Upper figure={figure} shape={shape} look={look} seed={seed} />
      <g transform={`translate(${shape.head.x} ${shape.head.y})`}>
        <CrowdHead pose={pose} look={look} side={figure.side} back={figure.back} seed={seed} />
      </g>
      {figure.seated && figure.back && <Seat drop={shape.drop} front />}
    </g>
  );
};

/**
 * One background extra, much simpler than a cast member: a round head with dot eyes and a short mouth, five hair shapes,
 * a rounded torso and noodle arms, all with the house chalk line; in a period look, a tunic (a cape over a habit), a
 * hood, a veil or a tonsure. No visemes, no expressions, nothing held. The back
 * rows are a touch fainter, like the far scenery.
 */
export const CrowdPerson: FC<PersonProps> = ({ figure, pose, seed, clothes }) => {
  const look = crowdLookColors(clothes, figure.variant);
  const scale = figure.height / CROWD_BODY.height;
  const lift = pose.bodyY * CROWD_BODY.height;
  return (
    <g data-crowd-figure="" transform={`translate(${figure.x} ${figure.feet}) scale(${scale})`} opacity={Math.min(1, 0.86 + 0.07 * figure.row)}>
      <ellipse cx={0} cy={0} rx={30 - lift / 3} ry={4.5} fill="#000000" opacity={0.12} />
      <g transform={`translate(0 ${-lift})`}>
        <Body figure={figure} pose={pose} seed={seed} look={look} />
      </g>
    </g>
  );
};
