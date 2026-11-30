import { DomainError } from '../DomainError.ts';
import type { Rectangle } from '../layout/Box.ts';
import { Placement } from '../scenario/Placement.ts';
import { Stance } from '../scenario/Stance.ts';
import type { ScenarioScene, Scene } from '../script/Scene.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/** What the gauges keep clear of: `hud` (the scene has one) and the head boxes of its characters (none when unknown). */
export type GaugeSurroundings = Readonly<{ hud?: boolean; heads?: readonly Rectangle[] }>;

// A refusal of the domain (too many characters) leaves the heads unknown; anything else is a bug.
const unknown = (error: unknown): undefined => {
  if (error instanceof DomainError) return undefined;
  throw error;
};

function headsOf(scene: ScenarioScene, aspect: AspectRatio): Rectangle[] | undefined {
  try {
    return Placement.for(scene.characters, aspect, scene.together).map((spot) => Stance.standard().headBoxFor(spot));
  } catch (error) {
    return unknown(error);
  }
}

/** The HUD and the heads of the scene on screen (only a scenario has them); a scene the layout refuses has no known heads. */
export function surroundingsOf(scene: Scene | undefined, aspect: AspectRatio): GaugeSurroundings {
  if (scene?.type !== 'scenario') return {};
  return { hud: scene.hud !== undefined, heads: headsOf(scene, aspect) };
}
