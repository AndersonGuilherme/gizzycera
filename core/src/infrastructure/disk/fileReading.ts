import { readFile } from 'node:fs/promises';
import type { z } from 'zod';
import type { ProblemCollector } from '../schema/errorMessages.ts';
import { OutsideProjectError, realPathInside } from './insideProject.ts';

/** `label`: the name problems are reported under, when it is not `file` (a path given from outside the folder). */
type Source = Readonly<{ folder: string; file: string; collector: ProblemCollector; label?: string }>;
const named = (source: Source): string => source.label ?? source.file;

function failureReason(error: unknown): string {
  if (error instanceof OutsideProjectError) return error.message;
  const code = (error as NodeJS.ErrnoException).code;
  return code === 'ENOENT' ? 'arquivo não encontrado' : `não foi possível ler (${String(error)})`;
}

function parsed(text: string, source: Source): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    source.collector.add({ file: named(source), path: '', message: `JSON inválido (${String(error)})` });
    return undefined;
  }
}

async function readJson(source: Source): Promise<unknown> {
  try {
    return parsed(await readFile(realPathInside(source.folder, source.file), 'utf8'), source);
  } catch (error) {
    source.collector.add({ file: named(source), path: '', message: failureReason(error) });
    return undefined;
  }
}

/** Reads and validates a JSON file from the project folder; problems go to the collector and the result is `undefined`. */
export async function readValidated<T>(source: Source, schema: z.ZodType<T, unknown>): Promise<T | undefined> {
  const content = await readJson(source);
  if (content === undefined) return undefined;
  // `reportInput`: the pt-BR messages say what came (zod 4 leaves the refused input out by default).
  const result = schema.safeParse(content, { reportInput: true });
  if (result.success) return result.data;
  source.collector.addFromZod(named(source), result.error.issues);
  return undefined;
}
