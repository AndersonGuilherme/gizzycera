import type { Project } from '../../../domain/project/Project.ts';
import { gaugeValuesOf } from '../../../domain/series/gaugeChanges.ts';
import type { GaugeValues } from '../../../domain/series/GaugeTrack.ts';
import type { Series } from '../../../domain/series/Series.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';

const NO_SERIES = '"gauges" precisa de uma série com medidores (project.json "series")';

function messagesOf(values: GaugeValues, series: Series): string[] {
  const ids = series.gauges().map(({ id }) => id).join(', ');
  return Object.entries(values).flatMap(([id, value]) => {
    const gauge = series.gauge(id);
    if (gauge === undefined) return [`medidor "${id}" não existe na série (há: ${ids})`];
    const max = gauge.kind === 'meter' ? gauge.max : undefined;
    return value !== null && max !== undefined && value > max ? [`medidor "${id}" passa do máximo (${value} > ${max})`] : [];
  });
}

const withGauges = (series: Series | undefined): series is Series => series !== undefined && series.gauges().length > 0;

/** The gauges a line or one of its beats sets must exist in the series and a meter stays within its max (a beat's problem names it). */
export const gaugeRule: ProjectRule = (project: Project): Problem[] => {
  const series = project.series();
  return project.script().lines().each().flatMap((line) => gaugeValuesOf(line).flatMap(({ beat, values }) => {
    const messages = withGauges(series) ? messagesOf(values, series) : [NO_SERIES];
    const where = beat === undefined ? '' : `beat ${beat}: `;
    return messages.map((message) => ({ line: line.id(), message: `${where}${message}` }));
  }));
};
