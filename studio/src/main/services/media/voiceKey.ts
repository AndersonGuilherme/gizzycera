import type { PaidVoice } from '../../../shared/cast.ts';
import type { MediaFiles } from '../../ports/MediaCore.ts';
import type { ProjectDisk } from '../../ports/ProjectDisk.ts';
import { translate } from '../../text.ts';
import { StudioError } from '../StudioError.ts';
import { projectVoiceOf } from './castFiles.ts';
import { projectOf } from './projectJson.ts';

/** `keyOf` reads a paid voice's key in main; `needsKey` false in rehearsal mode. */
export type KeyParts = Readonly<{ disk: ProjectDisk; files: MediaFiles; keyOf: (service: PaidVoice) => Promise<string | undefined>; needsKey: boolean }>;

const PAID: readonly string[] = ['elevenlabs', 'fish', 'gemini'];
const isPaid = (provider: string): provider is PaidVoice => PAID.includes(provider);

// A line with the person's own take (recordings/<id>.wav) is made from it: no paid voice is asked, so no key is needed.
async function someUntaken(parts: KeyParts, folder: string, ids: readonly string[]): Promise<boolean> {
  const taken = await Promise.all(ids.map((id) => parts.files.exists(folder, `recordings/${id}.wav`)));
  return taken.some((each) => !each);
}

/**
 * The key a voice job over `ids` passes to core: the paid project voice's, read in main. It is required only when some
 * of those lines has no take (a recorded line never needs the key, so it is made at once and counts as made).
 */
export async function voiceKeyFor(parts: KeyParts, folder: string, ids: readonly string[]): Promise<string | undefined> {
  const { provider } = projectVoiceOf(await projectOf(parts.disk, folder));
  if (!isPaid(provider)) return undefined;
  const key = await parts.keyOf(provider);
  if (key !== undefined || !parts.needsKey || !(await someUntaken(parts, folder, ids))) return key;
  throw new StudioError('invalid-request', translate('voices.noKey', { provider }));
}
