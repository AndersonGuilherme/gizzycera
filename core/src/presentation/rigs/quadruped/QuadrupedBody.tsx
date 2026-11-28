import type { FC, ReactNode } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import type { QuadrupedPose } from '../../../domain/character/gait/QuadrupedGait.ts';
import { ChalkStroke } from '../../../domain/drawing/ChalkStroke.ts';
import { Silhouette, type Point } from '../../../domain/drawing/Silhouette.ts';
import { CHALK, ChalkLine } from '../../drawing/ChalkLine.tsx';
import { AnimalFace } from '../animals/AnimalFace.tsx';
import { shade, useSvgId } from '../svg.ts';
import { CHALK_WIDTH, type QuadrupedLook } from './parameters.ts';

type LookProps = Readonly<{ look: QuadrupedLook }>;
type PartProps = LookProps & Readonly<{ path: string; part: string; fill: string; side?: -1 | 1; children?: ReactNode }>;

const INSIDE = '#4a1119';
// Where the far legs stand, from the near ones: a little behind and higher, so they peek out behind the near legs.
const FAR = { x: -16, y: -4 } as const;
const OUTLINES = new Map<string, Silhouette>();
const outlineOf = (path: string): Silhouette => OUTLINES.get(path) ?? OUTLINES.set(path, Silhouette.parse(path)).get(path)!;

const lineOf = (look: QuadrupedLook) => shade(look.colors.coat, -0.62);

/** One part: flat fill, what goes on it (accent patches, clipped to it), then its chalk outline. */
const Part: FC<PartProps> = ({ look, path, part, fill, side, children }) => {
  const clip = useSvgId('part');
  return (
    <g>
      <clipPath id={clip}><path d={path} /></clipPath>
      <path d={path} fill={fill} />
      {children && <g clipPath={`url(#${clip})`}>{children}</g>}
      {look.chalk && <ChalkLine outline={outlineOf(path)} seed={ChalkStroke.seed(look.id, part, side)} width={CHALK_WIDTH} />}
    </g>
  );
};

/** The accent patches of the design (in its resting place), each drawn only where it falls on the part that clips it. */
const Marks: FC<LookProps> = ({ look }) => <g fill={look.colors.accent}>{look.design.marks.map((path) => <path key={path} d={path} />)}</g>;

// The side away from the light a little darker: a thick ring offset up and back, clipped to the part.
const Shade: FC<Readonly<{ path: string; coat: string }>> = ({ path, coat }) => {
  const points = outlineOf(path).points(12);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [width, height] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const center = { x: Math.min(...xs) + width * 0.4, y: Math.min(...ys) + height * 0.36 };
  return <ellipse cx={center.x} cy={center.y} rx={width * 0.68} ry={height * 0.74} fill="none" stroke={shade(coat, -0.14)} strokeWidth={Math.min(width, height) * 0.4} opacity={0.8} />;
};

type LegProps = LookProps & Readonly<{ path: string; joint: Point; angle: number; part: string; far: boolean }>;

const Leg: FC<LegProps> = ({ look, path, joint, angle, part, far }) => {
  const [x, y] = far ? [joint.x + FAR.x, joint.y + FAR.y] : [joint.x, joint.y];
  const fill = far ? shade(look.colors.coat, -0.22) : look.colors.coat;
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}><Part look={look} path={path} part={part} fill={fill} /></g>;
};

/** The legs on one side, under the body (the far pair a shade darker); `front: false` leaves out the front leg. */
export const Legs: FC<LookProps & Readonly<{ pose: QuadrupedPose; far: boolean; front?: boolean }>> = ({ look, pose, far, front = true }) => {
  const { legs, joints } = look.design;
  const [frontAngle, backAngle] = far ? [pose.legs[1], pose.legs[3]] : [pose.legs[0], pose.legs[2]];
  const name = far ? 'far' : 'near';
  return (
    <g>
      <Leg look={look} path={legs.back} joint={joints.hip} angle={backAngle} part={`back-${name}`} far={far} />
      {front && <Leg look={look} path={legs.front} joint={joints.shoulder} angle={frontAngle} part={`front-${name}`} far={far} />}
    </g>
  );
};

