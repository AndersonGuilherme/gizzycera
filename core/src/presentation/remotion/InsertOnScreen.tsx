import type { FC } from 'react';
import { insertAt } from '../../domain/insert/insertTrack.ts';
import type { Rectangle } from '../../domain/layout/Box.ts';
import { surroundingsOf } from '../../domain/series/gaugeSurroundings.ts';
import { GaugeLayout } from '../../domain/series/GaugeLayout.ts';
import { InsertView } from '../scenes/insert/InsertView.tsx';
import type { VideoPlan } from './videoPlan.ts';

// The gauge tags on screen at the frame (as `GaugesView` places them): the insert's label and drawings keep clear of them.
function gaugeTagsAt(plan: VideoPlan, frame: number): Rectangle[] {
  const states = plan.gauges.at(frame);
  if (states.length === 0) return [];
  const scene = plan.props.segments.filter((segment) => segment.start <= frame).at(-1)?.scene;
  const drawing = GaugeLayout.for(states, plan.aspect, { language: plan.language, frame, ...surroundingsOf(scene, plan.aspect) });
  return drawing.tags.map(({ rectangle }) => rectangle);
}

/** The full-frame insert in force at a timeline frame, if any: over the stage, under the frame, the gauges and the caption. */
export const InsertOnScreen: FC<Readonly<{ plan: VideoPlan; frame: number }>> = ({ plan, frame }) => {
  const onScreen = insertAt(plan.props.segments, frame);
  if (onScreen === undefined) return null;
  const { aspect, props } = plan;
  return <InsertView onScreen={onScreen} aspect={aspect} frame={frame} keepOut={gaugeTagsAt(plan, frame)} look={props.gauges?.look} mode={props.motion} />;
};
