/** What "Adicionar na cena" adds to a line: an object on stage, a sound effect, an interaction, a change of the music. */
export const ADD_ITEMS = ['object', 'effect', 'interaction', 'music'] as const;
export type AddItem = (typeof ADD_ITEMS)[number];

// Objects and interactions live on a scenario's stage; sound effects and music go with any scene.
const STAGED: readonly AddItem[] = ['object', 'interaction'];

/** Which items a line can take, by the type of the scene it plays in (none yet: before the first scene opens). */
export function addMenuOf(sceneType: string | undefined): Readonly<Record<AddItem, boolean>> {
  const staged = sceneType === 'scenario';
  return Object.fromEntries(ADD_ITEMS.map((item) => [item, staged || !STAGED.includes(item)])) as Record<AddItem, boolean>;
}
