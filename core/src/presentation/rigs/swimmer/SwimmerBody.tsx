import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { AnimalFace } from '../animals/AnimalFace.tsx';
import { Part, Shade } from '../animals/AnimalParts.tsx';
import { shade } from '../svg.ts';
import type { SwimmerLook } from './parameters.ts';

type LookProps = Readonly<{ look: SwimmerLook }>;

const INSIDE = '#4a1119';

const finColorOf = (look: SwimmerLook) => shade(look.colors.coat, -0.16);

/** The accent patches of the design, each drawn only where it falls on the part that clips it. */
const Marks: FC<LookProps> = ({ look }) => <g fill={look.colors.accent}>{look.design.marks.map((path) => <path key={path} d={path} />)}</g>;

/** The fins fixed to the body (on the back and the belly), behind it, a shade darker. */
export const BackFins: FC<LookProps> = ({ look }) => (
  <g>
    {look.design.fins.map((path, index) => (
      <Part key={path} look={look} path={path} part="fin-back" side={index === 0 ? -1 : 1} fill={finColorOf(look)} />
    ))}
  </g>
);

/** The side fin turned `turn` degrees around its root, pale tips on it. */
export const SideFin: FC<LookProps & Readonly<{ turn: number }>> = ({ look, turn }) => {
  const { shoulder } = look.design.joints;
  const fill = shade(look.colors.coat, -0.3);
  return (
    <g transform={`translate(${shoulder.x} ${shoulder.y}) rotate(${turn})`}>
      <Part look={look} path={look.design.fin} part="fin-side" fill={fill}>
        <g fill={look.colors.accent}>{look.design.finMarks.map((path) => <path key={path} d={path} />)}</g>
      </Part>
    </g>
  );
};

export const Tail: FC<LookProps & Readonly<{ angle: number }>> = ({ look, angle }) => {
  const { tail, joints } = look.design;
  return (
    <g transform={`rotate(${angle} ${joints.tailBase.x} ${joints.tailBase.y})`}>
      <Part look={look} path={tail} part="tail" fill={finColorOf(look)}><Marks look={look} /></Part>
    </g>
  );
};

export const Torso: FC<LookProps> = ({ look }) => (
  <Part look={look} path={look.design.body} part="body" fill={look.colors.coat}>
    <Shade path={look.design.body} coat={look.colors.coat} />
    <Marks look={look} />
  </Part>
);

/** The round head with its pale chin, and the face: the shared animal eyes and viseme mouth. */
export const Head: FC<LookProps & Readonly<{ state: CharacterState }>> = ({ look, state }) => {
  const { design, colors } = look;
  return (
    <g>
      <Part look={look} path={design.headPath} part="head" fill={colors.coat}>
        <Shade path={design.headPath} coat={colors.coat} />
        <Marks look={look} />
      </Part>
      <AnimalFace state={state} spot={design.face} colors={{ eye: colors.eyeColor, line: shade(colors.coat, -0.62), inside: INSIDE, fur: colors.coat }} />
    </g>
  );
};
