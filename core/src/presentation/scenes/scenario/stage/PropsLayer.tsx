import type { FC, ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { PropFrame } from '../../../../domain/stage/PropFrame.ts';
import { PropMotions } from '../../../../domain/stage/PropMotions.ts';
import type { PlacedProp, StageView } from '../../../../domain/stage/StageView.ts';
import type { PropLayer } from '../../../../domain/script/StageElements.ts';
import { propAsset } from '../../../props/propLibrary.ts';
import { PropView } from '../../../props/PropView.tsx';
import { propMoment, type StageClock } from './propMoment.ts';
import type { BodyFollow } from './stageFigures.ts';

/** `chalk` is the chalk line width in px (the characters' own); `holders` move each held prop with its holder's body. */
export type PropsLayerProps = Readonly<{ view: StageView; layer: PropLayer; clock: StageClock; chalk: number; holders: ReadonlyMap<string, BodyFollow> }>;

type Stage = Omit<PropsLayerProps, 'layer'>;

// A prop a character or an animal holds is drawn with it (`HeldProps`), so it is as near as its holder.
const withFigure = (prop: PlacedProp, stage: Stage): boolean =>
  prop.heldBy !== undefined && (stage.holders.has(prop.heldBy) || stage.view.extras.some(({ id }) => id === prop.heldBy));

// Behind the characters: the props of the behind layer that nobody holds; in front: the rest (one held by a prop too).
const IN_LAYER: Readonly<Record<PropLayer, (prop: PlacedProp, stage: Stage) => boolean>> = {
  behind: (prop) => prop.layer === 'behind' && prop.heldBy === undefined,
  front: (prop, stage) => (prop.layer === 'front' || prop.heldBy !== undefined) && !withFigure(prop, stage),
};

const Held: FC<Readonly<{ follow?: BodyFollow; children: ReactNode }>> = ({ follow, children }) =>
  follow === undefined ? <>{children}</> : <AbsoluteFill style={follow}>{children}</AbsoluteFill>;

const OnStage: FC<Readonly<{ prop: PlacedProp; props: Stage }>> = ({ prop, props }) => {
  const asset = propAsset(prop.prop);
  if (asset === undefined) return null;
  const corner = PropFrame.of(asset).rectangleFor(prop.ground, prop.height);
  const poses = PropMotions.posesOf(asset, prop.motion, propMoment(props.view, prop, props.clock));
  return (
    <Held follow={prop.heldBy === undefined ? undefined : props.holders.get(prop.heldBy)}>
      <div style={{ position: 'absolute', left: corner.x, top: corner.y }}>
        <PropView asset={asset} height={prop.height} seed={prop.id} chalk={props.chalk} colors={prop.colors} poses={poses} />
      </div>
    </Held>
  );
};

/** The stage's props of one layer, in the order the stage lists them; an item the library does not know draws nothing. */
export const PropsLayer: FC<PropsLayerProps> = (props) => (
  <>{props.view.props.filter((prop) => IN_LAYER[props.layer](prop, props)).map((prop) => <OnStage key={prop.id} prop={prop} props={props} />)}</>
);

/** What a character or an animal holds, drawn right over it (in its hand, and behind whoever stands in front of it). */
export const HeldProps: FC<Readonly<{ holder: string; stage: Stage }>> = ({ holder, stage }) => (
  <>{stage.view.props.filter((prop) => prop.heldBy === holder).map((prop) => <OnStage key={prop.id} prop={prop} props={stage} />)}</>
);
