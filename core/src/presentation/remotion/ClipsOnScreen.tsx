import type { FC } from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence } from 'remotion';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';
import { useMediaSource } from './mediaSource.ts';
import type { VideoPlan } from './videoPlan.ts';

/** A stretch of the video (frames, end excluded). */
export type Span = Readonly<{ from: number; to: number }>;

type Played = SegmentJson & Readonly<{ clip: NonNullable<SegmentJson['clip']> }>;

const playsClip = (segment: SegmentJson): segment is Played => segment.clip !== undefined;

/** Where the series clips play, in video frames: the music bed keeps quiet under them (a clip has its own sound). */
export const clipSpans = (plan: VideoPlan): Span[] =>
  plan.props.segments.filter(playsClip).map(({ start, lineDuration }) => ({ from: plan.clock.toVideo(start), to: plan.clock.toVideo(start) + lineDuration }));

const Clip: FC<Readonly<{ segment: Played; plan: VideoPlan }>> = ({ segment, plan }) => {
  const source = useMediaSource();
  return (
    <Sequence from={plan.clock.toVideo(segment.start)} durationInFrames={segment.lineDuration} name={`clipe ${segment.clip.file}`}>
      <AbsoluteFill style={{ background: '#000' }}>
        <OffthreadVideo src={source(segment.clip.file)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>
    </Sequence>
  );
};

/** The series clips (opening, title card, closing) full screen over everything, each for its line, with its own sound. */
export const ClipsOnScreen: FC<Readonly<{ plan: VideoPlan }>> = ({ plan }) => (
  <>{plan.props.segments.filter(playsClip).map((segment) => <Clip key={segment.lineId} segment={segment} plan={plan} />)}</>
);
