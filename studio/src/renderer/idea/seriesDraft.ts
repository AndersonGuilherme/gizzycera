// The wizard's draft and the series it picks: a series fills who watches and the cast, unless the person chose them.
import type { SeriesEntry } from '../../shared/series.ts';
import type { ChosenField, IdeaDraft } from './ideaDraft.ts';

const CHOSEN: readonly ChosenField[] = ['viewers', 'cast'];

/** The person's change to the draft: who watches and the cast, once changed, are theirs (a series leaves them). */
export function patched(draft: IdeaDraft, patch: Partial<IdeaDraft>): IdeaDraft {
  const touched = CHOSEN.filter((field) => field in patch && !draft.chosen.includes(field));
  return { ...draft, ...patch, chosen: [...draft.chosen, ...touched] };
}

// What a series (or none) gives the fields the person did not choose: its audience and its ready characters.
function seriesDefaults(entry: SeriesEntry | undefined, known: readonly string[]): Pick<IdeaDraft, ChosenField> {
  const cast = (entry?.series.cast ?? []).filter((id) => known.includes(id));
  return { viewers: entry?.series.audience ?? 'general', cast };
}

/**
 * The draft with the series picked (`undefined`: no series): its audience and default cast (only the ready characters
 * the wizard knows, `known`) fill who watches and the cast the person has not chosen.
 */
export function withSeries(draft: IdeaDraft, entry: SeriesEntry | undefined, known: readonly string[]): IdeaDraft {
  const defaults = seriesDefaults(entry, known);
  const free = Object.fromEntries(CHOSEN.filter((field) => !draft.chosen.includes(field)).map((field) => [field, defaults[field]]));
  return { ...draft, ...free, series: entry?.id };
}
