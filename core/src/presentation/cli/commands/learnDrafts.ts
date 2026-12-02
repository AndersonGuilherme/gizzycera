import { CRAFT_CHECKS } from '../../../application/use-cases/craft/craftAudit.ts';
import { DomainError } from '../../../domain/DomainError.ts';
import { KNOWLEDGE_KINDS, kindOfWord, type KnowledgeKind } from '../../../domain/knowledge/KnowledgeKind.ts';
import { OUTCOMES, SEVERITIES, type LessonDraft, type Outcome, type Severity } from '../../../domain/knowledge/Lesson.ts';

/** The options of `gizzy learn add`, as parseArgs gives them. */
export type AddOptions = Readonly<Partial<Record<'regra' | 'aconteceu' | 'porque' | 'conferir' | 'gravidade' | 'resultado' | 'tipos' | 'origem' | 'data' | 'substitui' | 'auto', string>>>;

/** Today, as AAAA-MM-DD (the local date). */
export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function kindsOf(text: string | undefined): readonly KnowledgeKind[] {
  if (text === undefined) return KNOWLEDGE_KINDS;
  return text.split(',').map((word) => {
    const kind = kindOfWord(word);
    if (kind === undefined) throw new DomainError(`tipo "${word.trim()}" desconhecido (use infantil, historia ou aula)`);
    return kind;
  });
}

function oneOf<T extends string>(name: string, value: string | undefined, options: readonly T[]): T | undefined {
  if (value === undefined || (options as readonly string[]).includes(value)) return value as T | undefined;
  throw new DomainError(`--${name} "${value}" inválido (use ${options.join(', ')})`);
}

// `--auto <medida>`: the app measures it (one of gizzy qa craft's measures); without it, an AI or a person judges it.
function checkOf(auto: string | undefined) {
  const craft = oneOf('auto', auto, CRAFT_CHECKS);
  return craft === undefined ? { checkMode: 'revisao' as const } : { checkMode: 'auto' as const, craft };
}

const textsOf = (options: AddOptions) => ({ what: options.aconteceu ?? '', rule: options.regra ?? '', why: options.porque ?? '', check: options.conferir ?? '' });
const replacesOf = (options: AddOptions) => (options.substitui === undefined ? {} : { replaces: options.substitui });
const whenOf = (options: AddOptions) => ({ date: options.data ?? today(), origin: options.origem ?? 'manual' });

/** The lesson `gizzy learn add` describes (all kinds, `media` and `erro` when not given). */
export function addedDraft(options: AddOptions): LessonDraft {
  const severity = oneOf<Severity>('gravidade', options.gravidade, SEVERITIES) ?? 'media';
  const outcome = oneOf<Outcome>('resultado', options.resultado, OUTCOMES) ?? 'erro';
  return { ...whenOf(options), kinds: kindsOf(options.tipos), outcome, ...textsOf(options), ...checkOf(options.auto), severity, ...replacesOf(options) };
}
