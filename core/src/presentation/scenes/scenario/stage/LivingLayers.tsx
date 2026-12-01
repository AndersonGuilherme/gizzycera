import { useMemo, type FC } from 'react';
import type { MotionMode } from '../../../../domain/camera/MotionMode.ts';
import type { CrowdShift } from '../../../../domain/crowd/CrowdShift.ts';
import type { Rectangle } from '../../../../domain/layout/Box.ts';
import { scenarioBoxes } from '../../../../domain/layout/scenarioLayout.ts';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import { Fps } from '../../../../domain/values/Time.ts';
import { CrowdLayer } from '../crowd/CrowdLayer.tsx';

/**
 * The scene now (with its beats), the run's first scene (its HUD, big text and screen boxes are what the heads keep clear
 * of, for the whole run, so no extra pops in or out when a beat shows a text), the frame size, the run frame, the
 * project's motion and the crowd's last change.
 */
export type CrowdOnStageProps = Readonly<{
  scene: ScenarioScene; base: ScenarioScene; aspect: AspectRatio; frame: number; motion?: MotionMode; shift?: CrowdShift;
}>;

const NOTHING: readonly Rectangle[] = [];

function useKeepClear({ scene, base, aspect }: CrowdOnStageProps): readonly Rectangle[] {
  const present = scene.crowd !== undefined;
  const key = present ? JSON.stringify([base.hud, base.highlight, base.screen, base.characters, aspect.text()]) : '';
  return useMemo(() => (present ? scenarioBoxes(base, aspect).rectangles() : NOTHING), [key]);
}

/** The scene's background crowd, in the world behind the cast; nothing when the scene has none (old scenes draw as before). */
export const CrowdOnStage: FC<CrowdOnStageProps> = (props) => {
  const { scene, aspect, frame, motion, shift } = props;
  const keepClear = useKeepClear(props);
  if (scene.crowd === undefined) return null;
  const seconds = frame / Fps.DEFAULT.value();
  return <CrowdLayer crowd={scene.crowd} aspect={aspect} seconds={seconds} mode={motion ?? 'standard'} keepClear={keepClear} shift={shift} />;
};
