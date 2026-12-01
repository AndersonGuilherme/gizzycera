// The series editor's form: a series as it is being typed, and the series to save (a new gauge gets its id from its
// name; a gauge already saved keeps its id, since the lines of the episodes name it).
import { DEFAULT_LOOK, SERIES_LIMITS, type GaugeDefinition, type SeriesJson, type SeriesLook } from '../../shared/series.ts';

export const blankSeries = (): SeriesJson => ({ version: 1, name: '', look: { ...DEFAULT_LOOK } });

/** The look the series shows: its own over the default one. */
export const lookOf = (series: SeriesJson): Required<SeriesLook> => ({ ...DEFAULT_LOOK, ...series.look });

/** The series with that field set, or without it when there is no value (the field is left out). */
export function withField<Key extends keyof SeriesJson>(series: SeriesJson, key: Key, value: SeriesJson[Key] | undefined): SeriesJson {
  const rest = Object.fromEntries(Object.entries(series).filter(([field]) => field !== key));
  return (value === undefined ? rest : { ...rest, [key]: value }) as SeriesJson;
}

export const withLook = (series: SeriesJson, patch: Partial<SeriesLook>): SeriesJson => ({ ...series, look: { ...lookOf(series), ...patch } });

const gaugesOf = (series: SeriesJson): readonly GaugeDefinition[] => series.gauges ?? [];

/** One more gauge (a counter with no name yet; its id comes from its name when saved), up to three. */
export function withGauge(series: SeriesJson): SeriesJson {
  if (gaugesOf(series).length >= SERIES_LIMITS.gauges) return series;
  return { ...series, gauges: [...gaugesOf(series), { id: '', kind: 'counter', label: '' }] };
}

/** A meter's maximum when none is typed (core's own default): the editor shows it and the series saves it. */
export const DEFAULT_METER_MAX = 100;

// Only a meter has a maximum (the default one until another is typed).
const cleaned = (gauge: GaugeDefinition): GaugeDefinition => {
  const { max, ...rest } = gauge;
  return gauge.kind === 'meter' ? { ...rest, max: max ?? DEFAULT_METER_MAX } : rest;
};

export function editedGauge(series: SeriesJson, index: number, patch: Partial<GaugeDefinition>): SeriesJson {
  return { ...series, gauges: gaugesOf(series).map((gauge, at) => (at === index ? cleaned({ ...gauge, ...patch }) : gauge)) };
}

export const withoutGauge = (series: SeriesJson, index: number): SeriesJson => ({ ...series, gauges: gaugesOf(series).filter((_gauge, at) => at !== index) });

const LONGEST_ID = 20;
// A gauge id from its name: lower case, no accents, words joined by "-", starting with a letter (core's rule).
function slugOf(label: string): string {
  const plain = label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[-0-9]+|-+$/g, '');
  return plain.slice(0, LONGEST_ID).replace(/-+$/, '') || 'medidor';
}

function freeId(slug: string, taken: readonly string[], attempt = 1): string {
  const id = attempt === 1 ? slug : `${slug}-${attempt}`;
  return taken.includes(id) ? freeId(slug, taken, attempt + 1) : id;
}

function withIds(gauges: readonly GaugeDefinition[]): readonly GaugeDefinition[] {
  return gauges.reduce<GaugeDefinition[]>((done, gauge) => {
    const taken = [...done, ...gauges].map(({ id }) => id).filter(Boolean);
    return [...done, gauge.id ? gauge : { ...gauge, id: freeId(slugOf(gauge.label), taken) }];
  }, []);
}

/** What is saved: the name and the labels trimmed, each new gauge with its id, and no empty cast or gauge list. */
export function seriesToSave(series: SeriesJson): SeriesJson {
  const { cast, gauges, ...rest } = series;
  const named = withIds((gauges ?? []).map((gauge) => ({ ...gauge, label: gauge.label.trim() })));
  return { ...rest, name: series.name.trim(), ...(cast?.length ? { cast } : {}), ...(named.length ? { gauges: named } : {}) };
}
