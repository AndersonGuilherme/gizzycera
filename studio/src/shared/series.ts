// The series a project belongs to (core's series.json): what its episodes share. The Studio keeps them in the projects
// folder, `series/<id>.json`, and a project names its series as `../series/<id>.json`. Plain types and constants
// mirrored from core (the window cannot import core).
import type { MusicChoice } from './music.ts';
import type { Audience } from './projects.ts';

/** Core's EMBLEMS: the simple shapes of a series' title card, screens and gauges. */
export const EMBLEMS = ['star', 'kite', 'cloud', 'leaf', 'bolt', 'heart', 'moon', 'wave'] as const;
export type Emblem = (typeof EMBLEMS)[number];
/** Core's GAUGE_KINDS: a count, a meter (up to its `max`), the day of the story or a tag (a fixed label, no value). */
export const GAUGE_KINDS = ['counter', 'meter', 'day', 'tag'] as const;
export type GaugeKind = (typeof GAUGE_KINDS)[number];
/** Core's EPISODE_MODES: the whole script first, or part by part following the audience. */
export const EPISODE_MODES = ['whole', 'following'] as const;
export type EpisodeMode = (typeof EPISODE_MODES)[number];

export type SeriesLook = Readonly<{ background: string; accent: string; text: string; emblem?: Emblem }>;
/** Core's DEFAULT_LOOK: what a series without its own look shows. */
export const DEFAULT_LOOK: Required<SeriesLook> = { background: '#1d3557', accent: '#ffb703', text: '#ffffff', emblem: 'star' };
export type GaugeDefinition = Readonly<{ id: string; kind: GaugeKind; label: string; max?: number; emblem?: Emblem }>;

/** Core's SeriesJson (its schema checks it again in the main process). */
export type SeriesJson = Readonly<{
  version: 1;
  name: string;
  look?: SeriesLook;
  audience?: Audience;
  pacing?: string;
  music?: MusicChoice;
  cast?: readonly string[];
  gauges?: readonly GaugeDefinition[];
}>;

/** A series of the projects folder: its id (the file name, without `.json`) and its content. */
export type SeriesEntry = Readonly<{ id: string; series: SeriesJson }>;

/** Core's limits: the name and a gauge's label, and at most three gauges. */
export const SERIES_LIMITS = { name: 60, label: 24, gauges: 3 } as const;
/** A series id: a plain name (lower case, digits and "-"), never a path. */
export const SERIES_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** The folder of the projects folder the series are kept in. */
export const SERIES_FOLDER = 'series';

/** What a project's project.json names: the series file, one folder up from the project. */
export const seriesPathOf = (id: string): string => `../${SERIES_FOLDER}/${id}.json`;

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;

export type SeriesChannels = Readonly<{
  /** The series of the projects folder, by name. */
  'series.list': Channel<Readonly<Record<string, never>>, readonly SeriesEntry[]>;
  /** Writes a series (a new one gets an id from its name, unique in the folder) after core's schema; refuses with its message. */
  'series.save': Channel<Readonly<{ id?: string; series: SeriesJson }>, SeriesEntry>;
}>;
