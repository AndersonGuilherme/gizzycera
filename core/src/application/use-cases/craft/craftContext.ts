import { knowledgeKindOf, type KnowledgeKind } from '../../../domain/knowledge/KnowledgeKind.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';

/** The measures the app takes; each one is an `auto` item of the knowledge base's checklist (its `craft`). */
export const CRAFT_CHECKS = ['sentence-length', 'long-lines', 'ellipsis', 'line-pause', 'speaker-introduced', 'translation', 'part-seconds', 'held-shots'] as const;
export type CraftCheck = (typeof CRAFT_CHECKS)[number];

/** `ok`: passed; `falha`: failed, on `lines`; `sem-dados`: could not be measured (no episode, no build yet). */
export type CraftStatus = 'ok' | 'falha' | 'sem-dados';
export type CraftFinding = Readonly<{ check: CraftCheck; status: CraftStatus; message: string; lines: readonly string[] }>;

/** What `gizzy build` wrote (output/props.json): the shots and where each line starts, in frames. */
export type BuiltTimeline = Readonly<{ fps: number; totalFrames: number; shots?: readonly Readonly<{ from: number }>[]; segments: readonly Readonly<{ lineId: string; start: number }>[] }>;

/** The project measured, its kind, its spoken lines (silent lines and clips left out) and its build, when there is one. */
export type CraftContext = Readonly<{ project: Project; kind: KnowledgeKind; spoken: readonly Line[]; built?: BuiltTimeline }>;

const isSpoken = (line: Line) => line.silence() === undefined && line.clip() === undefined && line.text().trim() !== '';

/** The kind of the project: its own audience, else its series'. */
export function projectKind(project: Project): KnowledgeKind {
  return knowledgeKindOf(project.format(), project.audience() ?? project.series()?.toJson().audience);
}

export function craftContext(project: Project, built?: BuiltTimeline): CraftContext {
  return { project, kind: projectKind(project), spoken: project.script().lines().each().filter(isSpoken), ...(built ? { built } : {}) };
}

/** A finding: failed on the lines given, passed without them. */
export function finding(check: CraftCheck, lines: readonly string[], message: string): CraftFinding {
  return { check, status: lines.length > 0 ? 'falha' : 'ok', message, lines };
}

/** A finding about the whole project (no line to point at). */
export const verdict = (check: CraftCheck, passed: boolean, message: string): CraftFinding => ({ check, status: passed ? 'ok' : 'falha', message, lines: [] });

export const noData = (check: CraftCheck, message: string): CraftFinding => ({ check, status: 'sem-dados', message, lines: [] });

/** Whether a line is said by a character with a body (the narrator is only a voice). */
export const byBody = (project: Project, line: Line) => project.cast().character(line.speaker()).hasBody();
