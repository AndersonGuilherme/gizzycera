import type { Audience } from '../../shared/projects.ts';

/** A track of core's music pack, with the absolute path of its audio file. */
export type PackTrack = Readonly<{
  id: string;
  names: Readonly<{ 'pt-BR': string; en: string }>;
  moods: readonly string[];
  seconds: number;
  audiences: readonly Audience[];
  defaultFor?: readonly Audience[];
  path: string;
}>;

/** A sound effect a script may ask for (`sfx`), with the absolute path of its bundled audio file. */
export type PackEffect = Readonly<{ id: string; path: string }>;

/**
 * Core's bundled music pack (core/library/music): its tracks and the folder the preview plays them from; and core's
 * sound effects (public/sounds), each to hear in the script editor before choosing it.
 */
export interface MusicPack {
  tracks(): Promise<readonly PackTrack[]>;
  folder(): Promise<string>;
  effects(): Promise<readonly PackEffect[]>;
  effectsFolder(): Promise<string>;
}

/** An audio file the person chose: its name and its bytes. */
export type ChosenMusic = Readonly<{ name: string; bytes: Uint8Array }>;

/** Asks the person for an own music file (the system dialog, the formats core accepts); null when they close it. */
export interface MusicFilePicker {
  pickMusic(): Promise<ChosenMusic | null>;
}
