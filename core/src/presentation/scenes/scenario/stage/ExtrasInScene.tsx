import type { FC } from 'react';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import { ElementPlacement } from '../../../../domain/stage/ElementPlacement.ts';
import type { PlacedExtra } from '../../../../domain/stage/StageView.ts';
import { Frame } from '../../../../domain/values/Time.ts';
import { SCENE_LIBRARY } from '../../../props/SceneLibraryFromCatalog.ts';
import { previewState } from '../../../remotion/previewState.ts';
import { motionOf } from '../../../rigs/animals/animalLook.ts';
import { rigModels } from '../../../rigs/rigModels.ts';

/** The extra, the run frame, the ground line (px) and whether the project's motion is gentle. */
type ExtraProps = Readonly<{ extra: PlacedExtra; frame: number; ground: number; gentle: boolean }>;

/**
 * A library animal on the stage, drawn by its body-plan rig on its spot (breathing and blinking, nobody speaks); it walks
 * with its gait while it moves, and a flyer placed in the sky hovers there. An animal the library does not know, or a rig
 * not registered, draws nothing (the check reports it).
 */
export const ExtraFigure: FC<ExtraProps> = ({ extra, frame, ground, gentle }) => {
  const facts = SCENE_LIBRARY.animal(extra.animal);
  const model = rigModels.all().find(({ id }) => id === facts?.rig);
  if (facts === undefined || model === undefined) return null;
  const corner = Stance.of(model.stance).rectangleFor(extra.spot);
  const aloft = ElementPlacement.aloft(extra.spot, ground);
  const gait = motionOf({ gait: extra.motion, moving: extra.moving, aloft }, facts.travel);
  return (
    <div style={{ position: 'absolute', left: corner.x, top: corner.y }}>
      <model.Component state={previewState(extra.id, {}, Frame.of(frame))} parameters={{ ...facts.parameters, ...extra.colors }}
        height={extra.spot.height} side={extra.spot.side} id={extra.id} moving={extra.moving} gait={gait} aloft={aloft} gentle={gentle} />
    </div>
  );
};
