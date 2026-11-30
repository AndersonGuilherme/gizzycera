import { isTextProvider, TEXT_PROVIDERS, type TextProviderName } from '../../../domain/ai/TextProviderName.ts';
import { UsageError } from '../usage.ts';
import { dollars } from '../dollars.ts';
import type { ScriptEstimate } from '../../../application/use-cases/script/GenerateScript.ts';
import { limited } from './suggestionsFile.ts';
import { USAGE, type Call, type Revised, type ReviseRequest, type Reviser } from './episodeCall.ts';

function providerOf(name: string | undefined): TextProviderName | undefined {
  if (name === undefined) return undefined;
  if (!isTextProvider(name)) throw new UsageError(`provedor "${name}" inválido (use ${TEXT_PROVIDERS.join(', ')})`);
  return name;
}

// The audience's comments are read from the file as they are: data for the use case, never a command line.
async function suggestionsOf(kind: ReviseRequest['kind'], call: Call): Promise<string | undefined> {
  const { suggestions } = call.values;
  if (kind === 'blocks' && suggestions !== undefined) throw new UsageError(USAGE);
  if (kind === 'blocks') return undefined;
  if (suggestions === undefined) throw new UsageError(`${USAGE}\n  next precisa de --suggestions=<arquivo.txt> (os comentários do público)`);
  const text = await call.deps.read(suggestions).catch((error: Error) => {
    throw new Error(`${suggestions}: não foi possível ler (${error.message})`);
  });
  return limited(text);
}

async function requestOf(kind: ReviseRequest['kind'], call: Call): Promise<ReviseRequest> {
  if (call.rest.length > 0) throw new UsageError(USAGE);
  const suggestions = await suggestionsOf(kind, call);
  const provider = providerOf(call.values.provider);
  return { kind, folder: call.folder, ...(provider ? { provider } : {}), ...(suggestions === undefined ? {} : { suggestions }) };
}

function estimateLine({ provider, model }: Reviser, { firstCall, maximum }: ScriptEstimate): string {
  return `custo estimado (${provider}, modelo ${model}): até ${dollars(firstCall)} na primeira chamada, até ${dollars(maximum)} com 3 correções`;
}

function reportLines(folder: string, done: Revised): string[] {
  const { lines, parts, repairs, usage } = done;
  return [
    `roteiro: ${lines} fala(s), ${parts} parte(s), ${repairs} rodada(s) de correção → ${folder}`,
    `uso: ${usage.calls} chamada(s), ${usage.inputTokens} tokens de entrada, ${usage.outputTokens} de saída`,
    `próximo passo: gizzy check ${folder}`,
  ];
}

/** `gizzy episode next|blocks`: the estimate first, then (unless `--yes`) the person confirms; then the AI's answer is saved. */
export async function reviseAction(kind: ReviseRequest['kind'], call: Call): Promise<void> {
  const reviser = await (await call.deps.composition()).revise(await requestOf(kind, call), call.overrides);
  console.log(estimateLine(reviser, await reviser.estimate()));
  const go = call.values.yes === true || (await call.deps.confirm('Chamar a IA agora?'));
  if (!go) return console.log('cancelado: nada foi chamado nem salvo');
  reportLines(call.folder, await reviser.run()).forEach((line) => console.log(line));
}
