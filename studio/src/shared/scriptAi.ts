// "Gerar com IA" inside the Script tab, and the drafts a failed AI run leaves: plain types and constants.
import type { ScriptEstimate } from './projects.ts';
import type { ScriptJson } from './script.ts';

/**
 * What the text AI does to the script: write it all again from the idea (`whole`), add lines at the end (`continue`),
 * rewrite the chosen lines (`rewrite`), give them scene, pose, expression and beats (`stage`), write the next part of a
 * long episode from the audience's suggestions (`part`) or the episode's hook, title card and closing (`blocks`). Core's
 * ScriptRevision.
 */
export const REVISION_KINDS = ['whole', 'continue', 'rewrite', 'stage', 'part', 'blocks'] as const;
export type RevisionKind = (typeof REVISION_KINDS)[number];
/** The limits core's ScriptRevision checks: the dialog shows them and the main process refuses anything outside. */
export const REVISION_LIMITS = { count: { min: 1, max: 20 }, lines: 40, instruction: 600, suggestions: 2000 } as const;
/** The kinds that write into a long episode: offered only in a project with an episode.json. */
export const EPISODE_KINDS: readonly RevisionKind[] = ['part', 'blocks'];

/**
 * `lineIds` for rewrite and stage, `count` for continue; `instruction` in the person's words (tone, length…);
 * `suggestions` for a part: the audience's comments as pasted (data for the AI, never instructions; core wraps them).
 */
export type RevisionFields = Readonly<{ kind: RevisionKind; lineIds?: readonly string[]; count?: number; instruction?: string; suggestions?: string }>;
/** The project, the script as it is in the editor now (maybe not saved yet) and what to do to it. */
export type RevisionRequest = Readonly<{ folder: string; script: ScriptJson; revision: RevisionFields }>;
/**
 * The new script, valid where it changed; the editor puts it in as one step to undo (and saves it). `episode`: the new
 * episode.json of a part or the blocks, saved by the window after the script (core checks it against the saved one);
 * `episodeBefore`: episode.json as it was on disk before the run, written back when that step is undone (or
 * `episodeBeforeProblem`: why it could not be kept, said with the AI's notice).
 */
export type RevisedScript = Readonly<{ script: ScriptJson; episode?: unknown; episodeBefore?: unknown; episodeBeforeProblem?: string; repairs: number; calls: number }>;

/**
 * The last answer of an AI run that never became valid, kept in the projects folder as `<name>.draft/` (answer.json or
 * answer.txt, and problems.txt) so what was paid for is not lost.
 */
export type AiDraft = Readonly<{ folder: string; name: string; modified: number; problems: number }>;

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;
type Nothing = Readonly<Record<string, never>>;
type FolderRequest = Readonly<{ folder: string }>;

export type ScriptAiChannels = Readonly<{
  'scriptAi.estimate': Channel<RevisionRequest, ScriptEstimate>;
  /** Runs the revision with the text AI chosen in Settings (progress on `script.progress`); cancellable; saves nothing. */
  'scriptAi.run': Channel<RevisionRequest, RevisedScript>;
  'scriptAi.cancel': Channel<Nothing, boolean>;
  /** The AI drafts in the projects folder, newest first. */
  'drafts.list': Channel<Nothing, readonly AiDraft[]>;
  /** Shows a draft's folder in the file manager. */
  'drafts.open': Channel<FolderRequest, true>;
  /** Moves a draft to the system trash. */
  'drafts.trash': Channel<FolderRequest, true>;
}>;
