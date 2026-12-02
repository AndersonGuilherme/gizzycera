/** How a line relates to the scene: it continues the scene before it, or opens a new one. */
export type SceneMode = 'inherit' | 'new';

const ALL: readonly SceneMode[] = ['inherit', 'new'];
const FIRST: readonly SceneMode[] = ['new'];

/**
 * The modes a line may take: the first line of the script has no scene before it, so it can only open one (core's
 * check asks it to). Chapters do not cut scenes: the first line of a chapter may continue the scene before it.
 */
export const sceneModesOf = (index: number): readonly SceneMode[] => (index === 0 ? FIRST : ALL);
