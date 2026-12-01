import type { FC, ReactNode } from 'react';
import { ArmGeometry, type ArmPose } from '../../../domain/character/ArmGeometry.ts';
import { overriddenArmPose, type RigFrame } from '../../../domain/character/ArmOverride.ts';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { Species } from '../../../domain/character/species/Species.ts';
import { drawsShadow, splitArm, type RigProps, type RigSplit } from '../RigModel.ts';
import type { ArmSide } from '../../../domain/character/BodyAnchors.ts';
import { Arm } from './Arms.tsx';
import { GIZZY_ARMS } from './body.ts';
import { Face } from './Face.tsx';
import { Head } from './Head.tsx';
import { FacialHair, Hair } from './Hair.tsx';
import { Headwear } from './headwear/Headwear.tsx';
import { leanOf } from './elder.ts';
import { FEET, NECK, VIEW_BOX } from './measures.ts';
import { lookOf, type Look } from './parameters.ts';
import { Outfit } from './Outfit.tsx';
import { SpeciesBehind, SpeciesBody, SpeciesHead } from './species/SpeciesParts.tsx';
import { useCrayon } from '../../drawing/crayon/DrawingStyle.tsx';

type BodyProps = Readonly<{ state: CharacterState; look: Look }>;

// The head turned at the neck, then sunk by its dip (a pose may lower it into the shoulders); without a dip the markup is as it was.
const headTransform = (tilt: number, dip: number): string => `${dip === 0 ? '' : `translate(0 ${dip}) `}rotate(${tilt} ${NECK.x} ${NECK.y})`;
const Tilted: FC<Readonly<{ tilt: number; dip?: number; children: ReactNode }>> = ({ tilt, dip = 0, children }) => (
  <g transform={headTransform(tilt, dip)}>{children}</g>
);

// The head with the species' features, its beard, hair and headwear, the face, then see-through headwear over the face.
const HeadAndFace: FC<BodyProps> = ({ state, look }) => (
  <g>
    <Head look={look} />
    <SpeciesHead look={look} layer="front" buried={ArmGeometry.for(state.pose()).buriesFace} />
    <FacialHair look={look} />
    <Hair look={look} layer="front" />
    <Headwear look={look} layer="front" />
    <Face state={state} look={look} />
    <Headwear look={look} layer="over" />
  </g>
);

// The pose's arms with the stage's overrides (their targets are in screen px: `frame` is where the body draws), and the
// pose's head tilt with the stage's on top.
function drawnPose(state: CharacterState, frame: RigFrame): ArmPose {
  const pose = overriddenArmPose(ArmGeometry.for(state.pose()), state.armOverrides(), { chains: GIZZY_ARMS, frame });
  return { ...pose, headTilt: pose.headTilt + state.headTiltOffset() };
}

type Split = Readonly<{ split?: RigSplit }>;
const SIDES: Readonly<Record<ArmSide, -1 | 1>> = { left: -1, right: 1 };

// One arm alone (a split's arm layer), as the whole figure would draw it.
const ArmAlone: FC<BodyProps & Readonly<{ frame: RigFrame; arm: ArmSide }>> = ({ state, look, frame, arm }) => (
  <Arm arm={drawnPose(state, frame)[arm]} side={SIDES[arm]} look={look} />
);

// The arms of one layer (behind or in front of the head), without a split's own arm.
const ArmsOf: FC<Readonly<{ pose: ArmPose; look: Look; inFront: boolean; without?: ArmSide }>> = ({ pose, look, inFront, without }) => (
  <>
    {(['left', 'right'] as const).filter((side) => pose[side].inFront === inFront && side !== without)
      .map((side) => <Arm key={side} arm={pose[side]} side={SIDES[side]} look={look} />)}
  </>
);

// What is drawn behind the head and the body: a cape, then hair, headwear and species features (long hair falls down the back).
const Behind: FC<Readonly<{ look: Look; tilt: number; dip?: number }>> = ({ look, tilt, dip }) => (
  <>
    <SpeciesBehind look={look} />
    <Tilted tilt={tilt} dip={dip}>
      <Hair look={look} layer="back" />
      <Headwear look={look} layer="back" />
      <SpeciesHead look={look} layer="back" />
    </Tilted>
  </>
);

// Back to front: what is behind the head and body (unless a split draws it apart), legs and torso with the species'
// body over them, arms behind the head, the head, arms in front of it (without a split's own arm).
const Whole: FC<BodyProps & Readonly<{ pose: ArmPose; split?: RigSplit }>> = ({ state, look, pose, split }) => (
  <g>
    {split?.part !== 'ahead' && <Behind look={look} tilt={pose.headTilt} dip={pose.headDip} />}
    <Outfit look={look} />
    <SpeciesBody look={look} />
    <ArmsOf pose={pose} look={look} inFront={false} without={splitArm(split)} />
    <Tilted tilt={pose.headTilt} dip={pose.headDip}><HeadAndFace state={state} look={look} /></Tilted>
    <ArmsOf pose={pose} look={look} inFront without={splitArm(split)} />
  </g>
);

// What a split draws: one arm alone, what is behind the head alone, or the rest (no split: the whole body).
const Body: FC<BodyProps & Readonly<{ frame: RigFrame }> & Split> = ({ state, look, frame, split }) => {
  if (split?.part === 'arm') return <ArmAlone state={state} look={look} frame={frame} arm={split.arm} />;
  const pose = drawnPose(state, frame);
  if (split?.part === 'behind') return <g><Behind look={look} tilt={pose.headTilt} dip={pose.headDip} /></g>;
  return <Whole state={state} look={look} pose={pose} split={split} />;
};

/**
 * The gizzy rig, the house style: colored head, chalk outline, big expressive eyes and a clothed body. The `species`
 * turns it into a creature on the same body; a floating one is lifted off the ground and its shadow shrinks, bobbing on
 * the video time (so the bob runs on across segments instead of restarting at each `Sequence`).
 */
export const Gizzy: FC<RigProps> = ({ state, parameters, height, side, id, split }) => {
  const look = lookOf(parameters, id);
  const crayon = useCrayon();
  const lift = Species.lift(look.species, state.videoSeconds());
  const { y, rotation, scale } = state.bodyOffset();
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const body = `translate(0 ${y + lift.y}) translate(200 ${FEET.y}) rotate(${rotation + leanOf(look)}) scale(${scale}) translate(-200 -${FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      {drawsShadow(split, crayon) && <ellipse cx={200} cy={FEET.y} rx={92 * lift.shadow} ry={10 * lift.shadow} fill="#000000" opacity={0.16} />}
      <g transform={side < 0 ? 'translate(400 0) scale(-1 1)' : undefined}>
        <g transform={body} opacity={Species.opacity(look.species)}>
          <Body state={state} look={look} frame={{ feet: { x: 200, y: FEET.y }, unit: height / VIEW_BOX.height, side }} split={split} />
        </g>
      </g>
    </svg>
  );
};
