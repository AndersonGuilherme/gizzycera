// A prop's own details in the script: its size (`scale`), the text on it (`label`) and who holds it (`at.of`).
type Json = Readonly<Record<string, unknown>>;

/** What the prop row shows: the size (1: as drawn), the label's text ('' none) and the holder (none: on stage). */
export type PropDetails = Readonly<{ scale: number; label: string; labelFields: Json; holder: string | undefined }>;

/** The sizes offered (core accepts a scale above 0 and up to 3). */
export const SCALES = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
const [SMALLEST, LARGEST] = [0.1, 3];
/** Core's longest label (ObjectLabel's LONGEST_LABEL). */
const LONGEST_LABEL = 40;

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});
const textOf = (value: unknown) => (typeof value === 'string' ? value : undefined);

export function propDetailsOf(element: Json): PropDetails {
  const scale = typeof element.scale === 'number' ? element.scale : 1;
  const labelFields = objectOf(element.label);
  return { scale, label: textOf(labelFields.text) ?? '', labelFields, holder: textOf(objectOf(element.at).of) };
}

/** The size as a patch: 1 (or no number) leaves the field out. */
export const scalePatch = (scale: number): Json => ({ scale: !Number.isFinite(scale) || scale === 1 ? undefined : Math.min(LARGEST, Math.max(SMALLEST, scale)) });

/** The label's text as a patch, keeping its other fields (area, colour, card); an empty text takes the label out. */
export function labelPatch(current: unknown, text: string): Json {
  if (text.trim() === '') return { label: undefined };
  return { label: { ...objectOf(current), text: text.slice(0, LONGEST_LABEL) } };
}

/** A prop is either held by someone (`at`) or stands at a place (`position`), never both (core asks for one). */
export function holderPatch(holder: string | undefined, place: unknown): Json {
  if (holder) return { at: { of: holder }, position: undefined };
  return { at: undefined, position: place ?? 'center' };
}
