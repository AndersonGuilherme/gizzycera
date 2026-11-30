import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { EpisodeTarget } from '../../../application/use-cases/episode/RenderEpisode.ts';
import type { AiOverrides } from '../composition/aiOverrides.ts';
import { UsageError } from '../usage.ts';
import { askYesNo } from './confirm.ts';
import { USAGE, type Call, type EpisodeComposition, type EpisodeDependencies, type Values } from './episodeCall.ts';
import { reviseAction } from './episodeRevise.ts';
import { readSuggestions } from './suggestionsFile.ts';
import { partLine } from './partLine.ts';

const OPTIONS = { force: { type: 'boolean' }, yes: { type: 'boolean' }, provider: { type: 'string' }, suggestions: { type: 'string' } } as const;

// `<n>`: a part number, an integer from 1.
function numberOf(rest: readonly string[]): number {
  const text = rest.length === 1 ? rest[0]! : '';
  const number = /^\d+$/.test(text) ? Number(text) : 0;
  if (number < 1) throw new UsageError(`${USAGE}\n  <n> é o número da parte (1, 2, 3…)`);
  return number;
}

function noExtra(rest: readonly string[]): void {
  if (rest.length > 0) throw new UsageError(USAGE);
}

// One line per 10% of the render, not one per frame.
function renderProgress(): (fraction: number) => void {
  let shown = -1;
  return (fraction) => {
    const tenth = Math.floor(fraction * 10);
    if (tenth <= shown) return;
    shown = tenth;
    console.log(`renderizando: ${tenth * 10}%`);
  };
}

async function rendered(call: Call, target: EpisodeTarget): Promise<void> {
  const { renderEpisode } = await call.deps.composition();
  const done = await renderEpisode(call.folder, target, { onProgress: renderProgress(), force: call.values.force === true });
  console.log(done.skipped ? `já em dia: ${done.video}` : `vídeo: ${done.video}\nlegendas: ${done.captions}`);
}

async function status({ folder, rest, deps }: Call): Promise<void> {
  noExtra(rest);
  (await (await deps.composition()).episodeStatusOf(folder)).forEach((view) => console.log(partLine(view)));
}

async function publish({ folder, rest, deps }: Call): Promise<void> {
  console.log(partLine(await (await deps.composition()).publishPart(folder, numberOf(rest))));
}

// The options each action takes; any other is a mistake.
const TAKES: Readonly<Record<string, readonly string[]>> = {
  status: [], publish: [], part: ['force'], full: ['force'], next: ['yes', 'provider', 'suggestions'], blocks: ['yes', 'provider'],
};

const ACTIONS: Readonly<Record<string, (call: Call) => Promise<void>>> = {
  status, publish,
  part: (call) => rendered(call, { part: numberOf(call.rest) }),
  full: (call) => (noExtra(call.rest), rendered(call, { full: true })),
  next: (call) => reviseAction('part', call),
  blocks: (call) => reviseAction('blocks', call),
};

function optionsOf(args: readonly string[]) {
  try {
    return parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true });
  } catch {
    throw new UsageError(USAGE);
  }
}

function parsed(args: readonly string[]): Readonly<{ action: string; folder: string; rest: readonly string[]; values: Values }> {
  const { values, positionals } = optionsOf(args);
  const [action, folder, ...rest] = positionals;
  if (!action || !folder || !Object.hasOwn(ACTIONS, action)) throw new UsageError(USAGE);
  const stray = Object.keys(values).find((name) => !TAKES[action]!.includes(name));
  if (stray) throw new UsageError(`${USAGE}\n  --${stray} não vale para "${action}"`);
  return { action, folder: resolve(folder), rest, values };
}

const defaults = {
  composition: () => import('../composition/episode.ts') as Promise<EpisodeComposition>,
  confirm: askYesNo,
  read: readSuggestions,
};

/** `gizzy episode <status|publish|part|full|next|blocks> <folder> …`: the parts of a long episode, their cuts and the AI's next part. */
export async function episodeCommand(args: readonly string[], overrides: AiOverrides = {}, dependencies: EpisodeDependencies = {}): Promise<void> {
  const { action, ...found } = parsed(args);
  await ACTIONS[action]!({ ...found, overrides, deps: { ...defaults, ...dependencies } });
}

export type { EpisodeComposition, EpisodeDependencies } from './episodeCall.ts';
