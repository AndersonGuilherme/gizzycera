import type { FC, ReactNode } from 'react';
import { Framing } from '../../../domain/camera/Framing.ts';
import type { VectorBackground } from '../../../domain/scenario/BackgroundSource.ts';
import type { Scene } from '../../../domain/script/Scene.ts';
import type { Effect } from '../../../domain/script/SceneElements.ts';
import { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { BackgroundView } from '../../scenes/scenario/BackgroundView.tsx';
import { ScenePreview } from '../ScenePreview.tsx';
import type { ScenePreviewProps } from '../previewScene.ts';
import { THUMB_HEIGHT } from './thumbSizes.tsx';

const WIDE = AspectRatio.of('16:9');
const SCALE = THUMB_HEIGHT / WIDE.height();
// The preview length: the still is taken near its end, the camera move almost done and the weather on screen.
export const SET_FRAMES = 60;
const ignoreImageError = () => undefined;

/**
 * A whole 1920 × 1080 frame shrunk into the 16:9 thumbnail; `zoom` (> 1) shows only its middle, bigger (thin rain and
 * snow would vanish at a fifth of their size).
 */
export const Shrunk: FC<Readonly<{ children: ReactNode; zoom?: number }>> = ({ children, zoom = 1 }) => {
  const shift = (side: number) => (side * SCALE * (1 - zoom)) / 2;
  const transform = `translate(${shift(WIDE.width())}px, ${shift(WIDE.height())}px) scale(${SCALE * zoom})`;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: WIDE.width(), height: WIDE.height(), overflow: 'hidden', transform, transformOrigin: '0 0' }}>
      {children}
    </div>
  );
};

/** A vector background in its default palette: every layer, no camera move, nobody in it. */
export const BackgroundThumb: FC<Readonly<{ look: Readonly<{ vector: VectorBackground }> }>> = ({ look }) => {
  const view = { choice: { kind: 'vector', vector: look.vector, colors: {} } as const, camera: Framing.neutral(), aspect: WIDE, onImageError: ignoreImageError };
  return (
    <Shrunk>
      <BackgroundView {...view} part="behind" />
      <BackgroundView {...view} part="front" />
    </Shrunk>
  );
};

const preview = (scene: Scene, rest: Partial<ScenePreviewProps> = {}): ScenePreviewProps =>
  ({ scene, aspect: '16:9', language: 'pt-BR', frames: SET_FRAMES, cast: [], states: {}, ...rest });

/** A ready scene as it opens a line (its background, colours, camera and effects; the presets have nobody in them). */
export const SceneThumb: FC<Readonly<{ look: Readonly<{ scene: Scene }> }>> = ({ look }) => (
  <Shrunk>
    <ScenePreview {...preview(look.scene)} />
  </Shrunk>
);

const GIZZY = { id: 'gizzy', rig: 'gizzy', parameters: {} };
const WEATHER: ReadonlySet<Effect['type']> = new Set(['rain', 'snow', 'particles']);
const WEATHER_ZOOM = 1.8;

/**
 * An effect at its default strength over a background it suits: the weather alone and seen from closer, the others
 * around a Gizzy in the middle (a vignette, a tint, a glow or a fire is about the whole frame and the people in it).
 */
export const EffectThumb: FC<Readonly<{ look: Readonly<{ effect: Effect['type']; vector: VectorBackground; color?: string; intensity?: number }> }>> = ({ look }) => {
  const weather = WEATHER.has(look.effect);
  const characters = weather ? [] : [{ character: 'gizzy', position: 'center' } as const];
  const scene: Scene = { type: 'scenario', background: { vector: look.vector }, characters, effects: [{ type: look.effect, color: look.color, intensity: look.intensity }] };
  return (
    <Shrunk zoom={weather ? WEATHER_ZOOM : 1}>
      <ScenePreview {...preview(scene, { cast: [GIZZY], states: { gizzy: { expression: 'happy' } } })} />
    </Shrunk>
  );
};
