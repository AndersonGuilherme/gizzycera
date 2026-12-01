import type { Project } from '../../../domain/project/Project.ts';
import type { VoiceStore } from '../../ports/VoiceStore.ts';

/** The recorded seconds of a line's voice; `undefined` while the line has none. */
export type VoiceSeconds = (lineId: string) => number | undefined;

const recorded = async (store: VoiceStore, id: string): Promise<readonly [string, number] | undefined> =>
  (store.savedHash(id) === undefined ? undefined : [id, (await store.read(id)).durationSeconds]);

/** The recorded seconds of every voiced line of the project, read once from the voice store (for the `check`, which is synchronous). */
export async function voiceSecondsOf(project: Project, store: VoiceStore): Promise<VoiceSeconds> {
  const ids = project.script().lines().each().map((line) => line.id());
  const found = await Promise.all(ids.map((id) => recorded(store, id)));
  const seconds = new Map(found.filter((entry) => entry !== undefined));
  return (lineId) => seconds.get(lineId);
}
