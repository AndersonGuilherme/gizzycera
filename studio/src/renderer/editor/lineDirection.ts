/** The longest voice direction a line takes, as the core's script schema says. */
export const DIRECTION_MAX = 120;

/** The line's `direction` after typing `value`: kept as typed (cut at the limit), removed when left blank. */
export function directionEdit(value: string): string | undefined {
  if (value.trim() === '') return undefined;
  return value.slice(0, DIRECTION_MAX);
}
