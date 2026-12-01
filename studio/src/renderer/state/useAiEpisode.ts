import { useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import { failureLine } from './useEpisodeDocument.ts';

/**
 * Whether the project has an episode (the AI dialog then offers the next part and the blocks); `readFailure`: why its
 * episode.json could not be read (the dialog still offers them, and says why).
 */
export function useAiEpisode(api: GizzyApi, folder: string) {
  const [episode, setEpisode] = useState(false);
  const [readFailure, setReadFailure] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void api.episode.read(folder).then((read) => {
      if (!live) return;
      setEpisode(read.ok && read.value !== null);
      setReadFailure(read.ok ? null : failureLine(read.failure));
    });
    return () => void (live = false);
  }, [api, folder]);
  return { episode, readFailure };
}
