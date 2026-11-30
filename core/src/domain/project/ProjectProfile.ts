import type { Language } from '../values/Language.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { ImageProviderName } from '../ai/ImageProviderName.ts';
import type { ImageStyle } from '../scenario/ImageStyle.ts';
import type { CaptionCase } from '../caption/CaptionCase.ts';
import type { MotionMode } from '../camera/MotionMode.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import type { Pacing } from '../shot/Pacing.ts';
import type { Audience } from './Audience.ts';
import type { ProjectVoice } from './ProjectVoice.ts';

export const FORMATS = ['story', 'lesson'] as const;
export type Format = (typeof FORMATS)[number];

export const CAPTION_STYLES = ['words', 'blocks'] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

// Without a declared style: a story speaks word by word (as short story videos do), a lesson in blocks (as the motor).
const DEFAULT_CAPTION_STYLE: Readonly<Record<Format, CaptionStyle>> = { story: 'words', lesson: 'blocks' };

/** The caption style of a video: the declared one, or the default of its format. The `check` and the renderer both use it. */
export function captionStyleOf(format: Format, declared?: CaptionStyle): CaptionStyle {
  return declared ?? DEFAULT_CAPTION_STYLE[format];
}

export type ProjectProfile = Readonly<{
  title: string;
  format: Format;
  language: Language;
  aspect: AspectRatio;
  brand?: string;
  /** Optional: without it, `captionStyleOf` picks the default of the format. */
  captionStyle?: CaptionStyle;
  /** Optional: without it, word captions are in capitals. */
  captionCase?: CaptionCase;
  /** Optional: the lesson frame (title, chapter progress, name tags); a lesson shows it unless this is `false`. */
  lessonFrame?: boolean;
  /** Optional: how much the camera may move (without it, `standard`, already safe; `gentle` is calmer). */
  motion?: MotionMode;
  /** Optional: who watches (general or kids); it sets the speech pace target, and later the cut pace and music level. Without it, today's behaviour. */
  audience?: Audience;
  /** Optional: how often the video cuts between shots; without it, the audience's default (`calm` without an audience). */
  pacing?: Pacing;
  /** Optional: the music bed of the whole video (`false`: none); without it, the audience's default track, or none without an audience. */
  music?: MusicChoice;
  /** Optional: path (relative to the project folder, at most one `../`) of the `series.json` its episodes share. */
  series?: string;
  voice: ProjectVoice;
  /** Optional: the style of the AI-generated scenarios (without it, `DEFAULT_IMAGE_STYLE`). */
  style?: ImageStyle;
  /** Optional: the image AI of the project (without it, the CLI picks one). */
  imageProvider?: ImageProviderName;
}>;
