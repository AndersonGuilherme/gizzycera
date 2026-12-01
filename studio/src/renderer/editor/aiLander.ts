// What happens when the AI's answer is accepted: the script lands as one step to undo, a line says what changed, the
// dialog closes, and the episode of a part or the blocks goes to be saved (with the one before it, for undo).
import type { ScriptJson } from '../../shared/script.ts';
import type { RevisedScript, RevisionRequest } from '../../shared/scriptAi.ts';
import { landedScript, landsWhole } from './aiLanding.ts';
import type { EpisodeStep } from './episodeUndo.ts';
import { appliedSummary } from './scriptAiChoice.ts';

/** What the notice says, the script the AI's step made (the notice goes once the person changes it), whether the
 * script changed while the AI worked, and `warning`: why undo of this step will not bring its episode back. */
export type AiApplied = ReturnType<typeof appliedSummary> & Readonly<{ script: ScriptJson; changed: boolean; whole: boolean; warning?: string }>;
export type Land = (request: RevisionRequest, revised: RevisedScript) => void;

/** `current`: the editor's script now; `episode`: called once for a run that brings an episode, never otherwise. */
export type LandSinks = Readonly<{
  edit: (change: (script: ScriptJson) => ScriptJson) => void;
  current: () => ScriptJson;
  applied: (applied: AiApplied) => void;
  close: () => void;
  episode: (step: EpisodeStep) => void;
}>;

function stepOf(before: ScriptJson, landed: ScriptJson, revised: RevisedScript): EpisodeStep {
  const after = { script: landed, episode: revised.episode };
  return revised.episodeBefore === undefined ? { after } : { before: { script: before, episode: revised.episodeBefore }, after };
}

/** The landing of an accepted run, on the sinks the hook gives it. */
export const landerOf = (sinks: LandSinks): Land => ({ script: sent, revision }, revised) => {
  const before = sinks.current();
  sinks.edit((current) => landedScript(revision, { sent, current, revised: revised.script }).script);
  const landed = landedScript(revision, { sent, current: before, revised: revised.script });
  const warning = revised.episodeBeforeProblem === undefined ? {} : { warning: revised.episodeBeforeProblem };
  sinks.applied({ ...appliedSummary(revision.kind, before, landed.script), script: landed.script, changed: landed.changed, whole: landsWhole(revision.kind), ...warning });
  sinks.close();
  if (revised.episode !== undefined) sinks.episode(stepOf(before, landed.script, revised));
};
