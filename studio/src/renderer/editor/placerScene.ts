// What the small preview of "Elementos da cena" draws: the scenario a line plays in, with the element changes of the
// lines from its opening down to this one, all at frame 0 (where everything stands when the line starts).
import type { ScenePreviewProps } from 'gizzycera-core/src/presentation/studio/index.ts';
import { characterLimitOf } from 'gizzycera-core/src/presentation/studio/stagePlaces.ts';
import type { LineJson } from '../../shared/script.ts';
import { hundredths, sceneAt } from './sceneElements.ts';
import type { SceneJson } from './sceneTemplates.ts';

/** A stage change at frame 0 (core's StageEventJson): only what places and colours elements, never a move. */
export type PlacerEvent = NonNullable<ScenePreviewProps['events']>[number];
export type PlacerScene = Readonly<{ scene: SceneJson; events: PlacerEvent[] }>;

const PLACING_FIELDS = ['props', 'extras', 'lights'] as const;

// The line's JSON as written (core's check reports what is wrong with it; the preview draws what it can).
const placingChangesOf = (line: LineJson) => Object.fromEntries(PLACING_FIELDS.filter((field) => line[field] !== undefined).map((field) => [field, line[field]])) as PlacerEvent['changes'];

/** The scenario of the line and the placing changes of each line after its opening, up to this one; none outside a scenario. */
export function placerSceneOf(lines: readonly LineJson[], index: number): PlacerScene | undefined {
  const at = sceneAt(lines, index);
  if (at?.scene.type !== 'scenario') return undefined;
  const changes = lines.slice(at.index + 1, index + 1).map(placingChangesOf).filter((fields) => Object.keys(fields).length > 0);
  return { scene: at.scene, events: changes.map((fields) => ({ frame: 0, changes: fields })) };
}

/** The lines a line's preview depends on: from its scene's opening down to it (the same objects, for memoising). */
export function sceneRunOf(lines: readonly LineJson[], index: number): readonly LineJson[] {
  return lines.slice(sceneAt(lines, index)?.index ?? index, index + 1);
}

type Point = Readonly<{ x: number; y: number }>;
const STEPS: Readonly<Record<string, Point>> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
const NUDGE = 0.01;
const SHIFT_NUDGE = 0.05;

/** An arrow key moves a point a hundredth of the frame (a twentieth with Shift), kept inside it; another key: none. */
export function nudged(point: Point, key: Readonly<{ key: string; shiftKey: boolean }>): Point | undefined {
  const step = STEPS[key.key];
  if (!step) return undefined;
  const size = key.shiftKey ? SHIFT_NUDGE : NUDGE;
  return { x: hundredths(point.x + step.x * size), y: hundredths(point.y + step.y * size) };
}

/** Why the small preview cannot draw the scene: more characters than the aspect holds (the check's error); else none. */
export function placerTrouble(scene: SceneJson, aspect: '9:16' | '16:9'): 'crowded' | undefined {
  const count = Array.isArray(scene.characters) ? scene.characters.length : 0;
  return count > characterLimitOf(aspect) ? 'crowded' : undefined;
}
