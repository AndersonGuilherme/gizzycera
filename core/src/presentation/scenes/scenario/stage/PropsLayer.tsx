import type { FC, ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { PropMotions } from '../../../../domain/stage/PropMotions.ts';
import type { PlacedProp, StageView } from '../../../../domain/stage/StageView.ts';
import type { PropLayer } from '../../../../domain/script/StageElements.ts';
import { propAsset } from '../../../props/propLibrary.ts';
import { PropView } from '../../../props/PropView.tsx';
import { glowingProps } from './glowPass.ts';
import { propMoment, type StageClock } from '../../../../domain/stage/propMoment.ts';
import { propPlacing } from './propPlacing.ts';
import { useCrayon } from '../../../drawing/crayon/DrawingStyle.tsx';
import { CrayonFigure } from '../../../drawing/crayon/CrayonFigure.tsx';
import type { BodyFollow, Holder } from './stageFigures.ts';

/** `figureHeight`: a character drawn alone (px), what unheld props take their chalk from; `holders`: who holds by id. */
export type PropsLayerProps = Readonly<{ view: StageView; layer: PropLayer; clock: StageClock; figureHeight: number; holders: ReadonlyMap<string, Holder> }>;

type Stage = Omit<PropsLayerProps, 'layer'>;

// A prop a character or an animal holds is drawn with it (`HeldProps`), so it is as near as its holder.
const withFigure = (prop: PlacedProp, stage: Stage): boolean => prop.heldBy !== undefined && stage.holders.has(prop.heldBy);

// Behind the characters: the props of the behind layer that nobody holds; in front: the rest (one held by a prop too).
const IN_LAYER: Readonly<Record<PropLayer, (prop: PlacedProp, stage: Stage) => boolean>> = {
  behind: (prop) => prop.layer === 'behind' && prop.heldBy === undefined,
  front: (prop, stage) => (prop.layer === 'front' || prop.heldBy !== undefined) && !withFigure(prop, stage),
};

const Held: FC<Readonly<{ follow?: BodyFollow; children: ReactNode }>> = ({ follow, children }) =>
  follow === undefined ? <>{children}</> : <AbsoluteFill style={follow}>{children}</AbsoluteFill>;

type CrayonedProps = Readonly<{ id: string; size: Readonly<{ width: number; height: number }>; off: boolean; children: ReactNode }>;

// In a crayon drawing, a prop in its own crayon filter (its glow halos stay soft light); in chalk, as it is.
const Crayoned: FC<CrayonedProps> = ({ id, size, off, children }) => {
  const crayon = useCrayon();
  if (off || !crayon) return <>{children}</>;
  return <CrayonFigure id={`prop-${id}`} name={`prop/${id}`} size={size}>{children}</CrayonFigure>;
};

// `halos`: only its soft halos (its light over the night).
const OnStage: FC<Readonly<{ prop: PlacedProp; props: Stage; halos?: boolean }>> = ({ prop, props, halos }) => {
  const asset = propAsset(prop.prop);
  if (asset === undefined) return null;
  const holder = prop.heldBy === undefined ? undefined : props.holders.get(prop.heldBy);
  const { corner, side, chalk } = propPlacing(prop, asset, { holder, figureHeight: props.figureHeight });
  const poses = PropMotions.posesOf(asset, prop.motion, propMoment(props.view, prop, props.clock));
  return (
    <Held follow={holder?.follow}>
      <div style={{ position: 'absolute', left: corner.x, top: corner.y }}>
        <Crayoned id={prop.id} size={{ width: (prop.height * asset.viewBox.width) / asset.viewBox.height, height: prop.height }} off={halos === true}>
          <PropView asset={asset} height={prop.height} seed={prop.id} chalk={chalk} colors={prop.colors} poses={poses} side={side} halos={halos} tilt={prop.tilt} label={prop.label} />
        </Crayoned>
      </div>
    </Held>
  );
};

/** The stage's props of one layer, in the order the stage lists them; an item the library does not know draws nothing. */
export const PropsLayer: FC<PropsLayerProps> = (props) => (
  <>{props.view.props.filter((prop) => IN_LAYER[props.layer](prop, props)).map((prop) => <OnStage key={prop.id} prop={prop} props={props} />)}</>
);

/**
 * What a character or an animal holds, drawn right over it (in its hand, and behind whoever stands in front of it);
 * `only`: just the props it keeps (by id).
 */
export const HeldProps: FC<Readonly<{ holder: string; stage: Stage; only?: (id: string) => boolean }>> = ({ holder, stage, only = () => true }) => (
  <>{stage.view.props.filter((prop) => prop.heldBy === holder && only(prop.id)).map((prop) => <OnStage key={prop.id} prop={prop} props={stage} />)}</>
);

/**
 * Over the stage lights: the soft halos of each lit lamp or screen again, as strong as it glows (`glowPass`). The lamp
 * and the screen themselves stay in their layer, behind whoever stands in front of them.
 */
export const GlowLayer: FC<Stage> = (stage) => (
  <>
    {glowingProps(stage.view).map(({ prop, strength }) => (
      <div key={prop.id} style={{ opacity: strength }}>
        <OnStage prop={prop} props={stage} halos />
      </div>
    ))}
  </>
);
