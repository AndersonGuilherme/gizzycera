import { useState, type ComponentProps, type FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Framing, type FramingData } from '../../../domain/camera/Framing.ts';
import { BackgroundSource } from '../../../domain/scenario/BackgroundSource.ts';
import { screenOptionsOf } from '../../../domain/scenario/ScreenLayout.ts';
import { SceneCamera } from '../../../domain/scenario/SceneCamera.ts';
import type { Spot } from '../../../domain/scenario/Placement.ts';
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
import { ScreenView } from './ScreenView.tsx';
import { ContactSounds } from './stage/ContactSounds.tsx';
import { CrowdOnStage, type CrowdOnStageProps } from './stage/LivingLayers.tsx';
import { LightsView } from './stage/LightsView.tsx';
import { GlowLayer, PropsLayer, type PropsLayerProps } from './stage/PropsLayer.tsx';
import { useStageWorld } from './stage/useStageWorld.ts';

// An image that fails to load turns the background into the vector fallback on the next render.
function useBackgroundChoice(background: Background) {
  const [imageFailed, setImageFailed] = useState(false);
  return { choice: BackgroundSource.for(background, { imageFailed }), onImageError: () => setImageFailed(true) };
}

// A shot other than the wide one already frames someone: a move aimed at a character is left out inside it.
const framesSomeone = (shot: FramingData | undefined): boolean => shot !== undefined && (shot.zoom !== 1 || shot.x !== 0 || shot.y !== 0);

// The scene's camera move, seen inside the planned shot when the video cuts.
function cameraOf(props: SceneProps<ScenarioScene>, spots: readonly Spot[]): Framing {
  const { scene, aspect, camera: clock, motion, shot } = props;
  const json = scene.camera?.target !== undefined && framesSomeone(shot) ? undefined : scene.camera;
  const move = SceneCamera.of(json, { spots, aspect }, motion).framingAt(clock);
  return shot ? move.inside(Framing.of(shot)) : move;
}

// The crowd of the scene now, kept clear of the run's HUDs and big texts, on the run's clock.
const crowdOf = (props: SceneProps<ScenarioScene>, frame: Frame): CrowdOnStageProps => {
  const { scene, aspect, stage, motion, crowdShift, crowdClear } = props;
  return { scene, base: stage?.base ?? scene, aspect, frame: frame.value(), motion, shift: crowdShift, keepClear: crowdClear };
};

// The HUD and the big text stay on the glass: the camera does not move them.
const Overlays: FC<Readonly<{ scene: ScenarioScene; aspect: AspectRatio; frame: Frame }>> = ({ scene, aspect, frame }) => {
  const { highlight } = scene;
  return (
    <>
      {scene.hud && <HudView hud={scene.hud} aspect={aspect} />}
      {scene.screen && <ScreenView screen={scene.screen} aspect={aspect} frame={frame.value()} options={screenOptionsOf(scene, aspect)} />}
      {highlight && <BigTextView scene={{ ...scene, highlight }} aspect={aspect} frame={frame} />}
    </>
  );
};

type WorldProps = Readonly<{
  effects: Omit<ComponentProps<typeof EffectsView>, 'layer'>; characters: ComponentProps<typeof CharactersInScene>; props: Omit<PropsLayerProps, 'layer'>;
  crowd: CrowdOnStageProps;
}>;

// What the camera moves, back to front: the effects behind the characters, the background crowd, the props behind
// them, the characters and the animals by their feet (each with what it holds), the props in front, and the effects in
// front of them all; the pops of the run's high-fives play with them.
const World: FC<WorldProps> = ({ effects, characters, props, crowd }) => (
  <>
    <EffectsView {...effects} layer="behindCharacters" />
    <CrowdOnStage {...crowd} />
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
  const { scene, aspect } = props;
  const { choice, onImageError } = useBackgroundChoice(scene.background);
  const stage = useStageWorld(props);
  const camera = cameraOf(props, stage.spots);
  const background = { choice, camera, aspect, onImageError, sway: stage.sway, underlay: framesSomeone(props.shot) };
  const effects = { effects: scene.effects ?? [], aspect, frame: Frame.of(useCurrentFrame()) };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#120b07' }}>
      <BackgroundView {...background} part="behind" />
      <CameraPlane framing={camera}>
        <World effects={effects} characters={stage.characters} props={stage.props} crowd={crowdOf(props, effects.frame)} />
      </CameraPlane>
      <BackgroundView {...background} part="front" />
      <StageLights framing={camera} props={stage.props} />
      <EffectsView {...effects} layer="screen" />
      <Overlays scene={scene} aspect={aspect} frame={effects.frame} />
    </AbsoluteFill>
  );
};
