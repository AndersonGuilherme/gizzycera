import type { Audience } from '../project/Audience.ts';

export const MOODS = ['happy', 'playful', 'curious', 'adventure', 'calm', 'tender', 'tense', 'sad', 'epic', 'funny'] as const;
export type Mood = (typeof MOODS)[number];

/** One bundled music track: where it came from and the licence that lets us ship it. */
export type MusicTrack = Readonly<{
  id: string;
  names: { 'pt-BR': string; en: string };
  moods: readonly Mood[];
  seconds: number;
  loopable: boolean;
  /** Audiences whose videos this track's tone suits (e.g. no horror bed under a kids' cartoon). */
  audiences: readonly Audience[];
  defaultFor?: readonly Audience[];
  file: string;
  source: string;
  author?: string;
  licence: 'CC0-1.0' | 'own';
  url?: string;
  sha256: string;
}>;
