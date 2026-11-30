import { useEffect, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { MusicCatalog } from '../../shared/music.ts';

/** The music pack for the project (its audience's tracks first); `audience` asks again when the project's audience changes. */
export function useMusicCatalog(api: GizzyApi, folder: string, audience?: string) {
  const [catalog, setCatalog] = useState<MusicCatalog | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void api.music.catalog(folder).then((answer) => {
      if (!current) return;
      setFailure(answer.ok ? null : answer.failure.message);
      if (answer.ok) setCatalog(answer.value);
    });
    return () => void (current = false);
  }, [api, folder, audience]);
  return { catalog, failure };
}
