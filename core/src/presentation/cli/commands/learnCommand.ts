import { access, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Recorded } from '../../../application/use-cases/knowledge/RecordLessons.ts';
import { kindOfWord } from '../../../domain/knowledge/KnowledgeKind.ts';
import type { Lesson } from '../../../domain/knowledge/Lesson.ts';
import { retrospectiveLessons, retrospectiveTemplate } from '../../../domain/knowledge/retrospective.ts';
import type { KnowledgeOverrides } from '../composition/knowledge.ts';
import { UsageError } from '../usage.ts';
import { addedDraft, today, type AddOptions } from './learnDrafts.ts';

// `gizzy learn`: the lessons ledger of the knowledge base. The composition part loads on demand.
const knowledge = () => import('../composition/knowledge.ts');

const USAGE = `uso: gizzy learn add --regra "…" [--aconteceu "…"] [--porque "…"] [--conferir "…"] [--gravidade alta|media|baixa]
                 [--resultado erro|acerto] [--tipos infantil,historia,aula] [--origem "EP003"] [--data AAAA-MM-DD]
                 [--substitui L012] [--auto <medida do gizzy qa craft>] [--serie <series.json>] [--embarcada]
       gizzy learn template <pasta-do-projeto> [--origem "…"]   (cria retrospectiva.md no projeto)
       gizzy learn retro <retrospectiva.md> [--serie <series.json>] [--embarcada]   (cada "## Lição:" vira uma lição)
       gizzy learn list [--serie <series.json>] [--tipo infantil|historia|aula] [--embarcada]
  com --serie, a lição vai para o lessons.json ao lado do arquivo da série; sem ela, para o seu livro pessoal
  (GIZZY_KNOWLEDGE_DIR ou ~/.config/gizzycera/knowledge). --embarcada grava na base que o app embarca (só no
  repositório, para a equipe melhorar a base: o app instalado troca essa pasta a cada versão)`;

const TEXT = { type: 'string' } as const;
const OPTIONS = { ...Object.fromEntries(['regra', 'aconteceu', 'porque', 'conferir', 'gravidade', 'resultado', 'tipos', 'origem', 'data', 'substitui', 'auto', 'serie', 'tipo'].map((name) => [name, TEXT])), embarcada: { type: 'boolean' } } as const;

type Parsed = Readonly<{ values: Readonly<Record<string, string | boolean | undefined>>; positionals: readonly string[] }>;
type Subcommand = (parsed: Parsed, overrides: KnowledgeOverrides) => Promise<void>;

function parsed(args: readonly string[]): Parsed {
  try {
    const { values, positionals } = parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true });
    return { values, positionals };
  } catch {
    throw new UsageError(USAGE);
  }
}

const text = (parsed: Parsed, name: string) => parsed.values[name] as string | undefined;
// --serie: the series' ledger (next to its file); --embarcada: the base the app ships (the team's, in the repository).
const targetOf = (parsed: Parsed) => {
  const series = text(parsed, 'serie');
  return { ...(series === undefined ? {} : { series: resolve(series) }), ...(parsed.values.embarcada === true ? { shipped: true } : {}) };
};
const lessonLine = (lesson: Lesson) => `${lesson.id} (${lesson.severity}, ${lesson.status}${lesson.replacedBy ? ` por ${lesson.replacedBy}` : ''}): ${lesson.rule}`;

function shown({ file, added }: Recorded): void {
  added.forEach((lesson) => console.log(`${lesson.id} (${lesson.severity}): ${lesson.rule} → ${file}`));
  console.log(`${added.length} lição(ões) adicionada(s)`);
}

const exists = (path: string) => access(path).then(() => true, () => false);
// The subcommands that take one path (the others take none).
const WITH_PATH = new Set(['retro', 'template']);

const SUBCOMMANDS: Readonly<Record<string, Subcommand>> = {
  add: async (args, overrides) => shown(await (await knowledge()).recordLessons(overrides).run(targetOf(args), [addedDraft(args.values as AddOptions)])),
  retro: async (args, overrides) => {
    const file = resolve(args.positionals[0] ?? '');
    const drafts = retrospectiveLessons(await readFile(file, 'utf8'), { date: today(), kinds: ['kids', 'story', 'course'] });
    shown(await (await knowledge()).recordLessons(overrides).run(targetOf(args), drafts));
  },
  template: async (args, overrides) => {
    const folder = resolve(args.positionals[0] ?? '');
    const file = join(folder, 'retrospectiva.md');
    if (await exists(file)) throw new Error(`${file} já existe: complete-o e rode gizzy learn retro ${file}`);
    const { projectHeading, knowledgeIn } = await knowledge();
    const { kind, title } = await projectHeading(folder);
    await writeFile(file, retrospectiveTemplate(await knowledgeIn(overrides).template(), { origin: text(args, 'origem') ?? title, date: today(), kinds: [kind] }), 'utf8');
    console.log(`retrospectiva: ${file} (depois: gizzy learn retro ${file})`);
  },
  list: async (args, overrides) => {
    const tipo = text(args, 'tipo');
    const kind = tipo === undefined ? undefined : kindOfWord(tipo);
    const lessons = await (await knowledge()).recordLessons(overrides).lessons(targetOf(args));
    lessons.filter((lesson) => kind === undefined || lesson.kinds.includes(kind)).forEach((lesson) => console.log(lessonLine(lesson)));
  },
};

/** `gizzy learn <add|template|retro|list>`: lessons go into the knowledge base the script generation reads. */
export async function learnCommand([name = '', ...args]: readonly string[], overrides: KnowledgeOverrides = {}): Promise<void> {
  const subcommand = SUBCOMMANDS[name];
  const arguments_ = parsed(args);
  if (!subcommand || arguments_.positionals.length !== (WITH_PATH.has(name) ? 1 : 0)) throw new UsageError(USAGE);
  await subcommand(arguments_, overrides);
}
