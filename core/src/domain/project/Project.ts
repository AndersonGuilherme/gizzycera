import type { Cast } from '../cast/Cast.ts';
import type { Script } from '../script/Script.ts';
import type { Language } from '../values/Language.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { Lexicon } from '../speech/Lexicon.ts';
import type { ImageProviderName } from '../ai/ImageProviderName.ts';
import { DEFAULT_IMAGE_STYLE, type ImageStyle } from '../scenario/ImageStyle.ts';
import { captionCaseOf, type CaptionCase } from '../caption/CaptionCase.ts';
import { motionModeOf, type MotionMode } from '../camera/MotionMode.ts';
import type { Audience } from './Audience.ts';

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

export { VOICE_PROVIDERS, VOICE_MODELS, type VoiceProviderName, type ProjectVoice } from './ProjectVoice.ts';
import type { ProjectVoice } from './ProjectVoice.ts';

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
  voice: ProjectVoice;
  /** Optional: the style of the AI-generated scenarios (without it, `DEFAULT_IMAGE_STYLE`). */
  style?: ImageStyle;
  /** Optional: the image AI of the project (without it, the CLI picks one). */
  imageProvider?: ImageProviderName;
}>;

/**
 * `warnings` are problems that do not prevent loading (for example, a missing scenario image); `lexicon` is the
 * pronunciation dictionary of the project voice service (none: the voice reads the text as it is).
 */
export type ProjectContent = Readonly<{ cast: Cast; script: Script; warnings: readonly string[]; lexicon?: Lexicon }>;

export class Project {
  readonly #profile: ProjectProfile;
  readonly #content: ProjectContent;

  private constructor(profile: ProjectProfile, content: ProjectContent) {
    this.#profile = profile;
    this.#content = content;
  }

  static of(profile: ProjectProfile, content: ProjectContent): Project {
    return new Project(profile, { ...content, warnings: [...content.warnings] });
  }

  title(): string {
    return this.#profile.title;
  }

  language(): Language {
    return this.#profile.language;
  }

  aspect(): AspectRatio {
    return this.#profile.aspect;
  }

  /** The same project seen in another aspect (the Studio's preview and render in the other shape); its files stay. */
  inAspect(aspect: AspectRatio): Project {
    if (aspect === this.#profile.aspect) return this;
    return new Project({ ...this.#profile, aspect }, this.#content);
  }

  format(): Format {
    return this.#profile.format;
  }

  brand(): string | undefined {
    return this.#profile.brand;
  }

  /** The resolved style (declared, or the default of the format). */
  captionStyle(): CaptionStyle {
    return captionStyleOf(this.#profile.format, this.#profile.captionStyle);
  }

  /** How word captions write their words (declared, or upper case). */
  captionCase(): CaptionCase {
    return captionCaseOf(this.#profile.captionCase);
  }

  /** Whether the video shows the lesson frame: on by default in a lesson, never in a story. */
  lessonFrame(): boolean {
    return this.#profile.format === 'lesson' && this.#profile.lessonFrame !== false;
  }

  /** How much the camera may move (declared, or standard). */
  motion(): MotionMode {
    return motionModeOf(this.#profile.motion);
  }

  /** Who watches, when declared. */
  audience(): Audience | undefined {
    return this.#profile.audience;
  }

  voice(): ProjectVoice {
    return this.#profile.voice;
  }

  /** The style of the generated scenarios: the declared one, or the default. */
  imageStyle(): ImageStyle {
    return this.#profile.style ?? DEFAULT_IMAGE_STYLE;
  }

  imageProvider(): ImageProviderName | undefined {
    return this.#profile.imageProvider;
  }

  cast(): Cast {
    return this.#content.cast;
  }

  script(): Script {
    return this.#content.script;
  }

  warnings(): readonly string[] {
    return this.#content.warnings;
  }

  lexicon(): Lexicon {
    return this.#content.lexicon ?? Lexicon.EMPTY;
  }
}
