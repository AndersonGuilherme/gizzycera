import type { FC } from 'react';
import { Html5Audio, Sequence, useCurrentFrame } from 'remotion';
import type { MusicCue } from '../../domain/video/SoundTrack.ts';
import { useMediaSource } from './mediaSource.ts';
import { musicVolumeAt } from './musicVolume.ts';

// Inside its Sequence the frame counts from the cue's start, as the keyframes do.
const MusicStretch: FC<Readonly<{ cue: MusicCue }>> = ({ cue }) => {
  const source = useMediaSource();
  const frame = useCurrentFrame();
  return <Html5Audio src={source(cue.file)} loop volume={musicVolumeAt(cue.keyframes, frame)} />;
};

/** The music bed under the voices: each stretch loops its track, with the fades and the dips under the speech. */
export const MusicBed: FC<Readonly<{ cues: readonly MusicCue[] }>> = ({ cues }) => (
  <>
    {cues.map((cue, index) => (
      <Sequence key={`${index}-${cue.file}`} from={cue.from} durationInFrames={cue.duration} layout="none" name={`música ${cue.file}`}>
        <MusicStretch cue={cue} />
      </Sequence>
    ))}
  </>
);
