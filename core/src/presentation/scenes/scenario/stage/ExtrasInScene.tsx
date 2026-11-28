import type { FC } from 'react';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { PlacedExtra } from '../../../../domain/stage/StageView.ts';
import { Frame } from '../../../../domain/values/Time.ts';
import { SCENE_LIBRARY } from '../../../props/SceneLibraryFromCatalog.ts';
import { previewState } from '../../../remotion/previewState.ts';
import { rigModels } from '../../../rigs/rigModels.ts';

/**
 * A library animal on the stage, drawn by its body-plan rig on its spot (breathing and blinking, nobody speaks); it walks
 * with its gait while it moves. An animal the library does not know, or a rig not registered, draws nothing (the
 * check reports it).
 */
export const ExtraFigure: FC<Readonly<{ extra: PlacedExtra; frame: number }>> = ({ extra, frame }) => {
  const facts = SCENE_LIBRARY.animal(extra.animal);
  const model = rigModels.all().find(({ id }) => id === facts?.rig);
  if (facts === undefined || model === undefined) return null;
  const corner = Stance.of(model.stance).rectangleFor(extra.spot);
  const gait = extra.motion ?? (extra.moving ? facts.travel : undefined);
  return (
    <div style={{ position: 'absolute', left: corner.x, top: corner.y }}>
      <model.Component state={previewState(extra.id, {}, Frame.of(frame))} parameters={{ ...facts.parameters, ...extra.colors }}
        height={extra.spot.height} side={extra.spot.side} id={extra.id} moving={extra.moving} gait={gait} />
    </div>
  );
};
