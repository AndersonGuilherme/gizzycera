import type { FC } from 'react';
import { Html5Audio, Sequence, useCurrentFrame } from 'remotion';
import type { MusicCue } from '../../domain/video/SoundTrack.ts';
import { useMediaSource } from './mediaSource.ts';
import { musicVolumeAt } from './musicVolume.ts';

/** Stretches of the video (frames, end excluded) where the bed keeps quiet: a series clip plays its own sound. */
type Quiet = readonly Readonly<{ from: number; to: number }>[];

const NO_QUIET: Quiet = [];

// Inside its Sequence the frame counts from the cue's start, as the keyframes do.
const MusicStretch: FC<Readonly<{ cue: MusicCue; quiet: Quiet }>> = ({ cue, quiet }) => {
  const source = useMediaSource();
  const frame = useCurrentFrame();
  const silenced = quiet.some(({ from, to }) => cue.from + frame >= from && cue.from + frame < to);
  return <Html5Audio src={source(cue.file)} loop volume={silenced ? 0 : musicVolumeAt(cue.keyframes, frame)} />;
};

/** The music bed under the voices: each stretch loops its track, with the fades and the dips under the speech, quiet under a clip. */
export const MusicBed: FC<Readonly<{ cues: readonly MusicCue[]; quiet?: Quiet }>> = ({ cues, quiet = NO_QUIET }) => (
  <>
    {cues.map((cue, index) => (
      <Sequence key={`${index}-${cue.file}`} from={cue.from} durationInFrames={cue.duration} layout="none" name={`música ${cue.file}`}>
        <MusicStretch cue={cue} quiet={quiet} />
      </Sequence>
    ))}
  </>
);
