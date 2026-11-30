import type { FramingData } from '../camera/Framing.ts';
import type { ShotJson } from '../shot/ShotType.ts';
import type { VideoProps } from '../timeline/VideoProps.ts';

type Cut = Readonly<{ from: number; framing: FramingData }>;

// The index of the last cut with `from ≤ frame` (−1 when the frame is before them all): a binary search.
function lastCutUntil(cuts: readonly Cut[], frame: number): number {
  let [low, high] = [0, cuts.length - 1];
  while (low <= high) {
    const middle = (low + high) >> 1;
    [low, high] = cuts[middle]!.from <= frame ? [middle + 1, high] : [low, middle - 1];
  }
  return high;
}

function byRun(shots: readonly ShotJson[]): Map<number, Cut[]> {
  const runs = new Map<number, Cut[]>();
  for (const { sceneKey } of shots) runs.set(sceneKey, []);
  for (const { sceneKey, from, framing } of shots) runs.get(sceneKey)!.push({ from, framing: { ...framing, rotation: 0 } });
  for (const cuts of runs.values()) cuts.sort((one, other) => one.from - other.from);
  return runs;
}

/** The video's planned shots by scene run, looked up per frame: each run only sees its own shots. */
export class ShotTrack {
  readonly #runs: ReadonlyMap<number, readonly Cut[]>;

  private constructor(runs: ReadonlyMap<number, readonly Cut[]>) {
    this.#runs = runs;
  }

  static of(props: VideoProps): ShotTrack {
    return new ShotTrack(byRun(props.shots ?? []));
  }

  /** The framing of the run's shot on screen in `timelineFrame`: its last shot from that frame or before (none before its first). */
  at(sceneKey: number, timelineFrame: number): FramingData | undefined {
    const cuts = this.#runs.get(sceneKey) ?? [];
    return cuts[lastCutUntil(cuts, timelineFrame)]?.framing;
  }
}
