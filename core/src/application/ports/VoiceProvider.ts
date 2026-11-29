import type { CostEstimate } from '../../domain/ai/CostEstimate.ts';
import type { Audio } from '../../domain/speech/Audio.ts';
import type { Language } from '../../domain/values/Language.ts';

/**
 * `text` is what the voice says (the line pronunciation); `lineId` identifies the line (own recording, seed); `pace`:
 * the speed for the voices that take one (1 = their own); `pitch`: semitones the saved line is raised or lowered.
 */
export type VoiceRequest = Readonly<{ lineId: string; text: string; voice: string; language: Language; style?: string; pace?: number; pitch?: number }>;

export interface VoiceProvider {
  generate(request: VoiceRequest): Promise<Audio>;
  /**
   * What, beyond the request, decides the audio of the line (a recording: the content of its file), so that a change
   * there generates the line again. Absent or empty: nothing beyond the request.
   */
  fingerprint?(request: VoiceRequest): Promise<string>;
  /** True when the line comes from the person's own recording: never sped up. Absent: false. */
  recorded?(request: VoiceRequest): Promise<boolean>;
  /** What generating the line costs, before calling (the text the service bills, its model). Absent: free (local). */
  estimate?(request: VoiceRequest): CostEstimate;
}
