import type { Episode } from '../episode/Episode.ts';
import type { Series } from '../series/Series.ts';
import type { Cast } from '../cast/Cast.ts';
import type { Script } from '../script/Script.ts';
import type { Language } from '../values/Language.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { Lexicon } from '../speech/Lexicon.ts';
import type { ImageProviderName } from '../ai/ImageProviderName.ts';
import { DEFAULT_IMAGE_STYLE, type ImageStyle } from '../scenario/ImageStyle.ts';
import { captionCaseOf, type CaptionCase } from '../caption/CaptionCase.ts';
import { motionModeOf, type MotionMode } from '../camera/MotionMode.ts';
import type { MusicChoice } from '../music/MusicSettings.ts';
import { pacingOf, type Pacing } from '../shot/Pacing.ts';
import type { Audience } from './Audience.ts';
import { captionStyleOf, type CaptionStyle, type Format, type ProjectProfile } from './ProjectProfile.ts';
import type { ProjectVoice } from './ProjectVoice.ts';

export { FORMATS, CAPTION_STYLES, captionStyleOf, type Format, type CaptionStyle, type ProjectProfile } from './ProjectProfile.ts';
export { VOICE_PROVIDERS, VOICE_MODELS, type VoiceProviderName, type ProjectVoice } from './ProjectVoice.ts';

/**
 * `warnings` are problems that do not prevent loading (for example, a missing scenario image); `lexicon` is the
 * pronunciation dictionary of the project voice service (none: the voice reads the text as it is); `absentFiles`: the
 * project files the script names that must be there and are not (an own music file).
 */
export type ProjectContent = Readonly<{ cast: Cast; script: Script; warnings: readonly string[]; lexicon?: Lexicon; absentFiles?: readonly string[]; episode?: Episode; series?: Series }>;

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

  /** How often the video cuts (declared, or the audience's default, or calm). */
  pacing(): Pacing {
    return pacingOf(this.#profile.pacing, this.#profile.audience);
  }

  /** The music bed set for the whole video, when declared (`false`: none). */
  music(): MusicChoice | undefined {
    return this.#profile.music;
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

  /** The files the script names that the project folder does not have (the load looked); `[]` when none. */
  absentFiles(): readonly string[] {
    return this.#content.absentFiles ?? [];
  }

  lexicon(): Lexicon {
    return this.#content.lexicon ?? Lexicon.EMPTY;
  }

  episode(): Episode | undefined {
    return this.#content.episode;
  }

  series(): Series | undefined {
    return this.#content.series;
  }
}
