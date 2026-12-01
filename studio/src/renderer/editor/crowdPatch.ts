type Json = Readonly<Record<string, unknown>>;

/** One change in the crowd fields: the preset (none removes the crowd), the mood (none: the preset's calm), or how many. */
export type CrowdEdit = Readonly<{ preset: string | undefined }> | Readonly<{ mood: string | undefined }> | Readonly<{ density: number }>;

const objectOf = (value: unknown): Json | undefined =>
  (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined);
const without = (json: Json, key: string): Json => Object.fromEntries(Object.entries(json).filter(([field]) => field !== key));
// Tenths between 0 and 1, as the slider steps.
const tenths = (density: number): number => Math.round(Math.min(1, Math.max(0, density)) * 10) / 10;

/**
 * The scene patch for a crowd edit: a preset keeps the other crowd fields, "none" removes the crowd; an unset mood
 * removes the key. A mood or density with no crowd changes nothing.
 */
export function crowdPatch(crowd: unknown, edit: CrowdEdit): Readonly<{ crowd: Json | undefined }> {
  const current = objectOf(crowd);
  if ('preset' in edit) return { crowd: edit.preset === undefined ? undefined : { ...current, preset: edit.preset } };
  if (current === undefined) return { crowd: undefined };
  if ('mood' in edit) return { crowd: edit.mood === undefined ? without(current, 'mood') : { ...current, mood: edit.mood } };
  return { crowd: { ...current, density: tenths(edit.density) } };
}
