// What the small preview of "Elementos da cena" draws: the scenario a line plays in, with the element changes of the
// lines from its opening down to this one, all at frame 0 (where everything stands when the line starts).
import type { LineJson } from '../../shared/script.ts';
import { sceneAt } from './sceneElements.ts';
import type { SceneJson } from './sceneTemplates.ts';

/** A stage change at frame 0 (core's StageEventJson): only what places and colours elements, never a move. */
export type PlacerEvent = Readonly<{ frame: 0; changes: Readonly<Record<string, unknown>> }>;
export type PlacerScene = Readonly<{ scene: SceneJson; events: readonly PlacerEvent[] }>;

const PLACING_FIELDS = ['props', 'extras', 'lights'] as const;

const placingChangesOf = (line: LineJson) => Object.fromEntries(PLACING_FIELDS.filter((field) => line[field] !== undefined).map((field) => [field, line[field]]));

/** The scenario of the line and the placing changes of each line after its opening, up to this one; none outside a scenario. */
export function placerSceneOf(lines: readonly LineJson[], index: number): PlacerScene | undefined {
  const at = sceneAt(lines, index);
  if (at?.scene.type !== 'scenario') return undefined;
  const changes = lines.slice(at.index + 1, index + 1).map(placingChangesOf).filter((fields) => Object.keys(fields).length > 0);
  return { scene: at.scene, events: changes.map((fields) => ({ frame: 0, changes: fields })) };
}
