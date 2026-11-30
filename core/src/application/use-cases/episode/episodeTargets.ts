import { DomainError } from '../../../domain/DomainError.ts';
import { cutCards, type CutJson } from '../../../domain/episode/cutCards.ts';
import type { Block, Episode } from '../../../domain/episode/Episode.ts';
import { partCut } from '../../../domain/episode/PartCut.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { DEFAULT_LOOK } from '../../../domain/series/Series.ts';
import type { VideoProps } from '../../../domain/timeline/VideoProps.ts';
import { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';
import { partMusic } from '../timelineMusic.ts';

/** What to render of an episode: one part (a 9:16 cut) or the full episode (16:9, as it is). */
export type EpisodeTarget = Readonly<{ part: number }> | Readonly<{ full: true }>;

/** The project in the target's aspect, its episode and the music pack the build was given. */
export type Shaping = Readonly<{ project: Project; episode: Episode; library?: MusicLibrary }>;

/** How a target is rendered: its output variant, the aspect its timeline is built in and what it makes of that timeline. */
export type TargetPlan = Readonly<{ variant: string; aspect: AspectRatio; shape(full: VideoProps, input: Shaping): VideoProps }>;

const BLOCK_NAMES: Readonly<Record<Block, string>> = { hook: 'gancho', title: 'abertura', closing: 'fecho' };

// The cards of part `number`, drawn in the series look (the default look without a series).
function cutOf(project: Project, episode: Episode, number: number): CutJson {
  const closing = !episode.missingBlocks().includes('closing');
  const cards = cutCards({ number, last: number === episode.parts().length, closing, language: project.language() });
  return { ...cards, look: project.series()?.look() ?? DEFAULT_LOOK };
}

function partPlan(number: number, episode: Episode): TargetPlan {
  const lineIds = episode.lineIdsOf(episode.part(number));
  return {
    variant: `part-${number}`,
    aspect: AspectRatio.VERTICAL,
    shape: (full, { project, library }) => partCut(full, { lineIds, music: partMusic(project, full, library) }, cutOf(project, episode, number)),
  };
}

// The full episode is one render of the whole timeline: its bed and shots run across the part boundaries.
function fullPlan(episode: Episode): TargetPlan {
  const missing = episode.missingBlocks();
  if (missing.length > 0) throw new DomainError(`faltam blocos para a versão completa: ${missing.map((block) => BLOCK_NAMES[block]).join(', ')}`);
  return { variant: 'episode', aspect: AspectRatio.HORIZONTAL, shape: (full) => full };
}

/** The plan of a target, refusing a part that does not exist or a full episode with missing blocks. */
export function planOf(target: EpisodeTarget, episode: Episode): TargetPlan {
  return 'part' in target ? partPlan(target.part, episode) : fullPlan(episode);
}
