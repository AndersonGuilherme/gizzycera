import type { ProjectVoice } from '../../../shared/cast.ts';
import type { SampleVoice } from '../../ports/MediaCore.ts';
import { translate } from '../../text.ts';
import { StudioError } from '../StudioError.ts';
import { modelNeeded, type LocalVoiceReady } from './localVoice.ts';
import { voiceSourceOf, type VoiceSourceParts } from './voiceSource.ts';

export type SampleParts = VoiceSourceParts & Readonly<{ localVoiceReady: LocalVoiceReady }>;

// The local voice is never downloaded for a sample: its model (that size; the configured one for a stand-in) must be there.
async function requireLocal(parts: SampleParts, model: ProjectVoice['model']): Promise<void> {
  if (!(await parts.localVoiceReady(model))) throw modelNeeded();
}

/**
 * Who says a cast sample: the local voice with the project's model; a paid service with its key; or, without the key or
 * with the AI for voices off, the free local voice in its place (nothing billed). A recording project has no sample.
 */
export async function sampleVoiceOf(parts: SampleParts, { provider, model }: ProjectVoice): Promise<SampleVoice> {
  if (provider === 'recording') throw new StudioError('unavailable', translate('cast.sampleOfRecording'));
  if (provider === 'qwen') return requireLocal(parts, model).then(() => ({ provider, model }));
  const { key, freeVoice } = await voiceSourceOf(parts, provider);
  if (freeVoice === null) return { provider, key };
  await requireLocal(parts, undefined);
  return { provider, localStandIn: true };
}
