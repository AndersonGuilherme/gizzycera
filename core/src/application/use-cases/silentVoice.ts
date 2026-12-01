import { SOUND_RATE } from '../../domain/sound/SynthesizedSounds.ts';
import { Audio } from '../../domain/speech/Audio.ts';
import { Envelope } from '../../domain/speech/Envelope.ts';
import { Fps } from '../../domain/values/Time.ts';
import type { Phonemizer } from '../ports/Phonemizer.ts';
import type { VoiceRequest } from '../ports/VoiceProvider.ts';
import type { SoundEffect } from '../../domain/sound/SoundEffectIds.ts';
import { voiceFile, type VoiceStore } from '../ports/VoiceStore.ts';
import { hexDigest } from './hexDigest.ts';
import { savePerformedVoice } from './performedVoice.ts';

/** A silent line is made from its seconds alone: its text is never heard (it only places the beats). */
export const silenceHash = (seconds: number): Promise<string> => hexDigest('SHA-1', ['silence', seconds].join('|'));

type Tools = Readonly<{ phonemizer: Phonemizer; store: VoiceStore }>;
type Silent = Readonly<{ lineId: string; hash: string; silence: number }>;
/** What the voice stage knows of a line (see `CurrentVoice`): what performs it instead of a voice, if anything. */
type Unvoiced = Readonly<{ request: VoiceRequest; hash: string; effect?: SoundEffect; silence?: number }>;

/**
 * Saves the voice of a silent line: a silent wav as long as its silence (the timeline, the render and the cuts read it as
 * any line's voice), the mouth at rest over it, no words (so no caption).
 */
export async function saveSilentVoice(store: VoiceStore, { lineId, hash, silence }: Silent): Promise<void> {
  const audio = Audio.of(new Float32Array(Math.round(silence * SOUND_RATE)), SOUND_RATE);
  const envelope = Envelope.measure(audio, Fps.DEFAULT).toJson();
  const record = { file: voiceFile(lineId), hash, durationSeconds: audio.duration().value(), envelope, visemes: 'X'.repeat(envelope.length) };
  await store.save(lineId, record, audio);
}

/** Saves the voice of a line nothing speaks (a sound effect or a silence) and says so; `undefined` when a voice must say it. */
export function savedWithoutVoice(tools: Tools, { request, hash, effect, silence }: Unvoiced): Promise<void> | undefined {
  if (effect !== undefined) return savePerformedVoice(tools, { request, hash, effect });
  return silence === undefined ? undefined : saveSilentVoice(tools.store, { lineId: request.lineId, hash, silence });
}

/** True when no voice is asked for the line (it costs nothing). */
export const withoutVoice = ({ effect, silence }: Unvoiced): boolean => effect !== undefined || silence !== undefined;
