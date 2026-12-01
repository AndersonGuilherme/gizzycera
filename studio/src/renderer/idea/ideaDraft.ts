import type { Aspect } from '../../shared/contract.ts';
import { IDEA_LIMITS, type Audience, type Format, type IdeaFields, type VideoLanguage } from '../../shared/projects.ts';
import type { EpisodeMode } from '../../shared/series.ts';

/** The wizard's form: the idea fields as typed, the chosen ready characters and scenes. */
export type IdeaDraft = Readonly<{
  format: Format;
  aspect: Aspect;
  targetSeconds: number;
  theme: string;
  audience: string;
  tone: string;
  language: VideoLanguage;
  cast: readonly string[];
  scenes: readonly string[];
  /** Who watches (project.json `audience`): general by default; kids also starts with gentle motion. */
  viewers: Audience;
  /** The id of the series the project belongs to; none: a video on its own. */
  series?: string;
  /** How a story of a series is made: the whole script first (the default) or part by part. */
  episodeMode: EpisodeMode;
  /** The fields the person chose (a series fills only the others). */
  chosen: readonly ChosenField[];
}>;

/** The fields a series fills when the person has not chosen them. */
export type ChosenField = 'viewers' | 'cast';

export type DraftField = 'theme' | 'audience' | 'tone' | 'targetSeconds' | 'cast';

/** A lesson has at most two presenters (core refuses more). */
export const LESSON_PRESENTERS = 2;

export const emptyDraft = (language: VideoLanguage): IdeaDraft => ({
  format: 'story', aspect: '9:16', targetSeconds: 60, theme: '', audience: '', tone: '', language, cast: [], scenes: [], viewers: 'general',
  episodeMode: 'whole', chosen: [],
});

/** The id added to the list, or taken out when it is there. */
export const toggled = (list: readonly string[], id: string): readonly string[] => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

const blank = (text: string) => text.trim() === '';
const RULES: Readonly<Record<DraftField, (draft: IdeaDraft) => boolean>> = {
  theme: (draft) => blank(draft.theme) || draft.theme.length > IDEA_LIMITS.theme,
  audience: (draft) => blank(draft.audience) || draft.audience.length > IDEA_LIMITS.short,
  tone: (draft) => blank(draft.tone) || draft.tone.length > IDEA_LIMITS.short,
  targetSeconds: (draft) => !Number.isInteger(draft.targetSeconds) || draft.targetSeconds < IDEA_LIMITS.seconds.min || draft.targetSeconds > IDEA_LIMITS.seconds.max,
  cast: (draft) => draft.format === 'lesson' && draft.cast.length > LESSON_PRESENTERS,
};

/** The fields still missing or out of bounds (the buttons stay off until there are none). */
export function draftProblems(draft: IdeaDraft): readonly DraftField[] {
  return (Object.keys(RULES) as DraftField[]).filter((field) => RULES[field](draft));
}

// A project of a series names it; a story of a series is also an episode, in the mode chosen.
function seriesFields({ series, format, episodeMode }: IdeaDraft): Pick<IdeaFields, 'series' | 'episode'> {
  if (series === undefined) return {};
  return format === 'story' ? { series, episode: { mode: episodeMode } } : { series };
}

/** The idea to send: texts trimmed, the empty lists left out (then the AI chooses), the series and its episode. */
export function ideaOf(draft: IdeaDraft): IdeaFields {
  const { cast, scenes, theme, audience, tone, format, aspect, targetSeconds, language, viewers } = draft;
  const lists = { ...(cast.length > 0 ? { cast } : {}), ...(scenes.length > 0 ? { scenes } : {}) };
  const trimmed = { theme: theme.trim(), audience: audience.trim(), tone: tone.trim() };
  return { format, aspect, targetSeconds, ...trimmed, language, viewers, ...lists, ...seriesFields(draft) };
}
