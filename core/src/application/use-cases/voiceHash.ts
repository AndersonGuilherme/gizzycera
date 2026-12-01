import type { Project } from '../../domain/project/Project.ts';
import type { Line } from '../../domain/script/Line.ts';
import type { Character } from '../../domain/cast/Character.ts';
import { deliveryPace, deliveryStyle } from '../../domain/speech/LineDelivery.ts';
import { linePauseOf } from '../../domain/timeline/LinePause.ts';
import { speechTargetOf } from '../../domain/speech/SpeechTarget.ts';
import type { VoiceRequest, VoiceProvider } from '../ports/VoiceProvider.ts';
import { hexDigest } from './hexDigest.ts';
import { performedHash } from './performedVoice.ts';
import { silenceHash } from './silentVoice.ts';
import type { SoundEffect } from '../../domain/sound/SoundEffectIds.ts';

/**
 * What the voice of a line would be made from now, and its hash (compared with the saved one). `target`: the words per
 * second a generated line of a project with an audience is sped up to; absent for an own recording or without audience.
 * `effect`: the sound effect that performs the line instead of a voice (no voice is asked for it); `silence`: the seconds
 * of a silent line (no voice either).
 */
export type CurrentVoice = Readonly<{ request: VoiceRequest; hash: string; target?: number; effect?: SoundEffect; silence?: number }>;
type Source = Readonly<{ request: VoiceRequest; fingerprint: string; target: number | undefined }>;

const sha1 = (text: string): Promise<string> => hexDigest('SHA-1', text);

// How the line is said, by provider: Qwen and Gemini follow a style built from the line (unless voice.emotion is false),
// which asks for a lively pace when the project has an audience; Kokoro takes a speed. The other voices get the
// character style as it is, so their hashes do not change.
function delivery(project: Project, line: Line, character: Character): Pick<VoiceRequest, 'style' | 'pace'> {
  const { provider, emotion, pace } = project.voice();
  const { style } = character.voice();
  const styled = provider === 'qwen' || provider === 'gemini';
  if (styled && emotion !== false) return { style: deliveryStyle(line, { style, personality: character.personality(), paced: project.audience() !== undefined }, project.language()) };
  if (provider === 'kokoro') return { style, pace: deliveryPace(line, pace ?? 1) };
  return { style };
}

function lineRequest(project: Project, line: Line): VoiceRequest {
  const cast = project.cast();
  const character = cast.character(line.speaker());
  const { id, pitch } = character.voice();
  const lexicon = project.lexicon();
  const extra = pitch === undefined ? {} : { pitch };
  return { lineId: line.id(), text: lexicon.apply(line.pronunciation()), voice: id, language: project.language(), ...delivery(project, line, character), ...extra };
}

// The audience's own line pause counts too for a generated line (kids and general differ); without audience, or for the
// person's own recording (no target), the hash stays as it was.
function pauseField(project: Project, linePause: number | undefined, paced: boolean): string {
  if (linePause === undefined && !paced) return '';
  return `pause ${linePauseOf(linePause, project.audience())}`;
}

// Changing any of these fields re-records the line; the rest (pose, scene...) does not touch the voice. The model and
// the provider fingerprint (a recording take) go in only when present, so the hash of a line without them is unchanged.
// A line's direction reaches the hash through the style of the voices that read it (Qwen, Gemini), and only there.
function lineHash(project: Project, line: Line, source: Source): Promise<string> {
  const { provider, model, linePause } = project.voice();
  const { request, fingerprint, target } = source;
  const language = request.language;
  const fields = [line.text(), request.text, request.voice, request.style ?? '', language.code(), provider];
  const tuning = [pauseField(project, linePause, target !== undefined), request.pace === undefined ? '' : `pace ${request.pace}`, request.pitch === undefined ? '' : `pitch ${request.pitch}`];
  const extras = [model, fingerprint, ...tuning, target === undefined ? '' : `target ${target}`].filter((field) => field);
  return sha1([...fields, ...extras].join('|'));
}

// The pace a generated line aims at: the audience's, scaled by the character (a slow turtle aims lower). The person's own
// recording is never sped up, so it has none (and its hash does not change with the audience).
async function paceTarget(project: Project, line: Line, source: Readonly<{ voice: VoiceProvider; request: VoiceRequest }>): Promise<number | undefined> {
  const target = speechTargetOf(project.audience(), project.language());
  if (target === undefined || (await source.voice.recorded?.(source.request)) === true) return undefined;
  const { paceScale } = project.cast().character(line.speaker()).voice();
  return Math.round(target * (paceScale ?? 1) * 100) / 100;
}

// A line nothing speaks: a silence (made from its seconds) or a sound effect; `undefined` when a voice says the line.
async function unvoiced(line: Line, request: VoiceRequest): Promise<CurrentVoice | undefined> {
  const silence = line.silence();
  if (silence !== undefined) return { request, hash: await silenceHash(silence), silence };
  const effect = line.performedBy()?.sfx;
  if (effect !== undefined) return { request, hash: await performedHash(request, effect), effect };
  return undefined;
}

/** The request of the line for the project voice and its hash: the same line, voice and settings give the same hash. */
export async function currentVoice(project: Project, line: Line, voice: VoiceProvider): Promise<CurrentVoice> {
  const request = lineRequest(project, line);
  const performed = await unvoiced(line, request);
  if (performed !== undefined) return performed;
  const fingerprint = (await voice.fingerprint?.(request)) ?? '';
  const target = await paceTarget(project, line, { voice, request });
  const hash = await lineHash(project, line, { request, fingerprint, target });
  return target === undefined ? { request, hash } : { request, hash, target };
}
