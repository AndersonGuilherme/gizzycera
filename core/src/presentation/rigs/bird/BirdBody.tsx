import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { AnimalFace } from '../animals/AnimalFace.tsx';
import { Part, Shade } from '../animals/AnimalParts.tsx';
import { shade } from '../svg.ts';
import { Beak } from './Beak.tsx';
import { FAR_WING, type BirdLook } from './parameters.ts';

type LookProps = Readonly<{ look: BirdLook }>;

const INSIDE = '#4a1119';
const LEG = { width: 4.5, outline: 2.4 } as const;

const lineOf = (look: BirdLook) => shade(look.colors.coat, -0.62);

/** The accent patches of the design (in its resting place), each drawn only where it falls on the part that clips it. */
const Marks: FC<LookProps> = ({ look }) => <g fill={look.colors.accent}>{look.design.marks.map((path) => <path key={path} d={path} />)}</g>;

/**
 * One wing turned `turn` degrees around its shoulder, `scale` times its folded size (the far one behind the body, a shade
 * darker), pale feather tips on it.
 */
export const Wing: FC<LookProps & Readonly<{ turn: number; scale: number; far: boolean }>> = ({ look, turn, scale, far }) => {
  const { shoulder } = look.design.joints;
  const [x, y] = far ? [shoulder.x + FAR_WING.x, shoulder.y + FAR_WING.y] : [shoulder.x, shoulder.y];
  const fill = shade(look.colors.coat, far ? -0.32 : -0.16);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`}>
      <Part look={look} path={look.design.wing} part={far ? 'wing-far' : 'wing-near'} fill={fill}>
        <g fill={shade(fill, 0.42)}>{look.design.wingMarks.map((path) => <path key={path} d={path} />)}</g>
      </Part>
    </g>
  );
};

export const Tail: FC<LookProps & Readonly<{ angle: number }>> = ({ look, angle }) => {
  const { tail, joints } = look.design;
  return (
    <g transform={`rotate(${angle} ${joints.tailBase.x} ${joints.tailBase.y})`}>
      <Part look={look} path={tail} part="tail" fill={shade(look.colors.coat, -0.08)}><Marks look={look} /></Part>
    </g>
  );
};

/** The thin legs and toes, swung back by `tuck` degrees (tucked in flight), outlined so they read on any ground. */
export const Legs: FC<LookProps & Readonly<{ tuck: number }>> = ({ look, tuck }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {look.design.joints.hips.map(({ x, y }, index) => (
      <g key={index} transform={`translate(${x} ${y}) rotate(${tuck})`}>
        <path d={look.design.leg} stroke={lineOf(look)} strokeWidth={LEG.width + 2 * LEG.outline} />
        <path d={look.design.leg} stroke={shade(look.design.colors.legs, index === 0 ? -0.15 : 0)} strokeWidth={LEG.width} />
      </g>
    ))}
  </g>
);

export const Torso: FC<LookProps> = ({ look }) => (
  <Part look={look} path={look.design.body} part="body" fill={look.colors.coat}>
    <Shade path={look.design.body} coat={look.colors.coat} />
    <Marks look={look} />
  </Part>
);

/** The head, tilted around the neck: the crest behind it, the head, and the face with the beak. */
export const Head: FC<LookProps & Readonly<{ state: CharacterState; tilt: number }>> = ({ look, state, tilt }) => {
  const { design, colors } = look;
  const { neck } = design.joints;
  const line = lineOf(look);
  return (
    <g transform={`rotate(${tilt} ${neck.x} ${neck.y})`}>
      {design.crest.map((path, index) => (
        <Part key={path} look={look} path={path} part="crest" side={index === 0 ? -1 : 1} fill={colors.coat} />
      ))}
      <Part look={look} path={design.headPath} part="head" fill={colors.coat}>
        <Shade path={design.headPath} coat={colors.coat} />
      </Part>
      <AnimalFace state={state} spot={design.face} colors={{ eye: colors.eyeColor, line, inside: INSIDE, fur: colors.coat }}
        mouth={(parts) => <Beak parts={parts} spot={design.face} colors={{ beak: design.colors.beak, line, inside: INSIDE }} />} />
    </g>
  );
};
