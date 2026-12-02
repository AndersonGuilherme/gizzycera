// The duration is typed in minutes (free, decimals allowed) and kept in whole seconds, as core's idea takes it.

/** Whole seconds of a number of minutes (NaN stays NaN: the field is empty or not a number). */
export const secondsOfMinutes = (minutes: number): number => Math.round(minutes * 60);

/** The minutes to show for a number of seconds. */
export const minutesOf = (seconds: number): number => seconds / 60;
