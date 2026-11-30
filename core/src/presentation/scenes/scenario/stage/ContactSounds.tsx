import type { FC } from 'react';
import { Html5Audio, Sequence } from 'remotion';
import { effectVolume, soundFile } from '../../../../domain/video/SoundTrack.ts';
import { useMediaSource } from '../../../remotion/mediaSource.ts';

/** A pop at each run frame given (a high-five's hands meeting), from the render's public folder; none: nothing. */
export const ContactSounds: FC<Readonly<{ pops: readonly number[] }>> = ({ pops }) => {
  const source = useMediaSource();
  return (
    <>
      {pops.map((frame) => (
        <Sequence key={frame} from={frame} layout="none" name="pop">
          <Html5Audio src={source(soundFile('pop'))} volume={effectVolume('pop')} />
        </Sequence>
      ))}
    </>
  );
};
