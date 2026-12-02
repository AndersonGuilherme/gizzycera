import { posix } from 'node:path';
import type { Series } from '../../domain/series/Series.ts';
import type { ProblemCollector } from './errorMessages.ts';
import type { LineJson, ScriptJson } from './scriptSchema.ts';

/** The project's series and its path (relative to the project folder, as project.json gives it). */
type SeriesAt = Readonly<{ series: Series | undefined; path: string | undefined }>;
type Found = Readonly<{ line: LineJson; index: number }>;

// A line that plays a clip of the series: a silence as long as the clip, with the clip's video (relative to the project).
function resolved({ line, index }: Found, { series, path }: SeriesAt, collector: ProblemCollector): LineJson {
  const name = line.performedBy?.clip;
  if (name === undefined) return line;
  const clip = series?.clip(name);
  if (clip === undefined || path === undefined) {
    collector.add({ file: 'script.json', path: `lines[${index}].performedBy.clip`, message: `a série não tem o clipe "${name}" (veja "clips" no arquivo da série)` });
    return line;
  }
  const video = posix.normalize(posix.join(posix.dirname(path.replaceAll('\\', '/')), clip.video));
  // The video rides along with the line to the domain (the file schema has no place for it: the load fills it in).
  const performedBy = { clip: name, silence: clip.seconds, video };
  return { ...line, performedBy };
}

/** Every line that plays a series clip (`performedBy.clip`), resolved from the series; the same script when none does. */
export function withSeriesClips(script: ScriptJson, at: SeriesAt, collector: ProblemCollector): ScriptJson {
  if (!script.lines.some((line) => line.performedBy?.clip !== undefined)) return script;
  return { ...script, lines: script.lines.map((line, index) => resolved({ line, index }, at, collector)) };
}
