import type { FC } from 'react';
import { overriddenLiaPose, type RigFrame } from '../../../domain/character/ArmOverride.ts';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { LiaStyleGeometry, type LiaPose } from '../../../domain/character/LiaStyleGeometry.ts';
import type { RigProps } from '../RigModel.ts';
import { Arms } from './Arms.tsx';
import { LIA_ARMS } from './body.ts';
import { Head } from './Head.tsx';
import { FEET, SHOULDERS, SOLES, VIEW_BOX } from './measures.ts';
import { PALETTE } from './palette.ts';
import { lookOf } from './parameters.ts';
import { Outfit } from './Outfit.tsx';

// Each shoulder's rest angle, which the pose's arm angles sit on top of.
const REST = { left: SHOULDERS.left.rest, right: SHOULDERS.right.rest } as const;

// The pose's arms with the stage's overrides (their targets are in screen px: `frame` is where the body draws), and the
// pose's head tilt with the stage's on top.
function drawnPose(state: CharacterState, frame: RigFrame): LiaPose {
  const pose = overriddenLiaPose(LiaStyleGeometry.pose(state.pose()), state.armOverrides(), { chains: LIA_ARMS, rest: REST, frame });
  return { ...pose, headTilt: pose.headTilt + state.headTiltOffset() };
}

/**
 * The lia-style rig, ported from the old motor's Lia and Téo: a big round head with dark sparkling eyes, glasses,
 * gradient hair and a hoodie. Back to front: shadow, legs and hoodie, arms behind the head, head, arms in front.
 */
export const LiaStyle: FC<RigProps> = ({ state, parameters, height, side }) => {
  const look = lookOf(parameters);
  const { y, rotation, scale } = state.bodyOffset();
  const pose = drawnPose(state, { feet: SOLES, unit: height / VIEW_BOX.height, side });
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const body = `translate(0 ${y}) translate(${FEET.x} ${FEET.y}) rotate(${rotation + pose.lean}) scale(${scale}) translate(${-FEET.x} ${-FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      <ellipse cx={FEET.x} cy={585} rx={108} ry={10} fill={PALETTE.shadow} opacity={0.12} />
      <g transform={side < 0 ? 'translate(400 0) scale(-1 1)' : undefined}>
        <g transform={body}>
          <Outfit look={look} side={side} />
          <Arms pose={pose} look={look} inFront={false} />
          <Head state={state} look={look} tilt={pose.headTilt} />
          <Arms pose={pose} look={look} inFront />
        </g>
      </g>
    </svg>
  );
};
