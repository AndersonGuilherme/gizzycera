import type { Episode } from '../../../domain/episode/Episode.ts';
import type { Block } from '../../../domain/episode/episodeTypes.ts';
import { linesFingerprint } from '../../../domain/episode/partFingerprint.ts';
import { estimatedPartSeconds, measuredPartSeconds } from '../../../domain/episode/partSeconds.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import type { VoiceSeconds } from '../episode/voiceSeconds.ts';

const MAX_PART_SECONDS = 90;
const BLOCK_NAMES: Readonly<Record<Block, string>> = { hook: 'gancho', title: 'abertura com o nome da série', closing: 'fecho com uma pergunta' };

const linesOf = (project: Project, ids: readonly string[]): Line[] => {
  const wanted = new Set(ids);
  return project.script().lines().each().filter((line) => wanted.has(line.id()));
};

// Runs the check over the episode of the project, if it has one.
const forEpisode = (check: (project: Project, episode: Episode) => Problem[]): ProjectRule => (project) => {
  const episode = project.episode();
  return episode === undefined ? [] : check(project, episode);
};

const opensScene = (project: Project, id: string) => linesOf(project, [id])[0]?.scene() !== undefined;

/** A part (and the hook) starts on a line that opens a scene, so the stage state it needs is not in lines the cut drops. */
export const partStartRule: ProjectRule = forEpisode((project, episode) => {
  const parts = episode.parts().flatMap((part, index) => (opensScene(project, part.from)
    ? []
    : [{ line: part.from, message: `a parte ${index + 1} começa na fala ${part.from}, que não abre cena: comece cada parte com uma "scene"` }]));
  const hook = episode.toJson().blocks?.hook;
  const hookProblem = hook === undefined || opensScene(project, hook.from) ? [] : [{ line: hook.from, message: `o gancho começa na fala ${hook.from}, que não abre cena` }];
  return [...hookProblem, ...parts];
});

// The part's seconds: measured when every line has a recorded voice, else estimated (`measured` says which).
function partSeconds(project: Project, lines: readonly Line[], voices: VoiceSeconds | undefined): Readonly<{ seconds: number; measured: boolean }> {
  const durations = voices ? lines.map((line) => voices(line.id())) : [];
  const known = voices !== undefined && durations.every((seconds) => seconds !== undefined);
  if (!known) return { seconds: Math.round(estimatedPartSeconds(project, lines)), measured: false };
  return { seconds: Math.round(measuredPartSeconds(project, lines, durations as number[])), measured: true };
}

/** A part longer than 90 s is too long for a short: by its recorded voices when it has them all (`voices`), else by its estimate. */
export const partLengthRuleWith = (voices?: VoiceSeconds): ProjectRule => forEpisode((project, episode) => episode.parts().flatMap((part, index) => {
  const { seconds, measured } = partSeconds(project, linesOf(project, episode.lineIdsOf(part)), voices);
  const message = `parte ${index + 1}: ~${seconds} s${measured ? ' medidos' : ''}; o alvo de uma parte é de 60 a 90 s (divida-a)`;
  return seconds > MAX_PART_SECONDS ? [{ line: part.from, message }] : [];
}));

/** A part longer than 90 s, by its estimate. */
export const partLengthRule: ProjectRule = partLengthRuleWith();

/** A published part whose lines are no longer the ones it was published with. */
export const partChangedRule: ProjectRule = forEpisode((project, episode) => episode.parts().flatMap((part, index) => {
  const changed = part.published !== undefined && linesFingerprint(project, linesOf(project, episode.lineIdsOf(part))) !== part.published.lines;
  return changed ? [{ line: part.from, message: `parte ${index + 1} mudou depois de publicada: publique de novo ou desfaça a mudança` }] : [];
}));

/** The full YouTube version needs the hook, the title and the closing: asked once the episode is whole or its last part is published. */
export const episodeBlocksRule: ProjectRule = forEpisode((_project, episode) => {
  const last = episode.parts().at(-1);
  if (episode.mode() !== 'whole' && last?.status !== 'published') return [];
  return episode.missingBlocks().map((block) => ({ line: '', message: `o episódio não tem ${BLOCK_NAMES[block]}; a versão completa do YouTube precisa dele` }));
});

/** Lines in no part and no block show only in the full version. */
export const outsideLinesRule: ProjectRule = forEpisode((_project, episode) => {
  const outside = episode.outsideLines();
  if (outside.length === 0) return [];
  const message = `${outside.length} fala(s) fora das partes e dos blocos (de ${outside[0]} a ${outside.at(-1)}): ficam só na versão completa`;
  return [{ line: outside[0]!, message }];
});
