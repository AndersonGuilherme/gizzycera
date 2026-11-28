import type { CastCatalog, CastChoice, CharacterFile } from '../../../shared/cast.ts';
import type { MediaFiles } from '../../ports/MediaCore.ts';
import { translate } from '../../text.ts';
import { StudioError } from '../StudioError.ts';
import { PLAIN_ID } from './projectJson.ts';

const DEFAULT_RIG = 'gizzy';
const FALLBACK_VOICE = 'vivian';

/**
 * A character drawn from scratch: the rig asked for (an extra made to talk keeps its animal's rig and parameters),
 * else gizzy with its defaults; the first local voice of the catalog (core lists the clearest pt-BR voices first)
 * with the language's style; neutral. Core checks it before it is written.
 */
export function blankCharacter(choice: CastChoice, catalog: CastCatalog, language: 'pt-BR' | 'en'): CharacterFile {
  const id = plainIdOf(choice.id);
  const voice = { id: catalog.qwenVoices[0] ?? FALLBACK_VOICE, style: catalog.styles[language] };
  return { id, name: (choice.name ?? '').trim() || id, rig: choice.rig ?? DEFAULT_RIG, parameters: { ...choice.parameters }, voice, defaultExpression: 'neutral' };
}

function plainIdOf(given: string | undefined): string {
  const id = (given ?? '').trim().toLowerCase();
  if (!PLAIN_ID.test(id)) throw new StudioError('invalid-request', translate('cast.badId'));
  return id;
}

const FIRST_SUFFIX = 2;

// The first `<id>-2`, `<id>-3`… with no file in cast/ and not in the cast.
async function freeIdLike(files: MediaFiles, folder: string, { id, cast, suffix = FIRST_SUFFIX }: Readonly<{ id: string; cast: readonly string[]; suffix?: number }>): Promise<string> {
  const candidate = `${id}-${suffix}`;
  if (!cast.includes(candidate) && !(await files.exists(folder, `cast/${candidate}.json`))) return candidate;
  return freeIdLike(files, folder, { id, cast, suffix: suffix + 1 });
}

/**
 * A character made on a rig (an extra made to talk) is never laid over a file left in cast/ by a character taken out
 * of the project: that old character would come back in its place. Refused, with a free id to use.
 */
export async function refuseLeftOver(files: MediaFiles, folder: string, { id, cast }: Readonly<{ id: string; cast: readonly string[] }>): Promise<void> {
  if (!(await files.exists(folder, `cast/${id}.json`))) return;
  const free = await freeIdLike(files, folder, { id, cast });
  throw new StudioError('invalid-request', translate('cast.leftOver', { id, free }));
}
