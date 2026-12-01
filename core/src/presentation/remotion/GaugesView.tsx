import type { CSSProperties, FC } from 'react';
import { useCurrentFrame } from 'remotion';
import type { Rectangle } from '../../domain/layout/Box.ts';
import { Motion } from '../../domain/lesson/Motion.ts';
import { GaugeLayout, type DayCard, type GaugeTag } from '../../domain/series/GaugeLayout.ts';
import { surroundingsOf } from '../../domain/series/gaugeSurroundings.ts';
import { DEFAULT_LOOK, type SeriesLook } from '../../domain/series/Series.ts';
import { EmblemDrawing } from '../scenes/series/EmblemShape.tsx';
import { TEXT_FONT } from '../scenes/fonts.ts';
import type { Scene } from '../../domain/script/Scene.ts';
import type { VideoPlan } from './videoPlan.ts';

const CARD_FRAMES = 8;
const CARD_FIRST_SCALE = 0.8;
const TAG_RADIUS = 18;
const CARD_RADIUS = 36;

const at = (rectangle: Rectangle): CSSProperties =>
  ({ position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height, boxSizing: 'border-box' });

type Typed = Readonly<{ block: Pick<GaugeTag, 'text' | 'textArea' | 'fit' | 'font'>; look: SeriesLook; centred?: boolean }>;

// The text sits in its area on one line, at the size `TextFit` chose (the same one the check measured).
const Words: FC<Typed> = ({ block, look, centred }) => (
  <div style={{ ...at(block.textArea), fontFamily: TEXT_FONT, fontWeight: 900, fontSize: block.fit.size, lineHeight: block.font.lineHeight(), color: look.text, whiteSpace: 'nowrap', textAlign: centred ? 'center' : 'left' }}>
    {block.fit.lines.join(' ')}
  </div>
);

const Tag: FC<Readonly<{ tag: GaugeTag; look: SeriesLook }>> = ({ tag, look }) => (
  <>
    <div style={{ ...at(tag.rectangle), background: look.background, border: `3px solid ${look.accent}`, borderRadius: TAG_RADIUS }} />
    {tag.emblem && tag.state.definition.emblem && (
      <div style={at(tag.emblem)}><EmblemDrawing emblem={tag.state.definition.emblem} color={look.accent} size={tag.emblem.width} /></div>
    )}
    <Words block={tag} look={look} centred={tag.centred} />
    {tag.bar && <div style={{ ...at(tag.bar.track), background: 'rgba(255, 255, 255, 0.25)', borderRadius: tag.bar.track.height }} />}
    {tag.bar && <div style={{ ...at(tag.bar.fill), background: look.accent, borderRadius: tag.bar.track.height }} />}
  </>
);

// The card grows from 80% to its size over 8 frames: scale only, no fade, no flash.
const Card: FC<Readonly<{ card: DayCard; look: SeriesLook }>> = ({ card, look }) => {
  const grown = Motion.easeInOutCubic(Motion.ramp(card.sinceChange, [0, CARD_FRAMES]));
  const scale = CARD_FIRST_SCALE + (1 - CARD_FIRST_SCALE) * grown;
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${scale})`, transformOrigin: `${card.rectangle.x + card.rectangle.width / 2}px ${card.rectangle.y + card.rectangle.height / 2}px` }}>
      <div style={{ ...at(card.rectangle), background: look.background, border: `6px solid ${look.accent}`, borderRadius: CARD_RADIUS }} />
      <Words block={card} look={look} centred />
    </div>
  );
};

// The scene on screen at a timeline frame: that of the last segment that has started.
const sceneAt = (plan: VideoPlan, frame: number): Scene | undefined =>
  plan.props.segments.filter((segment) => segment.start <= frame).at(-1)?.scene;

/** The series gauges, on the glass above the scenes (no camera plane moves them): the tags (a `tag` gauge is its label, static), or the day card for 2 s after a day change. */
export const GaugesView: FC<Readonly<{ plan: VideoPlan }>> = ({ plan }) => {
  const frame = plan.clock.toTimeline(useCurrentFrame());
  const states = plan.gauges.at(frame);
  if (states.length === 0) return null;
  const look = { ...DEFAULT_LOOK, ...plan.props.gauges?.look };
  const scene = sceneAt(plan, frame);
  const drawing = GaugeLayout.for(states, plan.aspect, { language: plan.language, frame, ...surroundingsOf(scene, plan.aspect) });
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {!drawing.card && drawing.tags.map((tag) => <Tag key={tag.state.definition.id} tag={tag} look={look} />)}
      {drawing.card && <Card card={drawing.card} look={look} />}
    </div>
  );
};
