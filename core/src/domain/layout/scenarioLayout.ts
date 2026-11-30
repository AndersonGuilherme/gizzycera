import { BigTextLayout } from '../scenario/BigTextLayout.ts';
import { HudLayout } from '../scenario/HudLayout.ts';
import { Placement } from '../scenario/Placement.ts';
import { screenBoxes } from '../scenario/ScreenLayout.ts';
import { SceneCamera } from '../scenario/SceneCamera.ts';
import type { ScenarioScene } from '../script/Scene.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { Boxes } from './Boxes.ts';
import type { LayoutRegistry } from './LayoutRegistry.ts';

/**
 * The text boxes of a scenario (HUD and big text, placed clear of the heads). The characters are not text boxes: the
 * `check` warns apart when a text covers one. Placing them and aiming the camera still run here, so that too many
 * characters or a camera target out of the scene become `check` errors.
 */
export function scenarioBoxes(scene: ScenarioScene, aspect: AspectRatio): Boxes {
  const spots = Placement.for(scene.characters, aspect, scene.together);
  SceneCamera.of(scene.camera, { spots, aspect });
  const hud = (scene.hud ? HudLayout.for(scene.hud, aspect).boxes() : Boxes.empty()).plus(screenBoxes(scene, aspect));
  const { highlight } = scene;
  if (!highlight) return hud;
  return hud.plus(BigTextLayout.inScene({ ...scene, highlight }, aspect).boxes());
}

export function registerScenarioLayout(registry: LayoutRegistry): LayoutRegistry {
  return registry.register('scenario', scenarioBoxes);
}
