import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { gaitStyleOf } from '../../../domain/character/gait/Gait.ts';
import { FEET, motionOf, VIEW_BOX } from '../animals/animalLook.ts';
import type { RigProps } from '../RigModel.ts';
import { Antennae, Head, Torso, Wings } from './InsectBody.tsx';
import { insectPoseAt, type InsectPose } from './insectPoses.ts';
import { insectLookOf, type InsectLook } from './parameters.ts';

// How a flying insect travels: it flutters along a path and while it stays up in the sky.
const TRAVEL = 'flutter';

type BodyProps = Readonly<{ look: InsectLook; pose: InsectPose; state: CharacterState }>;

// Back to front: the wings, the antennae, the body and the head, all tilted around the body's centre.
const Body: FC<BodyProps> = ({ look, pose, state }) => {
  const { center } = look.design.joints;
  return (
    <g transform={`rotate(${pose.tilt} ${center.x} ${center.y})`}>
      <Wings look={look} pose={pose} />
      <Antennae look={look} turn={pose.antennae} />
      <Torso look={look} />
      <Head look={look} state={state} />
    </g>
  );
};

/**
 * The flying-insect rig: an insect design in the shared frame, seen from the front. It has no ground: it hovers well
 * above its ground point and casts no shadow, so it reads the same over a floor spot, on a flower or up in the sky. At
 * rest its wings slowly open and close; travelling or up in the sky it flutters (at most 2 Hz, the wings never
 * closing edge-on), at its own phase and calmer in gentle motion. It plays the cast poses with its wings, its antennae
 * and a lean, and talks with the shared viseme mouth on its small face.
 */
export const Insect: FC<RigProps> = ({ state, parameters, height, side, id, gait, moving, aloft, gentle = false }) => {
  const look = insectLookOf(parameters, id);
  const motion = motionOf({ gait, moving, aloft }, TRAVEL);
  const pose = insectPoseAt(state.pose(), motion, { seconds: state.videoSeconds(), ...gaitStyleOf(look.id, gentle) });
  const { y, rotation, scale } = state.bodyOffset();
  const width = (height * VIEW_BOX.width) / VIEW_BOX.height;
  const body = `translate(0 ${y + pose.bodyY}) translate(${FEET.x} ${FEET.y}) rotate(${rotation}) scale(${scale}) translate(${-FEET.x} ${-FEET.y})`;
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={width} height={height} style={{ overflow: 'visible' }}>
      <g transform={side < 0 ? `translate(${2 * FEET.x} 0) scale(-1 1)` : undefined}>
        <g transform={body}><Body look={look} pose={pose} state={state} /></g>
      </g>
    </svg>
  );
};