/** The near front paw lifted (waving, pointing, at its mouth): drawn over the body and the head. */
export const RaisedPaw: FC<LookProps & Readonly<{ angle: number }>> = ({ look, angle }) =>
  <Leg look={look} path={look.design.legs.front} joint={look.design.joints.shoulder} angle={angle} part="front-near" far={false} />;

export const Tail: FC<LookProps & Readonly<{ angle: number }>> = ({ look, angle }) => {
  const { tail, joints } = look.design;
  return (
    <g transform={`rotate(${angle} ${joints.tailBase.x} ${joints.tailBase.y})`}>
      <Part look={look} path={tail} part="tail" fill={look.colors.coat}><Marks look={look} /></Part>
    </g>
  );
};

export const Torso: FC<LookProps> = ({ look }) => (
  <Part look={look} path={look.design.body} part="body" fill={look.colors.coat}>
    <Shade path={look.design.body} coat={look.colors.coat} />
    <Marks look={look} />
  </Part>
);

// The inner ear when the design draws none: the ear's own outline, smaller, grown from the middle of its base.
function innerEar(path: string): string {
  const points = outlineOf(path).points(6);
  const base = { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: Math.max(...points.map(({ y }) => y)) };
  return `translate(${base.x} ${base.y}) scale(0.56) translate(${-base.x} ${-base.y})`;
}

const InnerEar: FC<Readonly<{ ear: string; inside: string | undefined; fill: string }>> = ({ ear, inside, fill }) =>
  (inside === undefined ? <path d={ear} transform={innerEar(ear)} fill={fill} /> : <path d={inside} fill={fill} />);

const Ears: FC<LookProps> = ({ look }) => {
  const { ears, innerEars, colors } = look.design;
  const fill = colors.ear ?? shade(colors.nose, 0.35);
  return (
    <g>
      {ears.map((path, index) => (
        <Part key={path} look={look} path={path} part="ear" side={index === 0 ? -1 : 1} fill={look.colors.coat}>
          <Marks look={look} />
          <InnerEar ear={path} inside={innerEars?.[index]} fill={fill} />
        </Part>
      ))}
    </g>
  );
};

// A small rounded nose, between the eyes and the mouth.
const NOSE = 'M-7,-4 C-3,-6 3,-6 7,-4 C6,0 2,4 0,5 C-2,4 -6,0 -7,-4 Z';

const Muzzle: FC<LookProps> = ({ look }) => {
  const { design, colors } = look;
  const { face } = design;
  const size = (face.scale / 0.6) * (design.noseSize ?? 1);
  return (
    <g>
      {design.muzzle && <path d={design.muzzle} fill={shade(colors.coat, 0.55)} />}
      <path d={NOSE} transform={`translate(${face.x} ${face.y + 36 * face.scale}) scale(${size})`} fill={design.colors.nose} stroke={lineOf(look)} strokeWidth={1.6 / size} />
      <g fill="none" stroke={look.chalk ? CHALK : lineOf(look)} strokeWidth={2.2} strokeLinecap="round" opacity={0.85}>
        {(design.whiskers ?? []).map((path) => <path key={path} d={path} />)}
      </g>
    </g>
  );
};

/** The head, tilted around the neck: ears behind it, the head with its patches, the muzzle and the face. */
export const Head: FC<LookProps & Readonly<{ state: CharacterState; tilt: number }>> = ({ look, state, tilt }) => {
  const { design, colors } = look;
  const neck = design.joints.neck;
  return (
    <g transform={`rotate(${tilt} ${neck.x} ${neck.y})`}>
      <Ears look={look} />
      <Part look={look} path={design.headPath} part="head" fill={colors.coat}>
        <Shade path={design.headPath} coat={colors.coat} />
        <Marks look={look} />
      </Part>
      <Muzzle look={look} />
      <AnimalFace state={state} spot={design.face} colors={{ eye: colors.eyeColor, line: lineOf(look), inside: INSIDE, fur: colors.coat }} />
    </g>
  );
};
