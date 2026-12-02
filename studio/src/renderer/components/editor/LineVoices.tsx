import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ProjectVoice } from '../../../shared/cast.ts';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { VoicesDocument } from '../../../shared/voices.ts';

/** The project's voices as the script editor hears them: every line's audio and the project voice (null until read). */
export type LineVoices = Readonly<{ voices: VoicesDocument | null; voice: ProjectVoice | null; api: GizzyApi; folder: string; reload: () => void }>;

const Context = createContext<LineVoices | null>(null);

// Read once when the editor opens, and again after a preview is made or the project pause changes.
function useRead(api: GizzyApi, folder: string) {
  const [read, setRead] = useState<Pick<LineVoices, 'voices' | 'voice'>>({ voices: null, voice: null });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    void Promise.all([api.voices.read(folder), api.cast.read(folder)]).then(([voices, cast]) => live && setRead({ voices: voices.ok ? voices.value : null, voice: cast.ok ? cast.value.voice : null }));
    return () => void (live = false);
  }, [api, folder, round]);
  return { ...read, reload: useCallback(() => setRound((count) => count + 1), []) };
}

/** Gives the open lines their audio preview (one read for the whole script). */
export function LineVoicesProvider({ api, folder, children }: Readonly<{ api: GizzyApi; folder: string; children: ReactNode }>) {
  const { voices, voice, reload } = useRead(api, folder);
  const value = useMemo(() => ({ voices, voice, api, folder, reload }), [voices, voice, api, folder, reload]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The project's voices for a line's preview (null outside the editor). */
export const useLineVoices = (): LineVoices | null => useContext(Context);
