import type { Pauses } from './sentencePauses.ts';

export type ExternalSettings = Readonly<{ elevenLabsModel: string; fishModel: string; geminiModel: string; pauses: Pauses }>;
type Environment = Readonly<Record<string, string | undefined>>;
type Warn = (message: string) => void;

// Measured in the motor: the voice adds ~0.3 s of its own, so 0.15 s gives ~450 ms between sentences; with the
// sentence end guaranteed, the voice already pauses ~160–260 ms at commas.
const DEFAULT_SENTENCE_PAUSE = 0.15;
const DEFAULT_COMMA_PAUSE = 0;

// The GIZZY_* name, then the motor name, then the default.
const textOf = (env: Environment, [name, motorName]: readonly [string, string], fallback: string) => env[name] ?? env[motorName] ?? fallback;

// A model name that is blank (an empty or whitespace-only variable) counts as unset: the next name, then the default.
const nonBlank = (value: string | undefined) => (value?.trim() ? value : undefined);
const modelOf = (env: Environment, names: readonly string[], fallback: string) => names.map((name) => nonBlank(env[name])).find((value) => value !== undefined) ?? fallback;

// A pause that is not a number of seconds keeps the default, with a warning.
function secondsOf(text: string, fallback: number, source: Readonly<{ name: string; warn: Warn }>): number {
  const seconds = Number(text);
  if (text.trim() !== '' && Number.isFinite(seconds) && seconds >= 0) return seconds;
  source.warn(`${source.name}="${text}" não é um número de segundos; usando ${fallback}`);
  return fallback;
}

const pauseOf = (env: Environment, names: readonly [string, string], context: Readonly<{ fallback: number; warn: Warn }>) =>
  secondsOf(textOf(env, names, String(context.fallback)), context.fallback, { name: names[0], warn: context.warn });

/** The voice service settings from the environment (GIZZY_* names; the motor names still work). */
export function externalSettings(env: Environment, warn: Warn = (message) => console.warn(`AVISO: ${message}`)): ExternalSettings {
  return {
    elevenLabsModel: modelOf(env, ['GIZZY_ELEVENLABS_MODEL', 'ELEVEN_MODEL'], 'eleven_multilingual_v2'),
    fishModel: modelOf(env, ['GIZZY_FISH_MODEL', 'FISH_MODEL'], 's1'),
    geminiModel: modelOf(env, ['GIZZY_GEMINI_VOICE_MODEL'], 'gemini-3.8-flash-tts'),
    pauses: {
      sentence: pauseOf(env, ['GIZZY_SENTENCE_PAUSE', 'PAUSA_PONTO'], { fallback: DEFAULT_SENTENCE_PAUSE, warn }),
      comma: pauseOf(env, ['GIZZY_COMMA_PAUSE', 'PAUSA_VIRGULA'], { fallback: DEFAULT_COMMA_PAUSE, warn }),
    },
  };
}
