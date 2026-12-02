/** Semantic versions (major.minor.patch) for the update check: a tag `v0.2.0` or a version `0.2.0`. */
export type Version = readonly [number, number, number];

const PLAIN = /^v?(\d+)\.(\d+)\.(\d+)$/;

/** The numbers of a release version; null for anything else (a prerelease `-beta.1` included: never offered). */
export function parseVersion(text: string): Version | null {
  const match = PLAIN.exec(text.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

// The first part that differs decides; equal versions are not newer.
const compare = (left: Version, right: Version): number => left.map((part, index) => part - right[index]!).find((difference) => difference !== 0) ?? 0;

/** Whether `candidate` is a release version newer than `current` (false when either cannot be read). */
export function isNewer(candidate: string, current: string): boolean {
  const [offered, running] = [parseVersion(candidate), parseVersion(current)];
  if (offered === null || running === null) return false;
  return compare(offered, running) > 0;
}
