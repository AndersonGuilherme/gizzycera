import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import type { BirdPose } from '../../../domain/character/gait/BirdGait.ts';
import { gaitStyleOf } from '../../../domain/character/gait/Gait.ts';
import { FEET, motionOf, VIEW_BOX } from '../animals/animalLook.ts';
import type { RigProps } from '../RigModel.ts';
import { birdPoseAt, isFlying, wingsOf } from './birdPoses.ts';
import { Head, Legs, Tail, Torso, Wing } from './BirdBody.tsx';
import { birdLookOf, type BirdLook } from './parameters.ts';

// The shadow shrinks as the body leaves the ground (a hop); a flying bird casts none.
const SHADOW = { width: 58, height: 7, perUnit: 0.025 } as const;
// A near wing turned further forward than this comes out in front of the head (pointing, covering the beak).
const FORWARD = -60;
// How far the legs swing back, tucked, in flight.
const TUCK = 60;

type BodyProps = Readonly<{ look: BirdLook; pose: BirdPose; state: CharacterState; flying: boolean }>;

// Back to front: the far wing, the tail, the legs, the body, the near wing, the head, and a near wing brought forward.
const Body: FC<BodyProps> = ({ look, pose, state, flying }) => {
  const forward = pose.wing < FORWARD;
  const { near, far, scale } = wingsOf(pose.wing, flying);
  return (
    <g>
      <Wing look={look} turn={far} scale={scale} far />
      <Tail look={look} angle={pose.tail} />
      <Legs look={look} tuck={flying ? TUCK : 0} />
      <Torso look={look} />
      {!forward && <Wing look={look} turn={near} scale={scale} far={false} />}
      <Head look={look} state={state} tilt={pose.headTilt} />
      {forward && <Wing look={look} turn={near} scale={scale} far={false} />}
    </g>
  );
};

const Shadow: FC<Readonly<{ bodyY: number }>> = ({ bodyY }) => {
  const size = Math.max(0.5, 1 + SHADOW.perUnit * Math.min(0, bodyY));
  return <ellipse cx={FEET.x} cy={FEET.y} rx={SHADOW.width * size} ry={SHADOW.height * size} fill="#000000" opacity={0.16} />;
};

/**
 * The bird rig: a bird design in the shared frame, side on with its head turned to the viewer. It plays the cast poses
 * with a wing, pecks while perched, hops or flies while it travels or stays up in the sky (the gait on the video time, at
 * its own phase, calmer in gentle motion) and talks with the shared
 * viseme mouth on its beak. Flying, it casts no shadow and lifts nothing: a flying extra is placed in the sky by its position.
 */
export const Bird: FC<RigProps> = ({ state, parameters, height, side, id, gait, moving, aloft, gentle = false }) => {
  const look = birdLookOf(parameters, id);
  const motion = motionOf({ gait, moving, aloft }, look.design.travel);
  const time = { seconds: state.videoSeconds(), ...gaitStyleOf(look.id, gentle) };
  const [pose, flying] = [birdPoseAt(state.pose(), motion, time), isFlying(motion)];
  const { y, rotation, scale } = state.bodyOffset();
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const body = `translate(0 ${y + pose.bodyY}) translate(${FEET.x} ${FEET.y}) rotate(${rotation}) scale(${scale}) translate(${-FEET.x} ${-FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      {!flying && <Shadow bodyY={pose.bodyY} />}
      <g transform={side < 0 ? `translate(${2 * FEET.x} 0) scale(-1 1)` : undefined}>
        <g transform={body}><Body look={look} pose={pose} state={state} flying={flying} /></g>
      </g>
    </svg>
  );
};
