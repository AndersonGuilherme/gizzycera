import type { FC } from 'react';
import { Motion } from '../../../domain/lesson/Motion.ts';
import type { Spot } from '../../../domain/scenario/Placement.ts';
import { Stance } from '../../../domain/scenario/Stance.ts';
import { Frame } from '../../../domain/values/Time.ts';
import { previewState } from '../../remotion/previewState.ts';
import { rigModels } from '../../rigs/rigModels.ts';
import type { CastMember } from '../SceneRegistry.ts';

const FIRST_SCALE = 0.6;
const POP_FRAMES = 10; // 0.33 s, inside the 0.4 s limit
const STAGGER_FRAMES = 4;

/** Each character grows from 0.6 to 1 around its feet, one after the other (scale only: no fade, no flash). */
export const popScale = (frame: number, index: number): number =>
  FIRST_SCALE + (1 - FIRST_SCALE) * Motion.easeInOutCubic(Motion.ramp(frame, [index * STAGGER_FRAMES, index * STAGGER_FRAMES + POP_FRAMES]));

type FigureProps = Readonly<{ spot: Spot; member: CastMember; frame: number; index: number }>;

const Figure: FC<FigureProps> = ({ spot, member, frame, index }) => {
  const model = rigModels.get(member.rig ?? '');
  const rectangle = Stance.of(model.stance).rectangleFor(spot);
  const state = previewState(member.id, { pose: 'wave', expression: 'happy', look: 'camera' }, Frame.of(frame));
  const origin = `${spot.x - rectangle.x}px ${spot.y - rectangle.y}px`;
  return (
    <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y, transform: `scale(${popScale(frame, index)})`, transformOrigin: origin }}>
      <model.Component state={state} parameters={member.parameters} height={spot.height} side={spot.side} id={member.id} />
    </div>
  );
};

type CastProps = Readonly<{ spots: readonly Spot[]; cast: readonly CastMember[]; frame: number }>;

/** The series cast waving and happy, in a row on the floor line (a character that is not in the video's cast is left out). */
export const TitleCast: FC<CastProps> = ({ spots, cast, frame }) => (
  <>
    {spots.map((spot, index) => {
      const member = cast.find(({ id }) => id === spot.character);
      return member?.rig ? <Figure key={spot.character} spot={spot} member={member} frame={frame} index={index} /> : null;
    })}
  </>
);
