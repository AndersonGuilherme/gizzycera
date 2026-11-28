import type { FC } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { gaitStyleOf } from '../../../domain/character/gait/Gait.ts';
import { FEET, VIEW_BOX } from '../animals/animalLook.ts';
import type { RigProps } from '../RigModel.ts';
import { swimmerLookOf, type SwimmerLook } from './parameters.ts';
import { finInFront, swimmerPoseAt, type SwimmerPose } from './swimmerPoses.ts';
import { BackFins, Head, SideFin, Tail, Torso } from './SwimmerBody.tsx';

type BodyProps = Readonly<{ look: SwimmerLook; pose: SwimmerPose; state: CharacterState }>;

// Back to front: the back and belly fins, the tail, the body, the side fin, the head, and a side fin brought in front.
const Body: FC<BodyProps> = ({ look, pose, state }) => {
  const front = finInFront(pose.fin);
  const { center } = look.design.joints;
  return (
    <g transform={`rotate(${pose.tilt} ${center.x} ${center.y})`}>
      <BackFins look={look} />
      <Tail look={look} angle={pose.tail} />
      <Torso look={look} />
      {!front && <SideFin look={look} turn={pose.fin} />}
      <Head look={look} state={state} />
      {front && <SideFin look={look} turn={pose.fin} />}
    </g>
  );
};

/**
 * The swimmer rig: a swimmer design in the shared frame, side on with its face turned to the viewer. It has no ground:
 * it floats well above its ground point and casts no shadow, so it reads the same underwater, in a bowl or up in a
 * stylised sky. It always swims (standing idle it swims in place; the stage moving it carries it along), the tail
 * swaying and the body undulating on the video time, at its own phase and calmer in gentle motion. It plays the cast
 * poses with its side fin and talks with the shared viseme mouth.
 */
export const Swimmer: FC<RigProps> = ({ state, parameters, height, side, id, gentle = false }) => {
  const look = swimmerLookOf(parameters, id);
  const pose = swimmerPoseAt(state.pose(), { seconds: state.videoSeconds(), ...gaitStyleOf(look.id, gentle) });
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
