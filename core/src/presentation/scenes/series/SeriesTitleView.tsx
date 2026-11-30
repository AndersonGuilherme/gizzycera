import type { FC } from 'react';
import { AbsoluteFill } from 'remotion';
import { Motion } from '../../../domain/lesson/Motion.ts';
import { DEFAULT_LOOK, type SeriesLook } from '../../../domain/series/Series.ts';
import { SeriesTitleLayout } from '../../../domain/series/SeriesTitleLayout.ts';
import type { SeriesTitleScene } from '../../../domain/series/SeriesTitleScene.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { HexColor } from '../../../domain/values/HexColor.ts';
import { FittedText } from '../lesson/FittedText.tsx';
import { useSceneClock } from '../lesson/sceneClock.ts';
import { placed } from '../lesson/theme.ts';
import type { CastMember, SceneProps } from '../SceneRegistry.ts';
import { EmblemDrawing } from './EmblemShape.tsx';
import { SeriesBackdrop } from './SeriesBackdrop.tsx';
import { TitleCast } from './TitleCast.tsx';

const EMBLEM_FRAMES = 12;
const QUESTION_FRAMES = 10;
const QUESTION_SLIDE = 24;
const FIRST_SCALE = 0.6;
const PANEL_OPACITY = '0.86';
const PANEL_RADIUS = 40;

type CardProps = Readonly<{ scene: SeriesTitleScene; aspect: AspectRatio; frame: number; cast?: readonly CastMember[] }>;

// A partly see-through panel in the look's colour: an rgba fill, never the `opacity` of the element, so the texts stay solid.
function panelFill(look: SeriesLook): string {
  const hex = HexColor.of(look.background).css();
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgba(${red}, ${green}, ${blue}, ${PANEL_OPACITY})`;
}

/** The card at a frame: the emblem growing in and the question sliding up (scale and slide only: no fade, no flash). */
export const SeriesTitleCard: FC<CardProps> = ({ scene, aspect, frame, cast = [] }) => {
  const look = { ...DEFAULT_LOOK, ...scene.look };
  const drawing = SeriesTitleLayout.for(scene, aspect);
  const grown = Motion.easeInOutCubic(Motion.ramp(frame, [0, EMBLEM_FRAMES]));
  const slid = (1 - Motion.easeInOutCubic(Motion.ramp(frame, [0, QUESTION_FRAMES]))) * QUESTION_SLIDE;
  const centred = { textAlign: 'center', color: look.text } as const;
  const { panel, spots } = drawing;
  return (
    <AbsoluteFill style={{ background: panel ? undefined : look.background, overflow: 'hidden' }}>
      {spots && <TitleCast spots={spots} cast={cast} frame={frame} />}
      {panel && <div style={{ ...placed(panel), background: panelFill(look), borderRadius: PANEL_RADIUS, boxShadow: '0 12px 40px rgba(0, 0, 0, 0.25)' }} />}
      <div style={placed(drawing.emblem)}>
        <EmblemDrawing emblem={look.emblem} color={look.accent} size={drawing.emblem.width} scale={FIRST_SCALE + (1 - FIRST_SCALE) * grown} />
      </div>
      <FittedText block={drawing.name} weight={900} style={centred} />
      <FittedText block={drawing.question} weight={700} style={{ ...centred, transform: `translateY(${slid}px)` }} />
    </AbsoluteFill>
  );
};

/** The title of an episode: the series emblem, its name and the episode's question, in the series' look (over a scenario with the cast, when it has a background). */
export const SeriesTitleView: FC<SceneProps<SeriesTitleScene>> = (props) => {
  const { scene, aspect, cast } = props;
  const { frame } = useSceneClock();
  return (
    <>
      {scene.background && <SeriesBackdrop props={props} background={scene.background} />}
      <SeriesTitleCard scene={scene} aspect={aspect} frame={frame} cast={cast} />
    </>
  );
};
