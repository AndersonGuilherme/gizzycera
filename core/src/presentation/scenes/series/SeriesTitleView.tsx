import type { FC } from 'react';
import { AbsoluteFill } from 'remotion';
import { Motion } from '../../../domain/lesson/Motion.ts';
import { DEFAULT_LOOK } from '../../../domain/series/Series.ts';
import { SeriesTitleLayout } from '../../../domain/series/SeriesTitleLayout.ts';
import type { SeriesTitleScene } from '../../../domain/series/SeriesTitleScene.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { FittedText } from '../lesson/FittedText.tsx';
import { useSceneClock } from '../lesson/sceneClock.ts';
import { placed } from '../lesson/theme.ts';
import type { SceneProps } from '../SceneRegistry.ts';
import { EmblemDrawing } from './EmblemShape.tsx';

const EMBLEM_FRAMES = 12;
const QUESTION_FRAMES = 10;
const QUESTION_SLIDE = 24;
const FIRST_SCALE = 0.6;

type CardProps = Readonly<{ scene: SeriesTitleScene; aspect: AspectRatio; frame: number }>;

/** The card at a frame: a flat fill, the emblem growing in and the question sliding up (scale and slide only: no fade, no flash). */
export const SeriesTitleCard: FC<CardProps> = ({ scene, aspect, frame }) => {
  const look = { ...DEFAULT_LOOK, ...scene.look };
  const drawing = SeriesTitleLayout.for(scene, aspect);
  const grown = Motion.easeInOutCubic(Motion.ramp(frame, [0, EMBLEM_FRAMES]));
  const slid = (1 - Motion.easeInOutCubic(Motion.ramp(frame, [0, QUESTION_FRAMES]))) * QUESTION_SLIDE;
  const centred = { textAlign: 'center', color: look.text } as const;
  return (
    <AbsoluteFill style={{ background: look.background, overflow: 'hidden' }}>
      <div style={placed(drawing.emblem)}>
        <EmblemDrawing emblem={look.emblem ?? 'star'} color={look.accent} size={drawing.emblem.width} scale={FIRST_SCALE + (1 - FIRST_SCALE) * grown} />
      </div>
      <FittedText block={drawing.name} weight={900} style={centred} />
      <FittedText block={drawing.question} weight={700} style={{ ...centred, transform: `translateY(${slid}px)` }} />
    </AbsoluteFill>
  );
};

/** The title of an episode: the series emblem, its name and the episode's question, in the series' look. */
export const SeriesTitleView: FC<SceneProps<SeriesTitleScene>> = ({ scene, aspect }) => {
  const { frame } = useSceneClock();
  return <SeriesTitleCard scene={scene} aspect={aspect} frame={frame} />;
};
