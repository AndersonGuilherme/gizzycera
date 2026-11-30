import { useCallback, useEffect, useRef, useState } from 'react';
import type { Failure, Result } from '../../shared/contract.ts';
import type { EpisodeDocument } from '../../shared/episode.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';

/** A failure as one line: its message and its details. */
export const failureLine = ({ message, details }: Failure) => [message, ...details].join(' ');

/** `version`: read again whenever it changes; `reload`: makes the Video stage again. */
type Stage = Readonly<{ version: unknown; reload: () => Promise<void> }>;

/**
 * The episode of the project (null when it has none), read again whenever the Video stage's document is made again
 * (after a change or a render); only the latest read is shown. `publish` marks a part, then makes the Video stage
 * again (its check changes too).
 */
export function useEpisodeDocument(api: GizzyApi, folder: string, { version, reload }: Stage) {
  const [episode, setEpisode] = useState<EpisodeDocument | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const latest = useRef(0);
  const show = useCallback((answer: Result<unknown>) => setFailure(answer.ok ? null : failureLine(answer.failure)), []);
  const read = useCallback(async () => {
    const request = ++latest.current;
    const answer = await api.episode.read(folder);
    if (request !== latest.current) return;
    show(answer);
    if (answer.ok) setEpisode(answer.value);
  }, [api, folder, show]);
  useEffect(() => void read(), [read, version]);
  const publish = useCallback(async (part: number) => {
    const answer = await api.episode.publish(folder, part);
    show(answer);
    if (answer.ok) await reload();
  }, [api, folder, show, reload]);
  return { episode, failure, publish };
}
