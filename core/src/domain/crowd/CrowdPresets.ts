/**
 * Background crowds: simple extras behind the cast (no voice, no name, never cast members). A preset says where they
 * are and how they sit or stand; the optional `mood` (calm, sad, cheering) changes what they do, and a beat may change it.
 */
export const CROWD_PRESETS = ['classroom', 'audience', 'bus', 'street', 'festival'] as const;
export type CrowdPreset = (typeof CROWD_PRESETS)[number];

/** `calm` is the preset's own idle motion (the same as no mood); `sad` sits with heads down; `cheering` jumps, arms up. */
export const CROWD_MOODS = ['calm', 'sad', 'cheering'] as const;
export type CrowdMood = (typeof CROWD_MOODS)[number];

/** How the extras dress: `modern` (shirts and trousers, the same as none), `medieval` (knee tunics, hose, hoods, veils) or `friars` (white habit, black cape, tonsure). */
export const CROWD_LOOKS = ['modern', 'medieval', 'friars'] as const;
export type CrowdLook = (typeof CROWD_LOOKS)[number];

/** A scene's crowd: `density` 0–1 (default 0.6) scales how many come; `seed` picks another arrangement; `look` their clothes. */
export type CrowdJson = Readonly<{ preset: CrowdPreset; density?: number; seed?: string; mood?: CrowdMood; look?: CrowdLook }>;

/**
 * At most 18 figures, cycles at or under 1 Hz, at most 3 rows, each 0.32–0.52 of a person's height (smaller than the
 * plan's 0.45–0.8: at that size the front row stood shoulder to shoulder with the cast and read as more cast).
 */
export const CROWD_LIMITS = { figures: 18, hertz: 1, rows: 3, minScale: 0.32, maxScale: 0.52 } as const;

/** The preset's idle motion: heads bobbing now and then, claps and cheers in turns, a slow sway, or all rocking together. */
export type CrowdMotion = 'clap' | 'bob' | 'sway' | 'rock';

/**
 * How a preset fills the background: figures per row, back row first, in 16:9 (`wide`) and 9:16 (`tall`); `seated` on
 * seats (desks, tiers, bus seats) or standing; `back` when the camera sees the backs of their heads (a class from the back).
 */
export type CrowdPresetFacts = Readonly<{
  rows: Readonly<{ wide: readonly number[]; tall: readonly number[] }>; seated: boolean; back: boolean; motion: CrowdMotion;
}>;

export const CROWD_PRESET_FACTS: Readonly<Record<CrowdPreset, CrowdPresetFacts>> = {
  classroom: { rows: { wide: [6, 6], tall: [3, 3] }, seated: true, back: true, motion: 'bob' },
  audience: { rows: { wide: [6, 6, 6], tall: [4, 4, 3] }, seated: true, back: false, motion: 'clap' },
  bus: { rows: { wide: [6], tall: [3] }, seated: true, back: false, motion: 'rock' },
  street: { rows: { wide: [7, 6], tall: [4, 3] }, seated: false, back: false, motion: 'sway' },
  festival: { rows: { wide: [9, 8], tall: [6, 5] }, seated: false, back: false, motion: 'sway' },
};

/** Without a density a crowd fills 60 % of its places. */
export const DEFAULT_CROWD_DENSITY = 0.6;

/** Whether a value is a drawable crowd: it names a known preset (a mood-only beat on a scene with no crowd is not one). */
export function isCrowd(value: unknown): value is CrowdJson {
  const preset = typeof value === 'object' && value !== null ? (value as { preset?: unknown }).preset : undefined;
  return (CROWD_PRESETS as readonly unknown[]).includes(preset);
}
