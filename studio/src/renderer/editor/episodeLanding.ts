// After a part or the blocks land (or that step is undone or redone): their episode.json is written. Core checks it
// against the SAVED script, so the script is saved first (the autosave would only save it a moment later); then the
// project is checked again, as the check of that script save still saw the episode before. On undo that check fails
// (the old episode.json names the lines the undo took out), but the script is written before it is checked: the
// episode goes on, and core's episode check says whether the script really is there.
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { EditorReport, ScriptJson } from '../../shared/script.ts';

export type EpisodeSaves = Readonly<{
  script: Pick<GizzyApi['script'], 'save' | 'check'>;
  episode: Pick<GizzyApi['episode'], 'save'>;
}>;
/**
 * A script and the episode that goes with it (none for the kinds that write no episode); without the script, only the
 * episode is written (the script on disk is the autosave's, newer).
 */
export type LandedEpisode = Readonly<{ script?: ScriptJson; episode?: unknown }>;
/** `failure`: why the episode was not saved, in one line; `report`: the check made after it was. */
export type EpisodeSaved = Readonly<{ failure: string | null; report: EditorReport | null }>;

const NOTHING: EpisodeSaved = { failure: null, report: null };
const failed = (failure: string): EpisodeSaved => ({ failure, report: null });

/** Saves the script, then its episode, then checks the project again. */
export async function savedEpisode(api: EpisodeSaves, folder: string, landed: LandedEpisode): Promise<EpisodeSaved> {
  if (landed.episode === undefined) return NOTHING;
  if (landed.script) await api.script.save(folder, landed.script);
  const episode = await api.episode.save(folder, landed.episode);
  if (!episode.ok) return failed([episode.failure.message, ...episode.failure.details].join(' '));
  const report = await api.script.check(folder);
  return { failure: null, report: report.ok ? report.value : null };
}
