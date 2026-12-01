import { renderToStaticMarkup } from 'react-dom/server';
import { Internals } from 'remotion';
import type { CameraClock } from '../../src/domain/camera/CameraPace.ts';
import type { FramingData } from '../../src/domain/camera/Framing.ts';
import type { ScenarioScene } from '../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { Frame } from '../../src/domain/values/Time.ts';
import { previewState } from '../../src/presentation/remotion/previewState.ts';
import type { CastMember } from '../../src/presentation/scenes/SceneRegistry.ts';
import { ScenarioView } from '../../src/presentation/scenes/scenario/ScenarioView.tsx';
import type { Drawing } from '../../src/domain/series/Series.ts';
import { DrawingStyle } from '../../src/presentation/drawing/crayon/DrawingStyle.tsx';

/** A scenario as it is on screen in one frame: its scene (with the beats up to then), the camera's clock, the frame, the shot (if any) and the drawing (absent: chalk). */
export type ScenarioOnScreen = Readonly<{ scene: ScenarioScene; cast: readonly CastMember[]; aspect: string; frame: number; camera: CameraClock; shot?: FramingData; drawing?: Drawing }>;

// Remotion's hooks (useCurrentFrame) outside a composition: allowed, on a timeline with no composition (frame 0).
const TIMELINE = { frame: {}, isPlaying: () => false, isInsideFreeze: false, audioAndVideoTags: { current: [] } };

function Scenario({ view }: Readonly<{ view: ScenarioOnScreen }>) {
  const { scene, cast, frame, camera, shot } = view;
  return (
    <ScenarioView
      scene={scene} aspect={AspectRatio.of(view.aspect)} language={Language.PORTUGUESE} progress={0} camera={camera} cast={cast}
      stateOf={(id: string) => previewState(id, {}, Frame.of(frame))} stage={{ base: scene, events: [], poses: [], frame }} shot={shot}
    />
  );
}

/** The whole scenario scene drawn in one frame, as static markup (background, camera planes, characters, overlays). */
export const scenarioMarkup = (view: ScenarioOnScreen): string =>
  renderToStaticMarkup(
    <Internals.CanUseRemotionHooksProvider>
      <Internals.TimelineContext.Provider value={TIMELINE}>
        <DrawingStyle.Provider value={view.drawing ?? 'chalk'}>
          <Scenario view={view} />
        </DrawingStyle.Provider>
      </Internals.TimelineContext.Provider>
    </Internals.CanUseRemotionHooksProvider>,
  );
