import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { ImageProgress, ImageReport } from '../../../application/use-cases/images/GenerateScenarioImages.ts';
import type { ImageSelection, ImageStatus } from '../../../application/use-cases/images/scenarioImageJobs.ts';
import { IMAGE_PROVIDERS, isImageProvider } from '../../../domain/ai/ImageProviderName.ts';
import { projectRepository } from '../composition.ts';
import type { AiOverrides } from '../composition/aiOverrides.ts';
import { dollars } from '../dollars.ts';
import { UsageError } from '../usage.ts';

// `gizzy images`: the scenario images made by an image AI. The composition part loads on demand.
const images = () => import('../composition/images.ts');
const USAGE = `uso: gizzy images <pasta> [--provider ${IMAGE_PROVIDERS.join('|')}] [--estimate] [--only <fala>] [--force <fala>]`;
const OPTIONS = { provider: { type: 'string' }, estimate: { type: 'boolean' }, only: { type: 'string' }, force: { type: 'string' } } as const;

type Options = Readonly<{ folder: string; provider?: string; estimate: boolean; selection: ImageSelection }>;

function parsed(args: readonly string[]) {
  try {
    return parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true });
  } catch {
    throw new UsageError(USAGE);
  }
}

// --only and --force both pick one scene: together they would contradict each other.
function optionsOf(args: readonly string[]): Options {
  const { values, positionals } = parsed(args);
  if (positionals.length !== 1 || (values.only && values.force)) throw new UsageError(USAGE);
  const selection = { only: values.only, force: values.force };
  return { folder: resolve(positionals[0]!), provider: values.provider, estimate: values.estimate ?? false, selection };
}

const STATUS_TEXT: Readonly<Record<ImageStatus, string>> = {
  pending: 'imagem gerada',
  current: 'já em dia',
  own: 'usa imagem própria (background.image aponta para outro arquivo; nada foi gerado)',
};

const showProgress = ({ done, total, lineId, status }: ImageProgress) => console.log(`cena da fala ${lineId} (${done}/${total}): ${STATUS_TEXT[status]}`);

const ownText = (own: number) => (own > 0 ? `, ${own} usa(m) imagem própria` : '');

const report = (folder: string, { generated, kept, own }: ImageReport) =>
  console.log(`${generated.length} gerada(s), ${kept.length} já em dia${ownText(own.length)} → ${resolve(folder, 'scenes')}\npróximo passo: gizzy check ${folder}`);

/** `gizzy images <folder>`: the estimate first; with --estimate nothing is called, otherwise the images are made. */
export async function imagesCommand(args: readonly string[], overrides: AiOverrides = {}): Promise<void> {
  const options = optionsOf(args);
  const project = await projectRepository().load(options.folder);
  const { scenarioImages, defaultImageProvider, keepImageProvider } = await images();
  const name = options.provider ?? defaultImageProvider(project, overrides);
  if (!isImageProvider(name)) throw new UsageError(`provedor "${name}" inválido (use ${IMAGE_PROVIDERS.join(', ')})`);
  const { generate, model } = scenarioImages(options.folder, name, overrides);
  const { pending, current, own, cost } = await generate.estimate(project, options.selection);
  console.log(`custo estimado (${name}, modelo ${model}): ${pending} imagem(ns) a gerar, até ${dollars(cost)}; ${current} já em dia${ownText(own)}`);
  if (options.estimate) return;
  await keepImageProvider(options.folder, name);
  report(options.folder, await generate.run(project, options.selection, showProgress));
}
