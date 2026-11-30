import type { VideoProps } from '../timeline/VideoProps.ts';
import { Fps, Seconds } from '../values/Time.ts';

// The timeline starts on the first word and ends 0.35 s after the last one: without a margin the video opens mid-breath
// and cuts right after the last word. The motor had a 1.5 s silent opening and a 1 s tail; a short video keeps the hook
// close to the start, so only half a second goes before it.
const LEAD_IN_SECONDS = 0.5;
/** The still seconds after the last word (the last scene stays on screen for them too). */
export const TAIL_SECONDS = 1;

const toFrames = (seconds: number): number => Seconds.of(seconds).toFrames(Fps.DEFAULT).value();

/** Video frames versus timeline frames: the video is the timeline with a still lead-in before it and a tail after it. */
export class VideoClock {
  readonly #leadIn: number;
  readonly #timelineFrames: number;
  readonly #tail: number;

  private constructor(leadIn: number, timelineFrames: number, tail: number) {
    this.#leadIn = leadIn;
    this.#timelineFrames = timelineFrames;
    this.#tail = tail;
  }

  static of(timelineFrames: number): VideoClock {
    return new VideoClock(toFrames(LEAD_IN_SECONDS), timelineFrames, toFrames(TAIL_SECONDS));
  }

  /** The clock of a video: a part cut holds its intro card in the lead-in and its call card in the tail; any other is `of`. */
  static forProps(props: Pick<VideoProps, 'totalFrames' | 'cut'>): VideoClock {
    const { cut, totalFrames } = props;
    if (!cut) return VideoClock.of(totalFrames);
    return new VideoClock(toFrames(cut.intro.seconds), totalFrames, toFrames(cut.outro.seconds));
  }

  leadIn(): number {
    return this.#leadIn;
  }

  durationInFrames(): number {
    return this.#leadIn + this.#timelineFrames + this.#tail;
  }

  /** Where a timeline frame (a segment start, a sound) lands in the video. */
  toVideo(timelineFrame: number): number {
    return timelineFrame + this.#leadIn;
  }

  /** The timeline frame shown in a video frame: the first one during the lead-in; after the end, the timeline keeps going. */
  toTimeline(videoFrame: number): number {
    return Math.max(0, videoFrame - this.#leadIn);
  }
}
