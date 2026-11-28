import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ScenePreviewProps } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { GizzyApi } from '../../../../shared/GizzyApi.ts';
import type { EditorCastMember } from '../../../../shared/script.ts';
import { drawableParameters } from '../../../cast/characterDraft.ts';
import { sharedLoad } from '../../../editor/sharedLoad.ts';

type Cast = ScenePreviewProps['cast'];
type CastLoader = () => Promise<Cast>;

const NO_CAST: Cast = [];
const CastContext = createContext<CastLoader | null>(null);

// The project's characters with a body, drawn with what their rig can draw; a failed read throws (the scene is drawn
// without them, and the next preview reads again).
async function castOf(api: GizzyApi, folder: string): Promise<Cast> {
  const [document, catalog] = await Promise.all([api.cast.read(folder), api.cast.catalog()]);
  if (!document.ok || !catalog.ok) throw new Error('the cast could not be read');
  return document.value.members.flatMap(({ file }) => catalog.value.rigs.filter(({ id }) => id === file.rig).map((rig) => ({ id: file.id, rig: rig.id, parameters: drawableParameters(file, rig).parameters })));
}

/**
 * The cast the editor's scene previews draw, read once per opened project when the first preview asks (again after a
 * failure, and when `cast`, the editor's list of members, changes: a character added from the editor).
 */
export function PlacerCastProvider({ api, folder, cast, children }: Readonly<{ api: GizzyApi; folder: string; cast: readonly EditorCastMember[]; children: ReactNode }>) {
  const loader = useMemo(() => sharedLoad(() => castOf(api, folder), NO_CAST), [api, folder, cast]);
  return <CastContext.Provider value={loader}>{children}</CastContext.Provider>;
}

/** The project's cast for a scene preview (empty until it is read, or outside the editor). */
export function usePlacerCast(): Cast {
  const loader = useContext(CastContext);
  const [cast, setCast] = useState<Cast>(NO_CAST);
  useEffect(() => {
    let live = true;
    void loader?.().then((loaded) => live && setCast(loaded));
    return () => void (live = false);
  }, [loader]);
  return cast;
}
