import type { Audience } from '../project/Audience.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import type { Pacing } from '../shot/Pacing.ts';
import type { ClipName, SeriesClip, SeriesClips } from './SeriesClips.ts';

export const EMBLEMS = ['star', 'kite', 'cloud', 'leaf', 'bolt', 'heart', 'moon', 'wave'] as const;
export type Emblem = (typeof EMBLEMS)[number];

export const DRAWINGS = ['chalk', 'crayon'] as const;
/** How the whole video is drawn: the house chalk on a dark board, or wax crayon on cream paper (opt-in, per series). */
export type Drawing = (typeof DRAWINGS)[number];

/**
 * Hex colours and a simple emblem shape: the look of the series' title card, screens and gauges; `drawing` (absent:
 * chalk) is how every scene of its episodes is drawn.
 */
export type SeriesLook = Readonly<{ background: string; accent: string; text: string; emblem?: Emblem; drawing?: Drawing }>;
export const DEFAULT_LOOK: Required<Omit<SeriesLook, 'drawing'>> = { background: '#1d3557', accent: '#ffb703', text: '#ffffff', emblem: 'star' };

export const GAUGE_KINDS = ['counter', 'meter', 'day', 'tag'] as const;
export type GaugeKind = (typeof GAUGE_KINDS)[number];

/** A number the story keeps on screen, or a `tag` (a fixed label, no value); `max` is for a `meter` only (100 when absent). */
export type GaugeDefinition = Readonly<{ id: string; kind: GaugeKind; label: string; max?: number; emblem?: Emblem }>;

export type SeriesJson = Readonly<{
  version: 1;
  name: string;
  look?: SeriesLook;
  audience?: Audience;
  pacing?: Pacing;
  music?: MusicChoice;
  cast?: readonly string[];
  gauges?: readonly GaugeDefinition[];
  /** The pre-rendered clips a line can play (`performedBy.clip`); absent: none. */
  clips?: SeriesClips;
}>;

const DEFAULT_METER_MAX = 100;
const withMax = (gauge: GaugeDefinition): GaugeDefinition =>
  gauge.kind === 'meter' ? { ...gauge, max: gauge.max ?? DEFAULT_METER_MAX } : gauge;

/** What the episodes of a series share: the name, the look, the gauges, the default cast and the audience, pacing and music they start from. */
export class Series {
  readonly #json: SeriesJson;

  private constructor(json: SeriesJson) {
    this.#json = json;
  }

  static of(json: SeriesJson): Series {
    return new Series(json);
  }

  name(): string {
    return this.#json.name;
  }

  look(): SeriesLook {
    return { ...DEFAULT_LOOK, ...this.#json.look };
  }

  /** Chalk unless the look asks for crayon. */
  drawing(): Drawing {
    return this.#json.look?.drawing ?? 'chalk';
  }

  /** The clip of that name, when the series has one. */
  clip(name: ClipName): SeriesClip | undefined {
    return this.#json.clips?.[name];
  }

  gauges(): readonly GaugeDefinition[] {
    return (this.#json.gauges ?? []).map(withMax);
  }

  gauge(id: string): GaugeDefinition | undefined {
    return this.gauges().find((gauge) => gauge.id === id);
  }

  defaultCast(): readonly string[] {
    return this.#json.cast ?? [];
  }

  toJson(): SeriesJson {
    return this.#json;
  }
}
