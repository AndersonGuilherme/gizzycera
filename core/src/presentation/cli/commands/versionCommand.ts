import { readFileSync } from 'node:fs';

// core's package.json (in a checkout and in the installed app's resources/core alike).
const PACKAGE = new URL('../../../../package.json', import.meta.url);

/** The semantic version of this core (major.minor.patch), the same as the Gizzycera app's. */
export function versionOf(): string {
  return (JSON.parse(readFileSync(PACKAGE, 'utf8')) as { version: string }).version;
}

/** `gizzy version` (or `gizzy --version`): prints the version. */
export async function versionCommand(): Promise<void> {
  console.log(`gizzy ${versionOf()}`);
}
