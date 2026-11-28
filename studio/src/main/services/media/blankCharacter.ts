import type { CastCatalog, CastChoice, CharacterFile } from '../../../shared/cast.ts';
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
