import type { FC } from 'react';
import { ArmGeometry, type ArmPose } from '../../../domain/character/ArmGeometry.ts';
import { overriddenArmPose, type RigFrame } from '../../../domain/character/ArmOverride.ts';
import type { ArmSide } from '../../../domain/character/BodyAnchors.ts';
import { useCrayon } from '../../drawing/crayon/DrawingStyle.tsx';
import { FEET, VIEW_BOX } from '../gizzy/measures.ts';
import { drawsShadow, splitArm, type RigProps, type RigSplit } from '../RigModel.ts';
import { kidArm } from './kidArms.ts';
import { kidChains } from './kidBody.ts';
import type { KidDesign, KidLook } from './KidDesign.ts';
import { artTransform, toRig } from './kidFrame.ts';
import { group, type Art } from './svgArt.ts';

const SIDES: Readonly<Record<ArmSide, -1 | 1>> = { left: -1, right: 1 };

// The pose's arms with the stage's overrides, and its head tilt with the stage's on top.
function drawnPose(design: KidDesign, props: RigProps): ArmPose {
  const frame: RigFrame = { feet: { x: 200, y: FEET.y }, unit: props.height / VIEW_BOX.height, side: props.side };
  const pose = overriddenArmPose(ArmGeometry.for(props.state.pose()), props.state.armOverrides(), { chains: kidChains(design.measures), frame });
  return { ...pose, headTilt: pose.headTilt + props.state.headTiltOffset() };
}

type Layers = Readonly<{ design: KidDesign; pose: ArmPose; look: KidLook }>;

// Hands in the pocket are hidden in it (unless the stage moved that arm).
const tucked = ({ look }: Layers, side: ArmSide): boolean =>
  look.state.pose() === 'hands-in-pocket' && !look.state.armOverrides().some((override) => override.arm === side);

const arm = (layers: Layers, side: ArmSide): Art => {
  const { design, pose } = layers;
  const style = { ...design.arms, thickness: design.arms.thickness * design.measures.height, tucked: tucked(layers, side) };
  return kidArm({ arm: pose[side], chain: kidChains(design.measures)[side], style }, SIDES[side]);
};

// What turns with the head at the neck (and sinks by the pose's dip).
function turnedHead({ design, pose }: Layers, art: Art): Art {
  const neck = toRig(design.measures.neck, design.measures.height);
  return group(`translate(0 ${pose.headDip ?? 0}) rotate(${pose.headTilt} ${neck.x} ${neck.y})`, group(artTransform(design.measures.height), art));
}

const behind = (layers: Layers): Art => turnedHead(layers, layers.design.behindHead(layers.look)) + group(artTransform(layers.design.measures.height), layers.design.behind(layers.look));

const armsOf = (layers: Layers, inFront: boolean, without?: ArmSide): Art =>
  (['right', 'left'] as const).filter((side) => layers.pose[side].inFront === inFront && side !== without).map((side) => arm(layers, side)).join('');

// Back to front: hair and tail behind, the far arm, the body, the near arm, the head, then the arms over the head.
// An arm drawn under the head (not in front of it, and not the one a split draws apart).
const under = (layers: Layers, side: ArmSide, without: ArmSide | undefined): Art =>
  (layers.pose[side].inFront || without === side ? '' : arm(layers, side));

function whole(layers: Layers, split: RigSplit | undefined): Art {
  const without = splitArm(split);
  const [far, near] = [under(layers, 'right', without), under(layers, 'left', without)];
  const back = split?.part === 'ahead' ? '' : behind(layers);
  return back + far + group(artTransform(layers.design.measures.height), layers.design.body(layers.look)) + near
    + turnedHead(layers, layers.design.head(layers.look)) + armsOf(layers, true, without);
}

function drawn(layers: Layers, split: RigSplit | undefined): Art {
  if (split?.part === 'arm') return arm(layers, split.arm);
  if (split?.part === 'behind') return behind(layers);
  return whole(layers, split);
}

const lively = (props: RigProps): number => (props.moving === true ? 1 : props.state.opening());

/** A kid of the Gizzycera series, drawn from the approved art on the Gizzy skeleton (poses, reach, mouths, blinks). */
export const KidRig: FC<RigProps & Readonly<{ design: KidDesign }>> = (props) => {
  const { design, state, height, side, split, id = 'kid' } = props;
  const crayon = useCrayon();
  const look: KidLook = { state, id, seconds: state.videoSeconds(), lively: lively(props) };
  const { y, rotation, scale } = state.bodyOffset();
  const body = `translate(0 ${y}) translate(200 ${FEET.y}) rotate(${rotation}) scale(${scale}) translate(-200 -${FEET.y})`;
  const art = drawn({ design, pose: drawnPose(design, props), look }, split);
  return (
    <svg viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} width={(height * VIEW_BOX.width) / VIEW_BOX.height} height={height} style={{ overflow: 'visible' }}>
      {drawsShadow(split, crayon) && <ellipse cx={200} cy={FEET.y} rx={100} ry={11} fill="#000000" opacity={0.16} />}
      <g transform={side < 0 ? 'translate(400 0) scale(-1 1)' : undefined}>
        <g transform={body} dangerouslySetInnerHTML={{ __html: art }} />
      </g>
    </svg>
  );
};
