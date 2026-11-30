import { useState, type ComponentProps, type FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BackgroundSource } from '../../../domain/scenario/BackgroundSource.ts';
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
import { ContactSounds } from './stage/ContactSounds.tsx';
import { LightsView } from './stage/LightsView.tsx';
import { GlowLayer, PropsLayer, type PropsLayerProps } from './stage/PropsLayer.tsx';
import { useStageWorld } from './stage/useStageWorld.ts';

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

type WorldProps = Readonly<{
  effects: Omit<ComponentProps<typeof EffectsView>, 'layer'>; characters: ComponentProps<typeof CharactersInScene>; props: Omit<PropsLayerProps, 'layer'>;
}>;

// What the camera moves, back to front: the effects behind the characters, the props behind them, the characters and
// the animals by their feet (each with what it holds), the props in front, and the effects in front of them all; the
// pops of the run's high-fives play with them.
const World: FC<WorldProps> = ({ effects, characters, props }) => (
  <>
    <EffectsView {...effects} layer="behindCharacters" />
    <PropsLayer {...props} layer="behind" />
    <CharactersInScene {...characters} />
    <PropsLayer {...props} layer="front" />
    <EffectsView {...effects} layer="world" />
    <ContactSounds pops={props.view.pops} />
  </>
);

// The night colour over the whole frame, then the glow of the lit lamps and screens over it, where the camera has them.
const StageLights: FC<Readonly<{ framing: ComponentProps<typeof CameraPlane>['framing']; props: WorldProps['props'] }>> = ({ framing, props }) => (
  <>
    <LightsView darkness={props.view.darkness} />
    <CameraPlane framing={framing}>
      <GlowLayer {...props} />
    </CameraPlane>
  </>
);

/**
 * The scenario scene, back to front as `SCENARIO_LAYERS` lists it: background (back and middle layers with parallax,
 * leaning in the wind), the world moved by the camera (effects, props, characters and animals), the background's front
 * layer, the stage lights with the glow of lit lamps and screens over them, screen effects, then the HUD and the big
 * text, which stay still.
 */
export const ScenarioView: FC<SceneProps<ScenarioScene>> = (props) => {
  const { scene, aspect, camera: clock, motion } = props;
  const { choice, onImageError } = useBackgroundChoice(scene.background);
  const stage = useStageWorld(props);
  const camera = SceneCamera.of(scene.camera, { spots: stage.spots, aspect }, motion).framingAt(clock);
  const background = { choice, camera, aspect, onImageError, sway: stage.sway };
  const effects = { effects: scene.effects ?? [], aspect, frame: Frame.of(useCurrentFrame()) };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#120b07' }}>
      <BackgroundView {...background} part="behind" />
      <CameraPlane framing={camera}>
        <World effects={effects} characters={stage.characters} props={stage.props} />
      </CameraPlane>
      <BackgroundView {...background} part="front" />
      <StageLights framing={camera} props={stage.props} />
      <EffectsView {...effects} layer="screen" />
      <Overlays scene={scene} aspect={aspect} frame={effects.frame} />
    </AbsoluteFill>
  );
};
