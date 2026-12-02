/**
 * The first-run wizard's step on opening: the one saved when the app last closed (the person goes on where they
 * stopped), at most the last panel, and never past a required step not done yet. `blocking`: one entry per panel,
 * true when it is required and not done.
 */
export function resumeStep(saved: number, blocking: readonly boolean[]): number {
  const last = Math.max(blocking.length - 1, 0);
  const firstBlocked = blocking.indexOf(true);
  const limit = firstBlocked === -1 ? last : firstBlocked;
  return Math.max(0, Math.min(saved, limit));
}
