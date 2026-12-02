/** The choice that opens a text box: the person writes their own tone or audience. */
export const OTHER = 'other';

/** What a select with "Outro…" shows: the option chosen (`''` none yet) and the text of "Outro…". */
export type Choice = Readonly<{ choice: string; other: string }>;
type Labels = Readonly<Record<string, string>>;

const optionWith = (text: string, labels: Labels) => Object.keys(labels).find((option) => labels[option] === text.trim());

/**
 * The choice a value is: the option whose label it is, else "Outro…" with the value as its text. `otherOpen`: the
 * person chose "Outro…" (its box stays open even before anything is typed, and keeps the text to edit).
 */
export function choiceOf(value: string, labels: Labels, otherOpen: boolean): Choice {
  if (otherOpen) return { choice: OTHER, other: value };
  if (value.trim() === '') return { choice: '', other: '' };
  return { choice: optionWith(value, labels) ?? OTHER, other: optionWith(value, labels) ? '' : value };
}

/** The value the idea gets: the label of the option, the text typed for "Outro…", or nothing. */
export function valueOf(choice: string, other: string, labels: Labels): string {
  if (choice === OTHER) return other;
  return labels[choice] ?? '';
}
