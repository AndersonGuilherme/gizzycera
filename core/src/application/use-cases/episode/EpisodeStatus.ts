import type { VoiceStore } from '../../ports/VoiceStore.ts';
import type { Episode, PartJson, PartStatus } from '../../../domain/episode/Episode.ts';
import { linesFingerprint, voicesFingerprint } from '../../../domain/episode/partFingerprint.ts';
import { estimatedPartSeconds, measuredPartSeconds } from '../../../domain/episode/partSeconds.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';

export type PartView = Readonly<{
  number: number; id: string; from: string; to: string; lines: number; seconds: number; measured: boolean; status: PartStatus; changed: boolean;
}>;

/** The lines of a part and what is saved for them: the fingerprints and (when every line has a voice) the seconds. */
export type PartFacts = Readonly<{ lines: readonly Line[]; fingerprints: Readonly<{ lines: string; voices: string }>; missing: readonly string[]; seconds: number; measured: boolean }>;

async function durationsOf(lines: readonly Line[], store: VoiceStore): Promise<readonly number[]> {
  return Promise.all(lines.map(async (line) => (await store.read(line.id())).durationSeconds));
}

/** Reads what the project and the voice store say about one part. */
export async function factsOf(project: Project, store: VoiceStore, ids: readonly string[]): Promise<PartFacts> {
  const lines = project.script().lines().each().filter((line) => ids.includes(line.id()));
  const hashes = lines.map((line) => store.savedHash(line.id()));
  const missing = lines.map((line) => line.id()).filter((id) => store.savedHash(id) === undefined);
  const fingerprints = { lines: linesFingerprint(project, lines), voices: voicesFingerprint(hashes) };
  if (missing.length > 0) return { lines, fingerprints, missing, seconds: estimatedPartSeconds(project, lines), measured: false };
  return { lines, fingerprints, missing, seconds: measuredPartSeconds(project, lines, await durationsOf(lines, store)), measured: true };
}

/** A published part is changed when its lines or its voices are not what they were when it was published. */
function changedSince(part: PartJson, facts: PartFacts): boolean {
  const { published } = part;
  return published !== undefined && (published.lines !== facts.fingerprints.lines || published.voices !== facts.fingerprints.voices);
}

export function viewOf(part: PartJson, number: number, facts: PartFacts): PartView {
  const { id, from, to, status } = part;
  return { number, id, from, to, lines: facts.lines.length, seconds: facts.seconds, measured: facts.measured, status, changed: changedSince(part, facts) };
}

export async function partViews(project: Project, episode: Episode, store: VoiceStore): Promise<readonly PartView[]> {
  return Promise.all(episode.parts().map(async (part, index) => viewOf(part, index + 1, await factsOf(project, store, episode.lineIdsOf(part)))));
}

/** Each part of the episode: how long it is, whether it is published, and whether it changed since. `[]` without an episode. */
export async function episodeStatus(project: Project, store: VoiceStore): Promise<readonly PartView[]> {
  const episode = project.episode();
  return episode ? partViews(project, episode, store) : [];
}
