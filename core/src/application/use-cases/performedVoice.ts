import type { SoundEffect } from '../../domain/sound/SoundEffectIds.ts';
import { SOUND_RATE, synthesizedSound } from '../../domain/sound/SynthesizedSounds.ts';
import { Audio } from '../../domain/speech/Audio.ts';
import { Envelope } from '../../domain/speech/Envelope.ts';
import { VisemeMap } from '../../domain/speech/Visemes.ts';
import { Fps } from '../../domain/values/Time.ts';
import type { Phonemizer } from '../ports/Phonemizer.ts';
import type { VoiceRequest } from '../ports/VoiceProvider.ts';
import { voiceFile, type VoiceStore } from '../ports/VoiceStore.ts';
import { hexDigest } from './hexDigest.ts';

/**
 * What a line a sound effect performs is made from: the effect and a digest of its samples (a changed recipe makes the
 * voice stale), the words its mouth shapes follow (through the lexicon, as the visemes are) and the language.
 */
export async function performedHash(request: VoiceRequest, effect: SoundEffect, samples: Float32Array = synthesizedSound(effect)): Promise<string> {
  const sound = await hexDigest('SHA-1', new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength));
  return hexDigest('SHA-1', ['sfx', effect, sound, request.text, request.language.code()].join('|'));
}

type Performance = Readonly<{ request: VoiceRequest; hash: string; effect: SoundEffect }>;
type Tools = Readonly<{ phonemizer: Phonemizer; store: VoiceStore }>;

/**
 * Saves the voice of a line a sound effect performs: the effect itself (brought to the voices' level), its envelope
 * moving the mouth and the visemes of the line's words spread over it, as for a short spoken line. No voice is asked.
 */
export async function savePerformedVoice(tools: Tools, { request, hash, effect }: Performance): Promise<void> {
  const audio = Audio.of(synthesizedSound(effect), SOUND_RATE).normalized();
  const envelope = Envelope.measure(audio, Fps.DEFAULT);
  const ipa = await tools.phonemizer.ipa(request.text, request.language);
  const visemes = VisemeMap.for(request.language).convert(ipa).spreadOver(envelope.voicedFrames());
  const record = { file: voiceFile(request.lineId), hash, durationSeconds: audio.duration().value(), envelope: envelope.toJson(), visemes };
  await tools.store.save(request.lineId, record, audio);
}
