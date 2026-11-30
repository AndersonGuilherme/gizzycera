import { useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { MusicCatalog } from '../../shared/music.ts';

export type CatalogState = Readonly<{ catalog: MusicCatalog | null; failure: string | null }>;

/** One read of the pack for a project (its audience's tracks first): the catalog or why it is not there. */
export async function fetchMusicCatalog(api: GizzyApi, folder: string): Promise<CatalogState> {
  const answer = await api.music.catalog(folder);
  return answer.ok ? { catalog: answer.value, failure: null } : { catalog: null, failure: answer.failure.message };
}

/** The music pack for the project; `audience` asks again when the project's audience changes. */
export function useMusicCatalog(api: GizzyApi, folder: string, audience?: string): CatalogState {
  const [state, setState] = useState<CatalogState>({ catalog: null, failure: null });
  useEffect(() => {
    let current = true;
    void fetchMusicCatalog(api, folder).then((next) => {
      if (current) setState((previous) => ({ catalog: next.catalog ?? previous.catalog, failure: next.failure }));
    });
    return () => void (current = false);
  }, [api, folder, audience]);
  return state;
}
