import { readFile } from 'node:fs/promises';
import { realPathInside } from './insideProject.ts';

function readFailure(path: string, error: unknown): Error {
  const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
  return new Error(missing ? `${path}: arquivo não encontrado` : `${path}: JSON inválido (${(error as Error).message})`);
}

/** The JSON of a file; a readable error when it is missing or not JSON. */
export async function readJson(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw readFailure(path, error);
  }
}

/**
 * The JSON of an optional file of the project (`idea.json`, `episode.json`), read at its real path inside the folder:
 * `undefined` only when it is missing; a broken one is a readable error.
 */
export async function optionalJsonIn(folder: string, file: string): Promise<unknown> {
  const path = realPathInside(folder, file);
  const text = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => (error.code === 'ENOENT' ? undefined : Promise.reject(readFailure(path, error))));
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch (error) {
    throw readFailure(path, error);
  }
}
