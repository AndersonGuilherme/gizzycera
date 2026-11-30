import { DomainError } from '../DomainError.ts';

/**
 * What the text AI is asked to do to a script that already exists: write it all again from the idea (`whole`), add
 * lines at the end (`continue`), rewrite some lines (`rewrite`), give some lines their scene, pose, expression and
 * beats (`stage`), write the next part of a long episode from the audience's suggestions (`part`) or write the
 * episode's hook, title card and closing (`blocks`).
 */
export const REVISION_KINDS = ['whole', 'continue', 'rewrite', 'stage', 'part', 'blocks'] as const;
export type RevisionKind = (typeof REVISION_KINDS)[number];
export const REVISION_LIMITS = { count: { min: 1, max: 20 }, lines: 40, instruction: 600, suggestions: 2000 } as const;

/** `suggestions`: only on a `part` that has them. */
export type ScriptRevisionJson = Readonly<{ kind: RevisionKind; lineIds: readonly string[]; count: number; instruction: string; suggestions?: string }>;
type Details = Required<Omit<ScriptRevisionJson, 'kind'>>;
type Fields = Readonly<Record<string, unknown>>;

const isObject = (json: unknown): json is Fields => typeof json === 'object' && json !== null && !Array.isArray(json);
const LINE_KINDS: readonly RevisionKind[] = ['rewrite', 'stage'];

function kindOf(json: Fields): RevisionKind {
  const kind = REVISION_KINDS.find((known) => known === json.kind);
  if (!kind) throw new DomainError(`revisão inválida: kind: "${String(json.kind)}" inválido (use ${REVISION_KINDS.join(', ')})`);
  return kind;
}

function countOf(json: Fields, kind: RevisionKind): number {
  if (kind !== 'continue') return 0;
  const { min, max } = REVISION_LIMITS.count;
  const count = json.count;
  const valid = typeof count === 'number' && Number.isInteger(count) && count >= min && count <= max;
  if (!valid) throw new DomainError(`revisão inválida: count: um número inteiro de ${min} a ${max}`);
  return count;
}

function repeatedOf(ids: readonly unknown[]): unknown {
  return ids.find((id, index) => ids.indexOf(id) < index);
}

function checkedIds(ids: readonly unknown[]): readonly string[] {
  if (!ids.every((id) => typeof id === 'string')) throw new DomainError('revisão inválida: lineIds: cada fala é o id dela (um texto)');
  const repeated = repeatedOf(ids);
  if (repeated !== undefined) throw new DomainError(`revisão inválida: lineIds: a fala "${String(repeated)}" aparece duas vezes`);
  return ids as readonly string[];
}

function lineIdsOf(json: Fields, kind: RevisionKind): readonly string[] {
  if (!LINE_KINDS.includes(kind)) return [];
  const ids = Array.isArray(json.lineIds) ? json.lineIds : [];
  if (ids.length === 0) throw new DomainError('revisão inválida: lineIds: escolha ao menos uma fala');
  if (ids.length > REVISION_LIMITS.lines) throw new DomainError(`revisão inválida: lineIds: no máximo ${REVISION_LIMITS.lines} falas`);
  return checkedIds(ids);
}

function instructionOf(json: Fields): string {
  const instruction = json.instruction ?? '';
  if (typeof instruction !== 'string') throw new DomainError('revisão inválida: instruction: um texto');
  if (instruction.length > REVISION_LIMITS.instruction) throw new DomainError(`revisão inválida: instruction: no máximo ${REVISION_LIMITS.instruction} caracteres`);
  return instruction.trim();
}

// The audience's comments, pasted as they came: data for the prompt, capped (only a part takes them).
function suggestionsOf(json: Fields, kind: RevisionKind): string {
  if (kind !== 'part') return '';
  const suggestions = json.suggestions ?? '';
  if (typeof suggestions !== 'string') throw new DomainError('revisão inválida: suggestions: um texto');
  if (suggestions.length > REVISION_LIMITS.suggestions) throw new DomainError(`revisão inválida: suggestions: no máximo ${REVISION_LIMITS.suggestions} caracteres`);
  return suggestions.trim();
}

/** A request to change a script with the text AI, validated. */
export class ScriptRevision {
  readonly #kind: RevisionKind;
  readonly #details: Details;

  private constructor(kind: RevisionKind, details: Details) {
    this.#kind = kind;
    this.#details = details;
  }

  /** A validated revision; otherwise a DomainError naming the field, in pt-BR. */
  static fromJson(json: unknown): ScriptRevision {
    if (!isObject(json)) throw new DomainError('revisão inválida: esperava um objeto JSON com kind (e count, lineIds ou instruction)');
    const kind = kindOf(json);
    const suggestions = suggestionsOf(json, kind);
    return new ScriptRevision(kind, { lineIds: [...lineIdsOf(json, kind)], count: countOf(json, kind), instruction: instructionOf(json), suggestions });
  }

  kind(): RevisionKind {
    return this.#kind;
  }

  /** The lines to rewrite or stage, in the order chosen (none for the other kinds). */
  lineIds(): readonly string[] {
    return this.#details.lineIds;
  }

  /** How many lines to add at the end (0 for the other kinds). */
  count(): number {
    return this.#details.count;
  }

  /** What the person asked in their own words (tone, length, audience…); empty when nothing. */
  instruction(): string {
    return this.#details.instruction;
  }

  /** The audience's suggestions for a part, as pasted (trimmed); empty for the other kinds. */
  suggestions(): string {
    return this.#details.suggestions;
  }

  touchesLine(id: string): boolean {
    return this.#details.lineIds.includes(id);
  }

  /** Refuses a chosen line the script does not have. */
  requireLines(scriptIds: readonly string[]): void {
    const missing = this.#details.lineIds.find((id) => !scriptIds.includes(id));
    if (missing !== undefined) throw new DomainError(`a fala "${missing}" não existe no roteiro (salve o roteiro e escolha de novo)`);
  }

  toJson(): ScriptRevisionJson {
    const { suggestions, ...details } = this.#details;
    return { kind: this.#kind, ...details, ...(suggestions ? { suggestions } : {}) };
  }
}
