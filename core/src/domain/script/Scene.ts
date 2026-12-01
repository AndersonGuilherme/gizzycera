import type { Badge } from '../stage/ObjectLabel.ts';
import type { LessonScene } from './LessonScenes.ts';
import type { StoryScreen } from './StoryScreens.ts';
import type { SeriesTitleScene } from '../series/SeriesTitleScene.ts';
import type { ImageStyle } from '../scenario/ImageStyle.ts';
import type { ImageCropJson } from '../scenario/ImageCrop.ts';
import type { CrowdJson } from '../crowd/CrowdPresets.ts';
import type { ExtraInScene, PropInScene, StageLight, WindJson } from './StageElements.ts';
import type { Effect, Hud, CameraMoveJson, Point, BigText } from './SceneElements.ts';

export const NAMED_POSITIONS = ['left', 'center', 'right'] as const;
export const DIRECTIONS = ['front', 'left', 'right'] as const;

export type CharacterInScene = Readonly<{
  character: string;
  position: (typeof NAMED_POSITIONS)[number] | Point;
  scale?: number;
  direction?: (typeof DIRECTIONS)[number];
  /** A name badge on the chest (a short text); absent: none. */
  badge?: Badge;
}>;

/** Two characters in an interaction (a touch, a high-five, holding hands or a hug). */
export type Pair = readonly [string, string];

/** A scenario image to make with an image AI: what to show and, optionally, a style other than the project's. */
export type BackgroundRequest = Readonly<{ prompt: string; style?: ImageStyle }>;

export type Background = Readonly<{
  image?: string;
  vector?: string;
  colors?: Readonly<Record<string, string>>;
  /** Only on a scene (not on a beat): `gizzy images` makes the image and points `image` to it. */
  generate?: BackgroundRequest;
  /** The part of the image shown (the Studio's "recortar enquadramento"); the file itself is never changed. */
  crop?: ImageCropJson;
}>;

export type ScenarioScene = Readonly<{
  type: 'scenario';
  background: Background;
  characters: readonly CharacterInScene[];
  camera?: CameraMoveJson;
  effects?: readonly Effect[];
  hud?: Hud;
  highlight?: BigText;
  props?: readonly PropInScene[];
  extras?: readonly ExtraInScene[];
  lights?: StageLight;
  wind?: WindJson;
  /** The interacting pairs of the scene's line (9:16 stands them side by side): set from the line, never written by hand. */
  together?: readonly Pair[];
  /** A phone, a message or a news card over the scene, clear of the faces, the HUD and the caption. */
  screen?: StoryScreen;
  /** Background extras behind the cast (no voices, no names); a beat may change it, e.g. its mood. */
  crowd?: CrowdJson;
}>;

export type Scene = ScenarioScene | LessonScene | SeriesTitleScene;
