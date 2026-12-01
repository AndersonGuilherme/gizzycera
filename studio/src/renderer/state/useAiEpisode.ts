import { useCallback, useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import { savedEpisode, type LandedEpisode } from '../editor/episodeLanding.ts';

/**
 * Whether the project has an episode (the AI dialog then offers the next part and the blocks), and the save of the
 * episode a part or the blocks bring (`failure`: why it was not saved, shown with the AI's notice).
 */
export function useAiEpisode(api: GizzyApi, folder: string) {
  const [episode, setEpisode] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void api.episode.read(folder).then((read) => live && setEpisode(read.ok && read.value !== null));
    return () => void (live = false);
  }, [api, folder]);
  const save = useCallback(async (landed: LandedEpisode) => setFailure(await savedEpisode(api, folder, landed)), [api, folder]);
  const forget = useCallback(() => setFailure(null), []);
  return { episode, failure, save, forget };
}
