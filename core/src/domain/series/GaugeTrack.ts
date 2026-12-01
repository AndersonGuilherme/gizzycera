import type { GaugeDefinition, SeriesLook } from './Series.ts';

/** What a line sets: the value of each gauge it names (`true` shows a tag, `null` hides the gauge). */
export type GaugeValues = Readonly<Record<string, number | true | null>>;
/** `look` is the series look the gauges are drawn in; frames are timeline frames. */
export type GaugeJson = Readonly<{
  definitions: readonly GaugeDefinition[];
  changes: readonly Readonly<{ frame: number; values: GaugeValues }>[];
  look?: SeriesLook;
}>;
/** A gauge on screen: its definition, its value (1 for a tag shown with `true`) and the frame its value was last set at. */
export type GaugeState = Readonly<{ definition: GaugeDefinition; value: number; changedAt: number }>;

type Snapshot = Readonly<{ frame: number; states: readonly GaugeState[] }>;
type Held = ReadonlyMap<string, Readonly<{ value: number | null; changedAt: number }>>;
const SHOWN_TAG = 1;

function applied(held: Held, frame: number, values: GaugeValues): Held {
  const next = new Map(held);
  Object.entries(values).forEach(([id, value]) => next.set(id, { value: value === true ? SHOWN_TAG : value, changedAt: frame }));
  return next;
}

function statesOf(definitions: readonly GaugeDefinition[], held: Held): GaugeState[] {
  return definitions.flatMap((definition) => {
    const each = held.get(definition.id);
    return each?.value == null ? [] : [{ definition, value: each.value, changedAt: each.changedAt }];
  });
}

function snapshotsOf({ definitions, changes }: GaugeJson): Snapshot[] {
  const folded = changes.reduce<Readonly<{ held: Held; list: readonly Snapshot[] }>>((sofar, { frame, values }) => {
    const held = applied(sofar.held, frame, values);
    return { held, list: [...sofar.list, { frame, states: statesOf(definitions, held) }] };
  }, { held: new Map(), list: [] });
  return [...folded.list];
}

// How many snapshots start at or before the frame: the search narrows [low, high) by halves.
function countAtOrBefore(snapshots: readonly Snapshot[], frame: number, [low, high]: readonly [number, number]): number {
  if (low >= high) return low;
  const middle = (low + high) >> 1;
  return snapshots[middle]!.frame <= frame ? countAtOrBefore(snapshots, frame, [middle + 1, high]) : countAtOrBefore(snapshots, frame, [low, middle]);
}

/** The gauges on screen at each frame: a gauge shows from the change that sets it until a `null` hides it. */
export class GaugeTrack {
  readonly #snapshots: readonly Snapshot[];

  private constructor(snapshots: readonly Snapshot[]) {
    this.#snapshots = snapshots;
  }

  static of(gauges: GaugeJson | undefined): GaugeTrack {
    return new GaugeTrack(gauges === undefined ? [] : snapshotsOf(gauges));
  }

  /** The gauges in force at a timeline frame, in the order of the series (a binary search over the changes). */
  at(timelineFrame: number): readonly GaugeState[] {
    const found = countAtOrBefore(this.#snapshots, timelineFrame, [0, this.#snapshots.length]);
    return found === 0 ? [] : this.#snapshots[found - 1]!.states;
  }
}
