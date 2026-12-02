import { useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { LineJson } from '../../shared/script.ts';
import type { LineHow } from '../components/voices/ReadingCard.tsx';

const textOf = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined);

// A line's direction and expression, when the script gives them.
function howOf(line: LineJson): LineHow {
  const [direction, expression] = [textOf(line.direction), textOf(line.expression)];
  return { ...(direction ? { direction } : {}), ...(expression ? { expression } : {}) };
}

/** How each line should be said (by line id), read from the script once: the recording card shows it. */
export function useLineHows(api: GizzyApi, folder: string): ReadonlyMap<string, LineHow> {
  const [hows, setHows] = useState<ReadonlyMap<string, LineHow>>(new Map());
  useEffect(() => {
    let live = true;
    void api.script.read(folder).then((answer) => live && answer.ok && setHows(new Map(answer.value.script.lines.map((line) => [line.id, howOf(line)]))));
    return () => void (live = false);
  }, [api, folder]);
  return hows;
}
