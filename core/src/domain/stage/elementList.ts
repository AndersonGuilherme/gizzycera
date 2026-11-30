import type { ScenarioScene } from '../script/Scene.ts';
import type { ElementChange, ExtraInScene, PropInScene } from '../script/StageElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

export type ElementKind = 'character' | 'prop' | 'extra';
/** Two characters holding hands. */
export type HandHold = readonly [string, string];
/** A scene as it stands at some point of its lines, with the frame it is drawn on and the hands held in it (absent: none). */
export type StageScene = Readonly<{ scene: ScenarioScene; aspect: AspectRatio; bonds?: readonly HandHold[] }>;
/** What one event does: the scene after it (and the hands held after it, when it changes them), or why it was skipped. */
export type StageOutcome = Readonly<{ scene: ScenarioScene; bonds?: readonly HandHold[] }> | Readonly<{ problem: string }>;
export type StageStep = (stage: StageScene) => StageOutcome;

export const propIdOf = (prop: PropInScene): string => prop.id ?? prop.prop;
export const extraIdOf = (extra: ExtraInScene): string => extra.id ?? extra.animal;

export const notOnStage = (id: string): StageOutcome => ({ problem: `"${id}" não está em cena nesta fala` });

/** An edit of `prop` or `animal` on an element with no `id` would rename it: it keeps its old id explicitly. */
function editedKeeping<T>(id: string, edited: T, idOf: (item: T) => string): T {
  return idOf(edited) === id ? edited : { ...edited, id };
}

function mergedOne<T>(items: readonly T[], change: ElementChange<T>, idOf: (item: T) => string): T[] {
  const { id, remove, ...fields } = change;
  const known = items.some((item) => idOf(item) === id);
  if (remove) return items.filter((item) => idOf(item) !== id);
  if (!known) return [...items, { id, ...fields } as unknown as T];
  return items.map((item) => (idOf(item) === id ? editedKeeping(id, { ...item, ...fields }, idOf) : item));
}

/** The list after the changes, in order: an id on the list is edited (or removed), a new id is appended. */
export function mergedById<T>(list: readonly T[], changes: readonly ElementChange<T>[], idOf: (item: T) => string): T[] {
  return changes.reduce<T[]>((items, change) => mergedOne(items, change, idOf), [...list]);
}

/** A copy of `item` without the `key` field (not even as `undefined`). */
export function omitted<T extends object, K extends keyof T>(item: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(item).filter(([name]) => name !== key)) as Omit<T, K>;
}

export const propIn = (scene: ScenarioScene, id: string): PropInScene | undefined => scene.props?.find((prop) => propIdOf(prop) === id);
export const extraIn = (scene: ScenarioScene, id: string): ExtraInScene | undefined => scene.extras?.find((extra) => extraIdOf(extra) === id);

export function kindIn(scene: ScenarioScene, id: string): ElementKind | undefined {
  if (scene.characters.some((character) => character.character === id)) return 'character';
  if (propIn(scene, id)) return 'prop';
  if (extraIn(scene, id)) return 'extra';
  return undefined;
}

export function withProp(scene: ScenarioScene, id: string, update: (prop: PropInScene) => PropInScene): ScenarioScene {
  return { ...scene, props: (scene.props ?? []).map((prop) => (propIdOf(prop) === id ? update(prop) : prop)) };
}

export function withExtra(scene: ScenarioScene, id: string, update: (extra: ExtraInScene) => ExtraInScene): ScenarioScene {
  return { ...scene, extras: (scene.extras ?? []).map((extra) => (extraIdOf(extra) === id ? update(extra) : extra)) };
}

function withoutOne(scene: ScenarioScene, id: string): ScenarioScene {
  const kind = kindIn(scene, id);
  if (kind === 'character') return { ...scene, characters: scene.characters.filter((character) => character.character !== id) };
  if (kind === 'prop') return { ...scene, props: mergedById(scene.props ?? [], [{ id, remove: true }], propIdOf) };
  if (kind === 'extra') return { ...scene, extras: mergedById(scene.extras ?? [], [{ id, remove: true }], extraIdOf) };
  return scene;
}

/** The scene without the element `id`, whatever its kind, nor the props it holds (they go with it). */
export function withoutElement(scene: ScenarioScene, id: string): ScenarioScene {
  const rest = withoutOne(scene, id);
  const held = (rest.props ?? []).filter((prop) => prop.at?.of === id).map(propIdOf);
  return held.reduce((left, heldId) => withoutElement(left, heldId), rest);
}
