import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const ALLOWED_LICENCES = ['CC0-1.0', 'own'];
const entries = z.array(z.object({ id: z.string(), file: z.string(), licence: z.string(), sha256: z.string() }).passthrough());

function problemsOf(entry: z.infer<typeof entries>[number], folder: string): string[] {
  const problems: string[] = [];
  if (!ALLOWED_LICENCES.includes(entry.licence)) problems.push(`${entry.id}: licence "${entry.licence}" is not CC0-1.0 or own`);
  const path = join(folder, entry.file);
  if (!existsSync(path)) return [...problems, `${entry.id}: file ${entry.file} is missing`];
  if (createHash('sha256').update(readFileSync(path)).digest('hex') !== entry.sha256) problems.push(`${entry.id}: sha256 does not match ${entry.file}`);
  return problems;
}

/** Checks a manifest's `key` list against the audio files in `folder`; returns one message per problem (empty = clean). */
export function auditAudioLibrary(manifestPath: string, folder: string, key: string): string[] {
  const list = entries.parse(JSON.parse(readFileSync(manifestPath, 'utf8'))[key]);
  const listed = new Set(list.map((entry) => entry.file));
  const unlisted = readdirSync(folder).filter((name) => /\.(ogg|wav|mp3|opus|m4a|flac)$/i.test(name) && !listed.has(name));
  return [...list.flatMap((entry) => problemsOf(entry, folder)), ...unlisted.map((name) => `${name}: file has no manifest entry`)];
}
