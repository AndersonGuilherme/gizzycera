import type { Project } from '../../../domain/project/Project.ts';
import { gaugeValuesOf } from '../../../domain/series/gaugeChanges.ts';
import type { GaugeValues } from '../../../domain/series/GaugeTrack.ts';
import type { GaugeDefinition, GaugeKind, Series } from '../../../domain/series/Series.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';

const NO_SERIES = '"gauges" precisa de uma série com medidores (project.json "series")';

type Shown = number | true;
const numeric = (id: string, value: Shown): string[] => (value === true ? [`medidor "${id}" precisa de um número (true só vale para um rótulo, tag)`] : []);
const withinMax = (gauge: GaugeDefinition, value: Shown): string[] =>
  (value !== true && gauge.max !== undefined && value > gauge.max ? [`medidor "${gauge.id}" passa do máximo (${value} > ${gauge.max})`] : []);
// What each kind of gauge accepts besides `null`: a tag shows with `true` only, the others take a number (a meter up to its max).
const VALUE_RULES: Readonly<Record<GaugeKind, (gauge: GaugeDefinition, value: Shown) => string[]>> = {
  counter: (gauge, value) => numeric(gauge.id, value),
  day: (gauge, value) => numeric(gauge.id, value),
  meter: (gauge, value) => [...numeric(gauge.id, value), ...withinMax(gauge, value)],
  tag: (gauge, value) => (value === true ? [] : [`medidor "${gauge.id}" é um rótulo: use true para mostrar e null para esconder`]),
};

function messagesOf(values: GaugeValues, series: Series): string[] {
  const ids = series.gauges().map(({ id }) => id).join(', ');
  return Object.entries(values).flatMap(([id, value]) => {
    const gauge = series.gauge(id);
    if (gauge === undefined) return [`medidor "${id}" não existe na série (há: ${ids})`];
    return value === null ? [] : VALUE_RULES[gauge.kind](gauge, value);
  });
}

const withGauges = (series: Series | undefined): series is Series => series !== undefined && series.gauges().length > 0;

/** The gauges a line or one of its beats sets must exist in the series, a meter stays within its max, and a tag is shown with `true` (a beat's problem names it). */
export const gaugeRule: ProjectRule = (project: Project): Problem[] => {
  const series = project.series();
  return project.script().lines().each().flatMap((line) => gaugeValuesOf(line).flatMap(({ beat, values }) => {
    const messages = withGauges(series) ? messagesOf(values, series) : [NO_SERIES];
    const where = beat === undefined ? '' : `beat ${beat}: `;
    return messages.map((message) => ({ line: line.id(), message: `${where}${message}` }));
  }));
};
