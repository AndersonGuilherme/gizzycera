import { z } from 'zod';
import { KNOWLEDGE_KINDS } from '../../domain/knowledge/KnowledgeKind.ts';
import { CHECK_MODES, LESSON_STATUSES, OUTCOMES, SEVERITIES } from '../../domain/knowledge/Lesson.ts';

const kinds = z.array(z.enum(KNOWLEDGE_KINDS)).min(1);
const text = z.string();

/** `core/knowledge/index.json`: which document is for which kinds. */
export const knowledgeIndexSchema = z.object({
  version: z.literal(1),
  documents: z.array(z.object({ file: z.string().regex(/^[a-z0-9/-]+\.md$/), kinds }).strict()),
}).strict();

/** `core/knowledge/checklist.json`: the one review checklist. */
export const checklistSchema = z.object({
  version: z.literal(1),
  items: z.array(z.object({ id: z.string().min(1), area: text, question: text, kinds, mode: z.enum(CHECK_MODES), craft: z.string().optional() }).strict()),
}).strict();

const lesson = z.object({
  id: z.string().regex(/^[A-Z]\d{3,}$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  origin: text,
  kinds,
  outcome: z.enum(OUTCOMES),
  what: text,
  rule: z.string().min(1),
  why: text,
  check: text,
  checkMode: z.enum(CHECK_MODES),
  severity: z.enum(SEVERITIES),
  craft: z.string().optional(),
  status: z.enum(LESSON_STATUSES),
  replacedBy: z.string().optional(),
}).strict();

/** A `lessons.json` ledger (global, of a shipped series or next to a person's series file). */
export const ledgerSchema = z.object({ version: z.literal(1), lessons: z.array(lesson) }).strict();

export type LedgerJson = z.infer<typeof ledgerSchema>;

/** Parses a knowledge file; a problem names the file. */
export function parsedKnowledge<T>(schema: z.ZodType<T>, json: unknown, file: string): T {
  const result = schema.safeParse(json);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new Error(`${file}: ${issue.path.join('.')}: ${issue.message}`);
}
