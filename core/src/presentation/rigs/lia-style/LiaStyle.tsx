import type { FC } from 'react';
import { overriddenLiaPose, type RigFrame } from '../../../domain/character/ArmOverride.ts';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { LiaStyleGeometry, type LiaPose } from '../../../domain/character/LiaStyleGeometry.ts';
import { drawsShadow, splitArm, type RigProps, type RigSplit } from '../RigModel.ts';
import { Arms } from './Arms.tsx';
import { LIA_ARMS } from './body.ts';
import { Head, HeadBehind } from './Head.tsx';
import { FEET, SHOULDERS, SOLES, VIEW_BOX } from './measures.ts';
import { PALETTE } from './palette.ts';
import { lookOf, type Look } from './parameters.ts';
import type { ArmSide } from '../../../domain/character/BodyAnchors.ts';
import { Outfit } from './Outfit.tsx';
import { useCrayon } from '../../drawing/crayon/DrawingStyle.tsx';

// Each shoulder's rest angle, which the pose's arm angles sit on top of.
const REST = { left: SHOULDERS.left.rest, right: SHOULDERS.right.rest } as const;

// The pose's arms with the stage's overrides (their targets are in screen px: `frame` is where the body draws), and the
// pose's head tilt with the stage's on top.
function drawnPose(state: CharacterState, frame: RigFrame): LiaPose {
  const pose = overriddenLiaPose(LiaStyleGeometry.pose(state.pose()), state.armOverrides(), { chains: LIA_ARMS, rest: REST, frame });
  return { ...pose, headTilt: pose.headTilt + state.headTiltOffset() };
}

const BOTH = ['left', 'right'] as const;

// One arm alone (a split's arm layer), on its own layer whichever side of the head it goes.
const ArmAlone: FC<Readonly<{ pose: LiaPose; look: Look; arm: ArmSide }>> = ({ pose, look, arm }) => (
  <>
    <Arms pose={pose} look={look} inFront={false} sides={[arm]} />
    <Arms pose={pose} look={look} inFront sides={[arm]} />
  </>
);

// The whole body (without a split's own arm, or its back hair): legs and hoodie, arms behind the head, head, arms in front.
const Whole: FC<Readonly<{ pose: LiaPose; look: Look; state: CharacterState; side: -1 | 1; split?: RigSplit }>> = ({ pose, look, state, side, split }) => {
  const sides = BOTH.filter((arm) => arm !== splitArm(split));
  return (
    <>
      <Outfit look={look} side={side} />
      <Arms pose={pose} look={look} inFront={false} sides={sides} />
      <Head state={state} look={look} tilt={pose.headTilt} back={split?.part !== 'ahead'} />
      <Arms pose={pose} look={look} inFront sides={sides} />
    </>
  );
};

// What a split draws: the arm alone, the hair behind the head alone, or the rest of the body (no split: the whole body).
const Part: FC<Readonly<{ pose: LiaPose; look: Look; state: CharacterState; side: -1 | 1; split?: RigSplit }>> = ({ pose, look, state, side, split }) => {
  if (split?.part === 'arm') return <ArmAlone pose={pose} look={look} arm={split.arm} />;
  if (split?.part === 'behind') return <HeadBehind look={look} tilt={pose.headTilt} />;
  return <Whole pose={pose} look={look} state={state} side={side} split={split} />;
};

// The shadow and the mirrored body, or (a split's arm layer) the arm alone.
const Drawn: FC<Readonly<{ pose: LiaPose; look: Look; state: CharacterState; side: -1 | 1; split?: RigSplit; body: string }>> = ({ pose, look, state, side, split, body }) => (
  <>
    {drawsShadow(split, useCrayon()) && <ellipse cx={FEET.x} cy={585} rx={108} ry={10} fill={PALETTE.shadow} opacity={0.12} />}
    <g transform={side < 0 ? 'translate(400 0) scale(-1 1)' : undefined}>
      <g transform={body}>
        <Part pose={pose} look={look} state={state} side={side} split={split} />
      </g>
    </g>
  </>
);

/**
 * The lia-style rig, ported from the old motor's Lia and Téo: a big round head with dark sparkling eyes, glasses,
 * gradient hair and a hoodie. Back to front: shadow, legs and hoodie, arms behind the head, head, arms in front.
 */
export const LiaStyle: FC<RigProps> = ({ state, parameters, height, side, split }) => {
  const look = lookOf(parameters);
  const { y, rotation, scale } = state.bodyOffset();
  const pose = drawnPose(state, { feet: SOLES, unit: height / VIEW_BOX.height, side });
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const body = `translate(0 ${y}) translate(${FEET.x} ${FEET.y}) rotate(${rotation + pose.lean}) scale(${scale}) translate(${-FEET.x} ${-FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      <Drawn pose={pose} look={look} state={state} side={side} split={split} body={body} />
    </svg>
  );
};
