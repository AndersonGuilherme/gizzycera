import type { Project } from '../../../domain/project/Project.ts';
import type { Series } from '../../../domain/series/Series.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';

const NO_SERIES = '"gauges" precisa de uma série com medidores (project.json "series")';

function messagesOf(values: Readonly<Record<string, number | null>>, series: Series): string[] {
  const ids = series.gauges().map(({ id }) => id).join(', ');
  return Object.entries(values).flatMap(([id, value]) => {
    const gauge = series.gauge(id);
    if (gauge === undefined) return [`medidor "${id}" não existe na série (há: ${ids})`];
    const max = gauge.kind === 'meter' ? gauge.max : undefined;
    return value !== null && max !== undefined && value > max ? [`medidor "${id}" passa do máximo (${value} > ${max})`] : [];
  });
}

/** The gauges a line sets must exist in the series and a meter stays within its max. */
export const gaugeRule: ProjectRule = (project: Project): Problem[] => {
  const series = project.series();
  const withGauges = series !== undefined && series.gauges().length > 0;
  return project.script().lines().each().flatMap((line) => {
    const values = line.gauges();
    if (values === undefined) return [];
    const messages = withGauges ? messagesOf(values, series) : [NO_SERIES];
    return messages.map((message) => ({ line: line.id(), message }));
  });
};
