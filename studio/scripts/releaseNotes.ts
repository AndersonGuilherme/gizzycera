// The release notes of a version: its section of the repository's CHANGELOG.md (pt-BR, for the people who use the
// app). The release workflow puts them in the draft release:  node scripts/releaseNotes.ts v0.2.0 > notes.md
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CHANGELOG = new URL('../../CHANGELOG.md', import.meta.url);
const HEADING = /^## \[(.+?)\]/;

/** The section of `version` (`v0.2.0` or `0.2.0`) without its heading, trimmed; throws when there is none. */
export function notesFor(changelog: string, version: string): string {
  const wanted = version.replace(/^v/, '');
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => HEADING.exec(line)?.[1] === wanted);
  if (start === -1) throw new Error(`CHANGELOG.md has no section for ${wanted}: add "## [${wanted}] — <date>" before tagging`);
  const length = lines.slice(start + 1).findIndex((line) => HEADING.test(line));
  return lines.slice(start + 1, length === -1 ? undefined : start + 1 + length).join('\n').trim();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(`${notesFor(readFileSync(CHANGELOG, 'utf8'), process.argv[2] ?? '')}\n`);
}
