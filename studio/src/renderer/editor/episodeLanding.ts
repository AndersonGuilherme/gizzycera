// After a part or the blocks land: their episode.json is written. Core checks it against the SAVED script, so the
// landed script is saved first (the autosave would only save it a moment later).
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { ScriptJson } from '../../shared/script.ts';

export type EpisodeSaves = Readonly<{
  script: Pick<GizzyApi['script'], 'save'>;
  episode: Pick<GizzyApi['episode'], 'save'>;
}>;
/** The script as it landed, and the AI's new episode (none for the other kinds). */
export type LandedEpisode = Readonly<{ script: ScriptJson; episode?: unknown }>;

/** Saves the landed script, then its episode: null when saved (or nothing to save), else why not, in one line. */
export async function savedEpisode(api: EpisodeSaves, folder: string, landed: LandedEpisode): Promise<string | null> {
  if (landed.episode === undefined) return null;
  const script = await api.script.save(folder, landed.script);
  if (!script.ok) return script.failure.message;
  const episode = await api.episode.save(folder, landed.episode);
  return episode.ok ? null : [episode.failure.message, ...episode.failure.details].join(' ');
}
