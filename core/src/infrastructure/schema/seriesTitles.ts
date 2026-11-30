import type { Series, SeriesLook } from '../../domain/series/Series.ts';
import { DEFAULT_LOOK } from '../../domain/series/Series.ts';
import type { ScriptJson } from './scriptSchema.ts';

type LineJson = ScriptJson['lines'][number];
type Fallback = Readonly<{ name: string; look: SeriesLook; cast: readonly string[] }>;
type TitleScene = Extract<NonNullable<LineJson['scene']>, { type: 'series-title' }>;

const MOST_NAME_CHARACTERS = 60;

const titleOf = (line: LineJson): TitleScene | undefined => (line.scene?.type === 'series-title' ? line.scene : undefined);

// A card with a backdrop and no cast gets the series' cast; a flat card has no one to draw.
const needsCast = (scene: TitleScene, fallback: Fallback): boolean => scene.background !== undefined && scene.cast === undefined && fallback.cast.length > 0;

const needsFilling = (scene: TitleScene, fallback: Fallback): boolean => scene.name === undefined || scene.look === undefined || needsCast(scene, fallback);

function filled(scene: TitleScene, fallback: Fallback): TitleScene {
  const cast = needsCast(scene, fallback) ? { cast: fallback.cast } : {};
  return { ...scene, ...cast, name: scene.name ?? fallback.name, look: scene.look ?? fallback.look };
}

const MOST_ON_THE_CARD = 3;

function fallbackOf(series: Series | undefined, title: string): Fallback {
  const name = (series?.name() ?? title).slice(0, MOST_NAME_CHARACTERS);
  if (!series) return { name, look: DEFAULT_LOOK, cast: [] };
  return { name, look: series.look(), cast: series.defaultCast().slice(0, MOST_ON_THE_CARD) };
}

function pending(line: LineJson, fallback: Fallback): boolean {
  const scene = titleOf(line);
  return scene !== undefined && needsFilling(scene, fallback);
}

/** Every title card without a name or look gets the series' (or the project title and the default look); the same script when none needs it. */
export function withSeriesTitles(script: ScriptJson, series: Series | undefined, title: string): ScriptJson {
  const fallback = fallbackOf(series, title);
  if (!script.lines.some((line) => pending(line, fallback))) return script;
  const fill = (line: LineJson): LineJson => (pending(line, fallback) ? { ...line, scene: filled(titleOf(line)!, fallback) } : line);
  return { ...script, lines: script.lines.map(fill) };
}
