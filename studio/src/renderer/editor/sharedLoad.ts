/**
 * A read done once and shared by every caller; a failed one answers `fallback` and is not kept, so the next call reads
 * again (a busy disk or a project still being written does not freeze the previews for the session).
 */
export function sharedLoad<Value>(load: () => Promise<Value>, fallback: Value): () => Promise<Value> {
  let pending: Promise<Value> | undefined;
  const forget = (): Value => {
    pending = undefined;
    return fallback;
  };
  return () => (pending ??= load().catch(forget));
}
