import type { EpisodeSaves } from '../../src/renderer/editor/episodeLanding.ts';
import type { Result } from '../../src/shared/contract.ts';
import type { EditorReport } from '../../src/shared/script.ts';

const STALE: EditorReport = { errors: [], warnings: [{ line: 1, field: null, message: '1 fala(s) fora das partes e dos blocos' }], stages: [] };
export const FRESH: EditorReport = { errors: [], warnings: [], stages: [] };

/**
 * A window API that records its calls: the script's save answers the check made before episode.json changed (or, with
 * `scriptAnswer`, the load error a stale episode.json gives a script it no longer matches).
 */
export function fakeApi(episodeAnswer: Result<true> = { ok: true, value: true }, scriptAnswer: Result<EditorReport> = { ok: true, value: STALE }) {
  const calls: string[] = [];
  const saved: unknown[] = [];
  const api: EpisodeSaves = {
    script: {
      save: async (folder, script) => (calls.push(`script.save ${folder} ${script.lines.length}`), scriptAnswer),
      check: async (folder) => (calls.push(`script.check ${folder}`), { ok: true, value: FRESH }),
    },
    episode: { save: async (folder, episode) => (calls.push(`episode.save ${folder}`), saved.push(episode), episodeAnswer) },
  };
  return { api, calls, saved };
}

