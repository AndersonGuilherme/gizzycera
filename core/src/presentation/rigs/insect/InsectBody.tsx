import type { FC, ReactNode } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { CHALK } from '../../drawing/ChalkLine.tsx';
import { AnimalFace } from '../animals/AnimalFace.tsx';
import { CHALK_WIDTH } from '../animals/animalLook.ts';
import { Part, Shade } from '../animals/AnimalParts.tsx';
import { shade } from '../svg.ts';
import type { WingMarks } from './designs/InsectDesign.ts';
import { wingTransform } from './insectReach.ts';
import type { InsectPose } from './insectPoses.ts';
import type { InsectLook } from './parameters.ts';

type LookProps = Readonly<{ look: InsectLook }>;

const INSIDE = '#4a1119';
const ANTENNA = { width: 2.6, tip: 0.5 } as const;

const lineOf = (look: InsectLook) => shade(look.design.colors.body, -0.62);

/** The left-hand copy of what is drawn for the right: mirrored around the body's middle. */
const Mirrored: FC<LookProps & Readonly<{ children: ReactNode }>> = ({ look, children }) => (
  <g transform={`translate(${2 * look.design.joints.center.x} 0) scale(-1 1)`}>{children}</g>
);

type WingProps = LookProps & Readonly<{ path: string; marks: WingMarks; root: Point; pose: InsectPose; part: string; side: -1 | 1 }>;

// One right-hand wing, lifted and opened at its root: the coat, darker toward the body, a darker edge and the spots.
const Wing: FC<WingProps> = ({ look, path, marks, root, pose, part, side }) => (
  <g transform={wingTransform(root, pose.wingLift, pose.wingOpen)}>
    <Part look={look} path={path} part={part} side={side} fill={look.colors.coat}>
      <Shade path={path} coat={look.colors.coat} />
      <g fill={shade(look.colors.coat, -0.22)}>{marks.tips.map((mark) => <path key={mark} d={mark} />)}</g>
      <g fill={look.colors.accent}>{marks.spots.map((mark) => <path key={mark} d={mark} />)}</g>
    </Part>
  </g>
);

const WingPair: FC<LookProps & Readonly<{ pose: InsectPose; side: -1 | 1 }>> = ({ look, pose, side }) => {
  const { design } = look;
  return (
    <g>
      <Wing look={look} path={design.hindWing} marks={design.hindMarks} root={design.joints.hindRoot} pose={pose} part="wing-hind" side={side} />
      <Wing look={look} path={design.foreWing} marks={design.foreMarks} root={design.joints.foreRoot} pose={pose} part="wing-fore" side={side} />
    </g>
  );
};

/** Both pairs of wings, behind the body: the right-hand pair and its mirror. */
export const Wings: FC<LookProps & Readonly<{ pose: InsectPose }>> = ({ look, pose }) => (
  <g>
    <Mirrored look={look}><WingPair look={look} pose={pose} side={-1} /></Mirrored>
    <WingPair look={look} pose={pose} side={1} />
  </g>
);

// The right antenna turned at its base (positive perks it up), a thin line with a round tip, chalk-outlined.
const Antenna: FC<LookProps & Readonly<{ turn: number }>> = ({ look, turn }) => {
  const { antenna, joints, colors } = look.design;
  const outline = look.chalk ? CHALK_WIDTH * ANTENNA.tip : 0;
  return (
    <g transform={`translate(${joints.antennaBase.x} ${joints.antennaBase.y}) rotate(${-turn})`} strokeLinecap="round">
      {look.chalk && <path d={antenna.path} fill="none" stroke={CHALK} strokeWidth={ANTENNA.width + 2 * outline} />}
      <path d={antenna.path} fill="none" stroke={lineOf(look)} strokeWidth={ANTENNA.width} />
      <circle cx={antenna.tip.x} cy={antenna.tip.y} r={antenna.size / 2} fill={colors.body} stroke={look.chalk ? CHALK : lineOf(look)} strokeWidth={look.chalk ? outline : 1.2} />
    </g>
  );
};

export const Antennae: FC<LookProps & Readonly<{ turn: number }>> = ({ look, turn }) => (
  <g>
    <Mirrored look={look}><Antenna look={look} turn={turn} /></Mirrored>
    <Antenna look={look} turn={turn} />
  </g>
);

/** The soft body with its paler bands. */
export const Torso: FC<LookProps> = ({ look }) => {
  const { body, stripes, colors } = look.design;
  return (
    <Part look={look} path={body} part="body" fill={colors.body}>
      <g fill={shade(colors.body, 0.28)}>{stripes.map((path) => <path key={path} d={path} />)}</g>
    </Part>
  );
};

/** The big round head and the face: the shared animal eyes and viseme mouth, small. */
export const Head: FC<LookProps & Readonly<{ state: CharacterState }>> = ({ look, state }) => {
  const { design } = look;
  const fur = design.colors.body;
  return (
    <g>
      <Part look={look} path={design.headPath} part="head" fill={fur}><Shade path={design.headPath} coat={fur} /></Part>
      <AnimalFace state={state} spot={design.face} colors={{ eye: look.colors.eyeColor, line: lineOf(look), inside: INSIDE, fur }} />
    </g>
  );
};
