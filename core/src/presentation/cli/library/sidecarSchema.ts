import { z } from 'zod';
import { PROP_GROUPS } from '../../../domain/stage/ElementFacts.ts';
import { PROP_LAYERS, PROP_MOTIONS } from '../../../domain/script/StageElements.ts';

const text = z.string().trim().min(1, 'não pode ser vazio');
const point = z.object({ x: z.number(), y: z.number() }).strict();
const length = z.number().positive('precisa ser maior que 0');
const box = z.object({ x: z.number(), y: z.number(), width: length, height: length }).strict();
const motion = z.object({ parts: z.array(text).min(1).optional(), angle: z.number().optional(), squeeze: z.number().min(0).max(1).optional() }).strict();
const motionName = z.enum(PROP_MOTIONS, { error: `use um destes movimentos: ${PROP_MOTIONS.join(', ')}` });

/** The sidecar `<id>.json` of a library drawing (strict: an unknown field is an error). */
export const sidecarSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,32}$/, 'use de 1 a 32 caracteres entre a-z, 0-9 e "-"'),
  names: z.object({ 'pt-BR': text, en: text }).strict(),
  group: z.enum(PROP_GROUPS, { error: `use um destes grupos: ${PROP_GROUPS.join(', ')}` }),
  tags: z.object({ 'pt-BR': z.array(text).min(1, 'dê pelo menos uma'), en: z.array(text).min(1, 'dê pelo menos uma') }).strict(),
  size: z.number().positive('precisa ser maior que 0').max(3, 'no máximo 3 (vezes a altura de uma pessoa)'),
  ground: point,
  pivot: point.optional(),
  cover: box.optional(),
  // Named points of the drawing: `grip` where a hand holds it, `tip` what it touches with when held (a flower's head).
  anchors: z.record(text, point),
  colors: z.record(text, z.string().regex(/^#[0-9a-fA-F]{6}$/, 'use #rrggbb')),
  motions: z.partialRecord(motionName, motion),
  wind: motionName.optional(),
  travel: motionName.optional(),
  layer: z.enum(PROP_LAYERS, { error: `use ${PROP_LAYERS.join(' ou ')}` }).default('front'),
}).strict();

export type Sidecar = z.infer<typeof sidecarSchema>;

const pathOf = (path: readonly PropertyKey[]) => path.map(String).join('.');

function issueText(issue: z.core.$ZodIssue): string {
  const where = pathOf(issue.path);
  if (issue.code === 'unrecognized_keys') return `${where ? `${where}: ` : ''}campo desconhecido ${issue.keys.map((key) => `"${key}"`).join(', ')}`;
  if (issue.code === 'invalid_type' && issue.input === undefined) return `${where}: obrigatório`;
  return `${where}: ${issue.message}`;
}

/** The sidecar read and checked; each problem names the file and the field. */
export function parseSidecar(json: unknown, file: string): Sidecar {
  const result = sidecarSchema.safeParse(json, { reportInput: true });
  if (result.success) return result.data;
  throw new Error(result.error.issues.map((issue) => `${file}: ${issueText(issue)}`).join('\n'));
}
