import { useState, type ComponentProps, type FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BackgroundSource } from '../../../domain/scenario/BackgroundSource.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import { SceneCamera } from '../../../domain/scenario/SceneCamera.ts';
import type { Background, ScenarioScene } from '../../../domain/script/Scene.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { Frame } from '../../../domain/values/Time.ts';
import type { SceneProps } from '../SceneRegistry.ts';
import { BackgroundView } from './BackgroundView.tsx';
import { BigTextView } from './BigTextView.tsx';
import { CameraPlane } from './CameraPlane.tsx';
import { CharactersInScene } from './CharactersInScene.tsx';
import { EffectsView } from './EffectsView.tsx';
import { HudView } from './HudView.tsx';

// An image that fails to load turns the background into the vector fallback on the next render.
function useBackgroundChoice(background: Background) {
  const [imageFailed, setImageFailed] = useState(false);
  return { choice: BackgroundSource.for(background, { imageFailed }), onImageError: () => setImageFailed(true) };
}

// The HUD and the big text stay on the glass: the camera does not move them.
const Overlays: FC<Readonly<{ scene: ScenarioScene; aspect: AspectRatio; frame: Frame }>> = ({ scene, aspect, frame }) => {
  const { highlight } = scene;
  return (
    <>
      {scene.hud && <HudView hud={scene.hud} aspect={aspect} />}
      {highlight && <BigTextView scene={{ ...scene, highlight }} aspect={aspect} frame={frame} />}
    </>
  );
};

type WorldProps = Readonly<{ effects: Omit<ComponentProps<typeof EffectsView>, 'layer'>; characters: ComponentProps<typeof CharactersInScene> }>;

// What the camera moves: the effects behind the characters, the characters, and the effects in front of them.
const World: FC<WorldProps> = ({ effects, characters }) => (
  <>
    <EffectsView {...effects} layer="behindCharacters" />
    <CharactersInScene {...characters} />
    <EffectsView {...effects} layer="world" />
  </>
);

/**
 * The scenario scene, back to front as `SCENARIO_LAYERS` lists it: background (back and middle layers with parallax),
 * the effects behind the characters, the characters and the world effects moved by the camera, the background's front
 * layer, screen effects, then the HUD and the big text, which stay still.
 */
export const ScenarioView: FC<SceneProps<ScenarioScene>> = ({ scene, aspect, camera: clock, motion, cast, stateOf }) => {
  const frame = Frame.of(useCurrentFrame());
  const { choice, onImageError } = useBackgroundChoice(scene.background);
  const spots = Placement.for(scene.characters, aspect);
  const camera = SceneCamera.of(scene.camera, { spots, aspect }, motion).framingAt(clock);
  const background = { choice, camera, aspect, onImageError };
  const effects = { effects: scene.effects ?? [], aspect, frame };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#120b07' }}>
      <BackgroundView {...background} part="behind" />
      <CameraPlane framing={camera}>
        <World effects={effects} characters={{ spots, cast, stateOf }} />
      </CameraPlane>
      <BackgroundView {...background} part="front" />
      <EffectsView {...effects} layer="screen" />
      <Overlays scene={scene} aspect={aspect} frame={frame} />
    </AbsoluteFill>
  );
};
