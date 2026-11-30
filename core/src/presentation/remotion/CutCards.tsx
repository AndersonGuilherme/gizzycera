import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CutCardLayout } from '../../domain/episode/CutCardLayout.ts';
import type { CardJson } from '../../domain/episode/cutCards.ts';
import { Motion } from '../../domain/lesson/Motion.ts';
import { DEFAULT_LOOK } from '../../domain/series/Series.ts';
import { FittedText } from '../scenes/lesson/FittedText.tsx';
import { placed } from '../scenes/lesson/theme.ts';
import { EmblemDrawing } from '../scenes/series/EmblemShape.tsx';
import type { VideoPlan } from './videoPlan.ts';

const TEXT_FRAMES = 6;
const TEXT_FIRST_SCALE = 0.7;

type Shown = Readonly<{ card: CardJson; since: number }>;

// The intro card over the lead-in, the call card over the tail, nothing over the part itself (nor in a video that is not a cut).
function shownAt(plan: VideoPlan, frame: number): Shown | undefined {
  const { cut, totalFrames } = plan.props;
  if (!cut) return undefined;
  if (frame < plan.clock.leadIn()) return { card: cut.intro, since: frame };
  const tail = plan.clock.toVideo(totalFrames);
  return frame >= tail ? { card: cut.outro, since: frame - tail } : undefined;
}

/** A card at a video frame: a static panel in the series look with its emblem; only the text scales in, over 6 frames (no fade). */
export const CutCardAt: FC<Readonly<{ plan: VideoPlan; frame: number }>> = ({ plan, frame }) => {
  const shown = shownAt(plan, frame);
  if (!shown) return null;
  const look = { ...DEFAULT_LOOK, ...plan.props.cut?.look };
  const drawing = CutCardLayout.for(shown.card, plan.aspect);
  const scale = TEXT_FIRST_SCALE + (1 - TEXT_FIRST_SCALE) * Motion.easeInOutCubic(Motion.ramp(shown.since, [0, TEXT_FRAMES]));
  const { rectangle } = drawing.text;
  const origin = `${rectangle.width / 2}px ${rectangle.height / 2}px`;
  return (
    <AbsoluteFill style={{ background: look.background }}>
      <div style={placed(drawing.emblem)}>
        <EmblemDrawing emblem={look.emblem} color={look.accent} size={drawing.emblem.width} />
      </div>
      <FittedText block={drawing.text} weight={900} style={{ textAlign: 'center', color: look.text, transform: `scale(${scale})`, transformOrigin: origin }} />
    </AbsoluteFill>
  );
};

/** The cards of a part cut, above everything else: `Parte N` in the lead-in, the call for comments in the tail. */
export const CutCards: FC<Readonly<{ plan: VideoPlan }>> = ({ plan }) => <CutCardAt plan={plan} frame={useCurrentFrame()} />;
