import { useMemo, type FC } from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import type { VideoProps } from '../../domain/timeline/VideoProps.ts';
import { CharacterId } from '../../domain/values/CharacterId.ts';
import { Frame } from '../../domain/values/Time.ts';
import { OverlayLayout } from '../../domain/video/OverlayLayout.ts';
import type { SceneRun } from '../../domain/video/SceneRuns.ts';
import { VideoClock } from '../../domain/video/VideoClock.ts';
import { sceneRegistry } from '../scenes/scenes.ts';
import { ClipsOnScreen, clipSpans } from './ClipsOnScreen.tsx';
import { CutCards } from './CutCards.tsx';
import { GaugesView } from './GaugesView.tsx';
import { InsertOnScreen } from './InsertOnScreen.tsx';
import { MusicBed } from './MusicBed.tsx';
import { Overlay } from './Overlay.tsx';
import { Segment } from './Segment.tsx';
import { Sounds } from './Sounds.tsx';
import { useBundledFonts } from './bundledFonts.ts';
import { videoPlan, type VideoPlan } from './videoPlan.ts';
import { DrawingStyle } from '../drawing/crayon/DrawingStyle.tsx';

/** Size, fps and length come from the props: the timeline plus the lead-in and the tail of `VideoClock`. */
export const videoMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => {
  const clock = VideoClock.forProps(props);
  return { width: props.width, height: props.height, fps: props.fps, durationInFrames: clock.durationInFrames() };
};

// One scene for as long as it stays on screen: the frame counts from its start, the beats change it at their frames. A
// full-frame insert covers the stage (it keeps running under it), under the lesson frame, the gauges and the caption.
const SceneOnScreenView: FC<Readonly<{ run: SceneRun; plan: VideoPlan }>> = ({ run, plan }) => {
  const onScreen = plan.runs.sceneAt(run, useCurrentFrame());
  const { Component } = sceneRegistry.get(onScreen.scene.type);
  const stateOf = (characterId: string) => plan.timeline.stateOf(CharacterId.of(characterId), Frame.of(onScreen.timelineFrame));
  const { scene, progress, changedAt, camera, stage, crowdShift, crowdClear } = onScreen;
  const shot = plan.shots.at(run.key, onScreen.timelineFrame);
  return (
    <>
      <Component scene={scene} aspect={plan.aspect} language={plan.language} progress={progress} changedAt={changedAt} camera={camera} motion={plan.props.motion} cast={plan.props.cast} stateOf={stateOf} stage={stage} shot={shot} crowdShift={crowdShift} crowdClear={crowdClear} />
      <InsertOnScreen plan={plan} frame={onScreen.timelineFrame} />
      <Overlay drawing={OverlayLayout.forVideo(plan.props, onScreen)} />
    </>
  );
};

// The scenes one after the other, each for as long as it stays on screen.
const Scenes: FC<Readonly<{ plan: VideoPlan }>> = ({ plan }) => (
  <>
    {plan.runs.each().map((run) => (
      <Sequence key={run.key} from={run.from} durationInFrames={run.duration} name={`cena ${run.key}`}>
        <SceneOnScreenView run={run} plan={plan} />
      </Sequence>
    ))}
  </>
);

/**
 * The whole video: the scenes, the frame, each line caption, the voices, the sound effects, the series clips and the
 * music bed under them.
 */
export const Video: FC<VideoProps> = (props) => {
  useBundledFonts();
  const plan = useMemo(() => videoPlan(props), [props]);
  return (
    <DrawingStyle.Provider value={props.drawing ?? 'chalk'}>
      <AbsoluteFill style={{ background: '#000' }}>
        <Scenes plan={plan} />
        <GaugesView plan={plan} />
        {props.segments.map((segment) => <Segment key={segment.lineId} segment={segment} plan={plan} />)}
        <CutCards plan={plan} />
        <Sounds cues={[...plan.sounds.voices(), ...plan.sounds.effects()]} />
        <ClipsOnScreen plan={plan} />
        <MusicBed cues={plan.sounds.music()} quiet={clipSpans(plan)} />
      </AbsoluteFill>
    </DrawingStyle.Provider>
  );
};
