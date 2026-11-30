import type { PartView } from '../../../application/use-cases/episode/EpisodeStatus.ts';
import type { EpisodeRender, EpisodeTarget } from '../../../application/use-cases/episode/RenderEpisode.ts';
import type { AiOverrides } from '../composition/aiOverrides.ts';
import type { ScriptEstimate, ScriptUsage } from '../../../application/use-cases/script/GenerateScript.ts';
import type { TextProviderName } from '../../../domain/ai/TextProviderName.ts';

/** What to ask the AI: the next part (with the audience's suggestions, as data) or the episode's blocks; with which provider. */
export type ReviseRequest = Readonly<{ kind: 'part' | 'blocks'; folder: string; provider?: TextProviderName; suggestions?: string }>;
/** What a revision saved: the script's lines, the episode's parts, the repair rounds and the AI usage. */
export type Revised = Readonly<{ lines: number; parts: number; repairs: number; usage: ScriptUsage }>;
/** A revision ready to run: the model, its cost estimate and the run (which saves script.json and episode.json). */
export type Reviser = Readonly<{
  provider: TextProviderName; model: string; estimate(): Promise<ScriptEstimate>;
  run(): Promise<Revised>;
}>;

/** What the composition gives the command (injected in the tests): the use cases of the episode, bound to the real folder. */
export type EpisodeComposition = Readonly<{
  episodeStatusOf(folder: string): Promise<readonly PartView[]>;
  publishPart(folder: string, number: number): Promise<PartView>;
  renderEpisode(folder: string, target: EpisodeTarget, options?: { onProgress?: (fraction: number) => void; force?: boolean }): Promise<EpisodeRender>;
  revise(request: ReviseRequest, overrides: AiOverrides): Promise<Reviser>;
}>;
/** `composition` loads on demand; `confirm` asks the person (yes/no) and `read` gives the text of a file. */
export type EpisodeDependencies = Readonly<{
  composition?: () => Promise<EpisodeComposition>;
  confirm?: (question: string) => Promise<boolean>;
  read?: (path: string) => Promise<string>;
}>;
export type Values = Readonly<{ force?: boolean; yes?: boolean; provider?: string; suggestions?: string }>;
/** What an action gets: the folder, the extra arguments, the options, and what it may call. */
export type Call = Readonly<{ folder: string; rest: readonly string[]; values: Values; overrides: AiOverrides; deps: Required<EpisodeDependencies> }>;

export const USAGE = `uso: gizzy episode status <pasta>
       gizzy episode publish <pasta> <n>
       gizzy episode part <pasta> <n>           (corte 9:16 da parte n → output/video-part-<n>.mp4)
       gizzy episode full <pasta>               (episódio completo 16:9 → output/video-episode.mp4)
       gizzy episode next <pasta> --suggestions=<arquivo.txt> [--provider=…] [--yes]
       gizzy episode blocks <pasta> [--provider=…] [--yes]`;
