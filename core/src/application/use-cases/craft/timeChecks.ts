import { estimatedPartSeconds } from '../../../domain/episode/partSeconds.ts';
import { finding, noData, type BuiltTimeline, type CraftContext, type CraftFinding } from './craftContext.ts';

const PART_SECONDS = { least: 60, most: 90 };
const HELD_SECONDS = 15;

type Estimate = Readonly<{ number: number; from: string; seconds: number }>;

/** Each part of the episode, estimated before the voices (the words at the language pace and the pauses): 60 to 90 s. */
export function partSecondsCheck(context: CraftContext): CraftFinding {
  const { project } = context;
  const episode = project.episode();
  if (episode === undefined || episode.parts().length === 0) return noData('part-seconds', 'o projeto não tem partes (episode.json)');
  const lines = project.script().lines().each();
  const estimates: Estimate[] = episode.parts().map((part, index) => {
    const ids = new Set(episode.lineIdsOf(part));
    return { number: index + 1, from: part.from, seconds: Math.round(estimatedPartSeconds(project, lines.filter((line) => ids.has(line.id())))) };
  });
  const off = estimates.filter(({ seconds }) => seconds < PART_SECONDS.least || seconds > PART_SECONDS.most);
  const listed = off.map(({ number, seconds }) => `parte ${number}: ~${seconds} s`).join('; ');
  return finding('part-seconds', off.map(({ from }) => from), off.length === 0 ? `${estimates.length} parte(s) entre 60 e 90 s` : `${listed} (alvo: 60 a 90 s)`);
}

type Held = Readonly<{ line: string; seconds: number }>;

// The line on screen when a shot starts: the last line that started at or before it.
const lineAt = (built: BuiltTimeline, frame: number) => built.segments.filter(({ start }) => start <= frame).at(-1)?.lineId ?? '';

function heldShots(built: BuiltTimeline): Held[] {
  const shots = built.shots ?? [];
  return shots.flatMap((shot, index) => {
    const seconds = ((shots[index + 1]?.from ?? built.totalFrames) - shot.from) / built.fps;
    return seconds > HELD_SECONDS ? [{ line: lineAt(built, shot.from), seconds: Math.round(seconds) }] : [];
  });
}

/** With the timeline of `gizzy build`: shots held longer than ~15 s, by the line each starts on. */
export function heldShotsCheck(context: CraftContext): CraftFinding {
  const built = context.built;
  if (built === undefined) return noData('held-shots', 'rode gizzy build para medir os planos (output/props.json)');
  if (built.shots === undefined) return noData('held-shots', 'o vídeo não corta (ritmo sem cortes): cada cena é um plano só');
  const held = heldShots(built);
  const listed = held.map(({ line, seconds }) => `${seconds} s na fala ${line}`).join(', ');
  return finding('held-shots', held.map(({ line }) => line), held.length === 0 ? `nenhum plano acima de ${HELD_SECONDS} s` : `plano(s) parado(s) demais: ${listed}`);
}
