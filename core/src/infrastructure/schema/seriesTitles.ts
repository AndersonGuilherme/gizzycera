import type { ScriptJson } from '../../infrastructure/schema/scriptSchema.ts';
import { DEFAULT_LOOK, type Series } from '../../domain/series/Series.ts';

type LineJson = ScriptJson['lines'][number];
type Fallback = Readonly<{ name: string; look: NonNullable<ReturnType<Series['look']>> }>;

const needsFilling = (line: LineJson): boolean => {
  const { scene } = line;
  return scene?.type === 'series-title' && (scene.name === undefined || scene.look === undefined);
};

function filled(line: LineJson, fallback: Fallback): LineJson {
  const { scene } = line;
  if (scene?.type !== 'series-title' || !needsFilling(line)) return line;
  return { ...line, scene: { ...scene, name: scene.name ?? fallback.name, look: scene.look ?? fallback.look } };
}

/** Every title card without a name or look gets the series' (or the project title and the default look); the same script when none needs it. */
export function withSeriesTitles(script: ScriptJson, series: Series | undefined, title: string): ScriptJson {
  if (!script.lines.some(needsFilling)) return script;
  const fallback = { name: series?.name() ?? title, look: series?.look() ?? DEFAULT_LOOK };
  return { ...script, lines: script.lines.map((line) => filled(line, fallback)) };
}
