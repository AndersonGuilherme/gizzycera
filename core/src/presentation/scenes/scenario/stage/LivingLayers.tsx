import { useMemo, type FC } from 'react';
import type { MotionMode } from '../../../../domain/camera/MotionMode.ts';
import { isCrowd } from '../../../../domain/crowd/CrowdPresets.ts';
import type { CrowdShift } from '../../../../domain/crowd/CrowdShift.ts';
import type { Rectangle } from '../../../../domain/layout/Box.ts';
import { scenarioBoxes } from '../../../../domain/layout/scenarioLayout.ts';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import { Fps } from '../../../../domain/values/Time.ts';
import { CrowdLayer } from '../crowd/CrowdLayer.tsx';

/**
 * The scene now (with its beats), the run's first scene, the frame size, the run frame, the project's motion, the
 * crowd's last change and `keepClear`: the boxes of every HUD and big text of the run (the video plans them once, so no
 * extra pops in or out when a beat shows a text); absent (a preview), the run's first scene's boxes.
 */
export type CrowdOnStageProps = Readonly<{
  scene: ScenarioScene; base: ScenarioScene; aspect: AspectRatio; frame: number; motion?: MotionMode; shift?: CrowdShift; keepClear?: readonly Rectangle[];
}>;

const NOTHING: readonly Rectangle[] = [];

function useKeepClear({ scene, base, aspect, keepClear }: CrowdOnStageProps): readonly Rectangle[] {
  const present = isCrowd(scene.crowd) && keepClear === undefined;
  const key = present ? JSON.stringify([base.hud, base.highlight, base.screen, base.characters, aspect.text()]) : '';
  const own = useMemo(() => (present ? scenarioBoxes(base, aspect).rectangles() : NOTHING), [key]);
  return keepClear ?? own;
}

/** The scene's background crowd, in the world behind the cast; nothing when it has none, or one without a preset. */
export const CrowdOnStage: FC<CrowdOnStageProps> = (props) => {
  const { scene, aspect, frame, motion, shift } = props;
  const keepClear = useKeepClear(props);
  if (!isCrowd(scene.crowd)) return null;
  const seconds = frame / Fps.DEFAULT.value();
  return <CrowdLayer crowd={scene.crowd} aspect={aspect} seconds={seconds} mode={motion ?? 'standard'} keepClear={keepClear} shift={shift} />;
};
