import type { Line } from './Line.ts';
import type { Pair, ScenarioScene } from './Scene.ts';
import type { StageChanges } from './StageElements.ts';

export type { Pair };

type Interactions = Pick<StageChanges, 'touch' | 'highFive' | 'holdHands' | 'hug'>;

const PAIR_FIELDS = ['highFive', 'holdHands', 'hug'] as const;

// A touch pairs only with a character target (an extra stays where it is); the pair interactions are always two characters.
function pairsIn(changes: Interactions, cast: readonly string[]): Pair[] {
  const { touch } = changes;
  const touched: Pair[] = touch && cast.includes(touch.target) ? [[touch.by, touch.target]] : [];
  const paired = PAIR_FIELDS.map((field) => changes[field]?.between).filter((pair) => pair !== undefined);
  return [...touched, ...paired];
}

/** The scenario with `together` set to the pairs of its line's `changes` (the line's own and its beats'); as it was when none. */
export function withTogether(scene: ScenarioScene, changes: readonly Interactions[]): ScenarioScene {
  const cast = scene.characters.map(({ character }) => character);
  const together = changes.flatMap((change) => pairsIn(change, cast));
  if (together.length === 0) return scene;
  return { ...scene, together };
}

/** The touch (character targets only), high-five, holding-hands and hug pairs of a line that opens a scenario, and of its beats. */
export function scenePairs(line: Line): readonly Pair[] {
  const scene = line.scene();
  if (scene?.type !== 'scenario') return [];
  return scene.together ?? [];
}
