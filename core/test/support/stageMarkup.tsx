import { renderToStaticMarkup } from 'react-dom/server';
import type { CastMember } from '../../src/presentation/scenes/SceneRegistry.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import type { StageEventJson } from '../../src/domain/stage/StageEvents.ts';
import type { PoseChange } from '../../src/domain/stage/Postures.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { Frame } from '../../src/domain/values/Time.ts';
import { previewState } from '../../src/presentation/remotion/previewState.ts';
import { CharactersInScene } from '../../src/presentation/scenes/scenario/CharactersInScene.tsx';
import { PropsLayer } from '../../src/presentation/scenes/scenario/stage/PropsLayer.tsx';
import { useStageWorld } from '../../src/presentation/scenes/scenario/stage/useStageWorld.ts';

/** A scenario run to draw: its scene, cast, stage events and poses (no line ends: as before contacts). */
export type StageRun = Readonly<{ scene: ScenarioScene; cast: readonly CastMember[]; events: readonly StageEventJson[]; poses: readonly PoseChange[]; aspect: string }>;

// The world the camera moves, without the background and the effects: the props behind, the characters, the props in front.
function World({ run, frame }: Readonly<{ run: StageRun; frame: number }>) {
  const props = {
    scene: run.scene, aspect: AspectRatio.of(run.aspect), language: Language.PORTUGUESE, progress: 0, camera: { frame, frames: 1 }, cast: run.cast,
    stateOf: (id: string) => previewState(id, {}, Frame.of(frame)), stage: { base: run.scene, events: run.events, poses: run.poses, frame },
  };
  const stage = useStageWorld(props);
  return (
    <>
      <PropsLayer {...stage.props} layer="behind" />
      <CharactersInScene {...stage.characters} />
      <PropsLayer {...stage.props} layer="front" />
    </>
  );
}

/** The stage's world drawn at `frame`, as static markup (the SVG of every character and prop). */
export const stageMarkup = (run: StageRun, frame: number): string => renderToStaticMarkup(<World run={run} frame={frame} />);
