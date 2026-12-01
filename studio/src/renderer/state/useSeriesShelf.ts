import { useCallback, useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { SeriesEntry } from '../../shared/series.ts';

const byName = (first: SeriesEntry, second: SeriesEntry) => first.series.name.localeCompare(second.series.name);

/** The series of the projects folder (read once; none when they cannot be read) and a series just saved, put in its place. */
export function useSeriesShelf(api: GizzyApi) {
  const [entries, setEntries] = useState<readonly SeriesEntry[]>([]);
  useEffect(() => {
    void api.series.list().then((answer) => answer.ok && setEntries(answer.value));
  }, [api]);
  const saved = useCallback((entry: SeriesEntry) => setEntries((current) => [...current.filter(({ id }) => id !== entry.id), entry].sort(byName)), []);
  return { entries, saved };
}
