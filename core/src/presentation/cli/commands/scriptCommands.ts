import { access, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { ScriptResult, ScriptTarget } from '../../../application/use-cases/script/GenerateScript.ts';
import { isTextProvider, TEXT_PROVIDERS } from '../../../domain/ai/TextProviderName.ts';
import { DomainError } from '../../../domain/DomainError.ts';
import { AUDIENCES, type Audience } from '../../../domain/project/Audience.ts';
import { Idea } from '../../../domain/idea/Idea.ts';
import type { AiOverrides } from '../composition/aiOverrides.ts';
import { dollars } from '../dollars.ts';
import { reviewSummary, saveReviewReport } from './reviewReport.ts';
import { UsageError } from '../usage.ts';

// `gizzy new` and `gizzy script`: the script written by a text AI. The composition part loads on demand.
const script = () => import('../composition/script.ts');
const OPTIONS_USAGE = `[--provider ${TEXT_PROVIDERS.join('|')}] [--estimate] [--sem-revisao]`;
const NEW_USAGE = `uso: gizzy new --idea <ideia.json> <pasta> ${OPTIONS_USAGE} [--audience ${AUDIENCES.join('|')}]\n  sem --audience o projeto mantém o ritmo de hoje (sem meta de velocidade); o Studio pergunta e usa Geral por padrão.`;
const SCRIPT_USAGE = `uso: gizzy script <pasta> ${OPTIONS_USAGE}`;
const OPTIONS = { idea: { type: 'string' }, provider: { type: 'string' }, estimate: { type: 'boolean' }, audience: { type: 'string' }, 'sem-revisao': { type: 'boolean' } } as const;

/** `review`: the self-review against the knowledge base (on unless --sem-revisao). */
type Options = Readonly<{ folder: string; idea?: string; provider?: string; estimate: boolean; audience?: string; review: boolean }>;

function parsed(args: readonly string[], usage: string) {
  try {
    return parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true });
  } catch {
    throw new UsageError(usage);
  }
}

function optionsOf(args: readonly string[], usage: string): Options {
  const { values, positionals } = parsed(args, usage);
  if (positionals.length !== 1) throw new UsageError(usage);
  const review = values['sem-revisao'] !== true;
  return { folder: resolve(positionals[0]!), idea: values.idea, provider: values.provider, estimate: values.estimate ?? false, audience: values.audience, review };
}

// The idea's problems name the file they came from.
const fromFile = (file: string, error: unknown) => (error instanceof DomainError ? new DomainError(`${file}: ${error.message}`) : error);

function ideaOf(json: unknown, file: string): Idea {
  try {
    return Idea.fromJson(json);
  } catch (error) {
    throw fromFile(file, error);
  }
}

function parsedJson(text: string, file: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${file}: JSON inválido (${(error as Error).message})`);
  }
}

// Why the idea file could not be read, by the system's error code.
const READ_FAILURES: Readonly<Record<string, string>> = {
  ENOENT: 'arquivo não encontrado',
  EISDIR: 'é uma pasta, não um arquivo',
  EACCES: 'sem permissão para ler o arquivo',
  EPERM: 'sem permissão para ler o arquivo',
};

function readFailure(file: string, error: unknown): Error {
  const code = String((error as NodeJS.ErrnoException).code);
  const reason = Object.hasOwn(READ_FAILURES, code) ? READ_FAILURES[code] : `não foi possível ler (${(error as Error).message})`;
  return new Error(`${file}: ${reason}`);
}

async function ideaFile(file: string): Promise<Idea> {
  const text = await readFile(file, 'utf8').catch((error: unknown) => {
    throw readFailure(file, error);
  });
  return ideaOf(parsedJson(text, file), file);
}

async function report(folder: string, { files, repairs, usage, review }: ScriptResult): Promise<void> {
  const lines = (files.script as { lines?: unknown[] }).lines?.length ?? 0;
  console.log(`roteiro: ${lines} fala(s), ${files.cast.length} personagem(ns), ${repairs} rodada(s) de correção → ${folder}`);
  console.log(`uso: ${usage.calls} chamada(s), ${usage.inputTokens} tokens de entrada, ${usage.outputTokens} de saída`);
  if (review) reviewSummary(review, await saveReviewReport(folder, review)).forEach((line) => console.log(line));
  console.log(`próximo passo: gizzy check ${folder}`);
}

// The estimate always comes first; with --estimate nothing is called.
async function generated(idea: Idea, target: ScriptTarget, options: Options & { overrides: AiOverrides }): Promise<void> {
  const { scriptGenerator, defaultTextProvider } = await script();
  const name = options.provider ?? defaultTextProvider(options.overrides);
  if (!isTextProvider(name)) throw new UsageError(`provedor "${name}" inválido (use ${TEXT_PROVIDERS.join(', ')})`);
  const { generate, model } = scriptGenerator(name, options.overrides);
  const { firstCall, maximum } = await generate.estimate(idea, target);
  const extra = target.review ? ' e a autorrevisão' : '';
  console.log(`custo estimado (${name}, modelo ${model}): até ${dollars(firstCall)} na primeira chamada, até ${dollars(maximum)} com 3 correções${extra}`);
  if (options.estimate) return;
  await report(target.folder, await generate.run(idea, target));
}

const exists = (path: string) => access(path).then(() => true, () => false);

// Who watches the new project (`--audience`); undefined when not given.
function audienceOf(option: string | undefined): Audience | undefined {
  if (option === undefined) return undefined;
  const audience = AUDIENCES.find((candidate) => candidate === option);
  if (!audience) throw new UsageError(`público "${option}" inválido (use ${AUDIENCES.join(', ')})`);
  return audience;
}

/** `gizzy new --idea <idea.json> <folder> [--audience general|kids]`: a new project written by the text AI; the idea is kept as idea.json. */
export async function newCommand(args: readonly string[], overrides: AiOverrides = {}): Promise<void> {
  const options = optionsOf(args, NEW_USAGE);
  if (!options.idea) throw new UsageError(NEW_USAGE);
  if (await exists(join(options.folder, 'project.json'))) throw new Error(`já existe um projeto em ${options.folder} (para refazer o roteiro: gizzy script ${options.folder})`);
  const audience = audienceOf(options.audience);
  const idea = await ideaFile(resolve(options.idea));
  await generated(idea, { folder: options.folder, review: options.review, ...(audience ? { audience } : {}) }, { ...options, overrides });
}

/** `gizzy script <folder>`: the script of an existing project written again from its idea.json, keeping its voice, audience and motion. */
export async function scriptCommand(args: readonly string[], overrides: AiOverrides = {}): Promise<void> {
  const options = optionsOf(args, SCRIPT_USAGE);
  if (options.idea || options.audience) throw new UsageError(SCRIPT_USAGE);
  const folder = (await script()).projectFolder();
  const idea = ideaOf(await folder.readIdea(options.folder), join(options.folder, 'idea.json'));
  const [voice, kept, stored] = await Promise.all([folder.storedVoice(options.folder), folder.storedSettings(options.folder), folder.storedProject(options.folder)]);
  // The series stays in project.json and its lessons reach the prompt.
  const series = typeof stored.project.series === 'string' ? { series: stored.project.series } : {};
  await generated(idea, { folder: options.folder, voice, kept, review: options.review, ...series }, { ...options, overrides });
}
