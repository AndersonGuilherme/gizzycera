import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { gaitStyleOf } from '../../../domain/character/gait/Gait.ts';
import type { QuadrupedPose } from '../../../domain/character/gait/QuadrupedGait.ts';
import type { RigProps } from '../RigModel.ts';
import { FEET, motionOf, VIEW_BOX } from '../animals/animalLook.ts';
import { quadrupedLookOf, type QuadrupedLook } from './parameters.ts';
import { Head, Legs, RaisedPaw, Tail, Torso } from './QuadrupedBody.tsx';
import { quadrupedPoseAt } from './quadrupedPoses.ts';

// The shadow shrinks as the body leaves the ground (a hop).
const SHADOW = { width: 92, height: 9, perUnit: 0.02 } as const;
// A front paw turned further forward than this is lifted: it comes out in front of the body and the head.
const RAISED = -30;

// Back to front: the far legs, the tail, the near legs, the body, the head and a lifted front paw over them.
const Body: FC<Readonly<{ look: QuadrupedLook; pose: QuadrupedPose; state: CharacterState }>> = ({ look, pose, state }) => {
  const raised = pose.legs[0] < RAISED;
  return (
    <g>
      <Legs look={look} pose={pose} far />
      <Tail look={look} angle={pose.tail} />
      <Legs look={look} pose={pose} far={false} front={!raised} />
      <Torso look={look} />
      <Head look={look} state={state} tilt={pose.headTilt} />
      {raised && <RaisedPaw look={look} angle={pose.legs[0]} />}
    </g>
  );
};

/**
 * The four-legged rig: an animal design in the shared frame, side on with its head turned to the viewer. It plays the
 * cast poses its own way, walks or hops while it travels (the gait on the video time, so a walk runs on across segments,
 * at its own phase, calmer in gentle motion)
 * and talks with the same viseme mouth as the people.
 */
export const Quadruped: FC<RigProps> = ({ state, parameters, height, side, id, gait, moving, gentle = false }) => {
  const look = quadrupedLookOf(parameters, id);
  const time = { seconds: state.videoSeconds(), ...gaitStyleOf(look.id, gentle) };
  const pose = quadrupedPoseAt(state.pose(), motionOf({ gait, moving }, look.design.travel), time);
  const { y, rotation, scale } = state.bodyOffset();
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const shadow = Math.max(0.5, 1 + SHADOW.perUnit * Math.min(0, pose.bodyY));
  const body = `translate(0 ${y + pose.bodyY}) translate(${FEET.x} ${FEET.y}) rotate(${rotation}) scale(${scale}) translate(${-FEET.x} ${-FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      <ellipse cx={FEET.x + 6} cy={FEET.y} rx={SHADOW.width * shadow} ry={SHADOW.height * shadow} fill="#000000" opacity={0.16} />
      <g transform={side < 0 ? `translate(${2 * FEET.x} 0) scale(-1 1)` : undefined}>
        <g transform={body}><Body look={look} pose={pose} state={state} /></g>
      </g>
    </svg>
  );
};
