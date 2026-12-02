// Part of the composition point (see composition.ts): the knowledge base behind `gizzy learn` and `gizzy qa craft`.
import { access, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { craftAudit, projectKind, type BuiltTimeline, type CraftFinding } from '../../../application/use-cases/craft/craftAudit.ts';
import { RecordLessons } from '../../../application/use-cases/knowledge/RecordLessons.ts';
import type { KnowledgeKind } from '../../../domain/knowledge/KnowledgeKind.ts';
import type { ProjectKnowledge } from '../../../domain/knowledge/knowledgeSection.ts';
import { DiskKnowledgeBase } from '../../../infrastructure/knowledge/DiskKnowledgeBase.ts';
import { DiskProjectFolder } from '../../../infrastructure/disk/DiskProjectFolder.ts';
import { projectRepository } from '../composition.ts';

/** `knowledge`: another shipped base than the package's; `userKnowledge`: another personal folder (tests use copies). */
export type KnowledgeOverrides = Readonly<{ knowledge?: string; userKnowledge?: string }>;

const PACKAGE_KNOWLEDGE = fileURLToPath(new URL('../../../../knowledge', import.meta.url));

/**
 * The person's own knowledge folder, where the lessons they record without a series go: GIZZY_KNOWLEDGE_DIR (the
 * Studio sets it to its user data folder), else ~/.config/gizzycera/knowledge, next to the CLI keys. Never the shipped
 * base, which the installed app replaces on every version.
 */
export const userKnowledgeFolder = (env: NodeJS.ProcessEnv = process.env, home: string = homedir()) =>
  env.GIZZY_KNOWLEDGE_DIR?.trim() || join(home, '.config', 'gizzycera', 'knowledge');

export const knowledgeIn = (overrides: KnowledgeOverrides = {}) =>
  new DiskKnowledgeBase({ shipped: overrides.knowledge ?? PACKAGE_KNOWLEDGE, user: overrides.userKnowledge ?? userKnowledgeFolder() });

export const recordLessons = (overrides: KnowledgeOverrides = {}) => new RecordLessons(knowledgeIn(overrides));

/** A project's craft review: the app's measures, and the knowledge of its kind (the review items and the lessons). */
export type CraftReport = Readonly<{ kind: KnowledgeKind; findings: readonly CraftFinding[]; knowledge: ProjectKnowledge }>;

// The timeline `gizzy build` wrote, when it is there (the held-shot measure needs it).
async function builtTimeline(folder: string): Promise<BuiltTimeline | undefined> {
  const file = join(folder, 'output', 'props.json');
  if (!(await access(file).then(() => true, () => false))) return undefined;
  return JSON.parse(await readFile(file, 'utf8')) as BuiltTimeline;
}

/** `gizzy qa craft`: the project measured against the knowledge base's `auto` items, with its review items and lessons. */
export async function craftReport(folder: string, overrides: KnowledgeOverrides = {}): Promise<CraftReport> {
  const [project, stored, built] = await Promise.all([projectRepository().load(folder), new DiskProjectFolder().storedProject(folder), builtTimeline(folder)]);
  const kind = projectKind(project);
  const series = typeof stored.project.series === 'string' ? stored.project.series : undefined;
  const knowledge = await knowledgeIn(overrides).forProject({ kind, project: folder, series });
  return { kind, findings: craftAudit(project, built ? { built } : {}), knowledge };
}

/** The project's kind and title, for a new retrospective. */
export async function projectHeading(folder: string): Promise<Readonly<{ kind: KnowledgeKind; title: string }>> {
  const project = await projectRepository().load(folder);
  return { kind: projectKind(project), title: project.title() };
}
