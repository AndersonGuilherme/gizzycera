import { useCallback, useEffect, useRef, useState } from 'react';
import type { Failure, Result } from '../../shared/contract.ts';
import type { EpisodeDocument } from '../../shared/episode.ts';
import type { GizzyApi } from '../../shared/GizzyApi.ts';

/** A failure as one line: its message and its details. */
export const failureLine = ({ message, details }: Failure) => [message, ...details].join(' ');

/** What a read leaves shown: the episode it answered, or none after a failure (never a stale one under the failure). */
export const episodeAfterRead = (answer: Result<EpisodeDocument | null>): EpisodeDocument | null => (answer.ok ? answer.value : null);

/** `version`: read again whenever it changes; `reload`: makes the Video stage again. */
type Stage = Readonly<{ version: unknown; reload: () => Promise<void> }>;
type Show = (answer: Result<unknown>) => void;

// Marks a part published, one request at a time (`publishing` while it runs), then makes the Video stage again.
function usePublish(api: GizzyApi, folder: string, { reload, show }: Readonly<{ reload: Stage['reload']; show: Show }>) {
  const [publishing, setPublishing] = useState(false);
  const running = useRef(false);
  const publish = useCallback(async (part: number) => {
    if (running.current) return;
    running.current = true;
    setPublishing(true);
    const answer = await api.episode.publish(folder, part).finally(() => ((running.current = false), setPublishing(false)));
    show(answer);
    if (answer.ok) await reload();
  }, [api, folder, show, reload]);
  return { publishing, publish };
}

/**
 * The episode of the project (null when it has none, or after a failed read), read again whenever the Video stage's
 * document is made again (after a change or a render); only the latest read is shown. `publish` marks a part, then
 * makes the Video stage again (its check changes too); `publishing` while it runs.
 */
export function useEpisodeDocument(api: GizzyApi, folder: string, { version, reload }: Stage) {
  const [episode, setEpisode] = useState<EpisodeDocument | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const latest = useRef(0);
  const show = useCallback<Show>((answer) => setFailure(answer.ok ? null : failureLine(answer.failure)), []);
  const read = useCallback(async () => {
    const request = ++latest.current;
    const answer = await api.episode.read(folder);
    if (request !== latest.current) return;
    show(answer);
    setEpisode(episodeAfterRead(answer));
  }, [api, folder, show]);
  useEffect(() => void read(), [read, version]);
  return { episode, failure, ...usePublish(api, folder, { reload, show }) };
}
