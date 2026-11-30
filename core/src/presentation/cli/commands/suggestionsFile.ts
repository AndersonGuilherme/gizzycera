import { open } from 'node:fs/promises';
import { REVISION_LIMITS } from '../../../domain/idea/ScriptRevision.ts';

const TOO_LONG = `os comentários têm no máximo ${REVISION_LIMITS.suggestions} caracteres (resuma ou escolha os melhores)`;
// 4 bytes per character is the most UTF-8 needs; one more byte tells that the file is longer.
const MOST_BYTES = REVISION_LIMITS.suggestions * 4 + 1;

/** Refuses suggestions over the limit, after trimming (a trailing newline does not count). */
export function limited(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length > REVISION_LIMITS.suggestions) throw new Error(TOO_LONG);
  return trimmed;
}

async function bounded(path: string): Promise<Buffer> {
  const file = await open(path, 'r');
  try {
    const { bytesRead, buffer } = await file.read(Buffer.alloc(MOST_BYTES), 0, MOST_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

/** The suggestions file, reading at most a bounded number of bytes (a huge file is refused, not loaded). */
export async function readSuggestions(path: string): Promise<string> {
  const bytes = await bounded(path);
  if (bytes.length >= MOST_BYTES) throw new Error(TOO_LONG);
  return limited(bytes.toString('utf8'));
}
