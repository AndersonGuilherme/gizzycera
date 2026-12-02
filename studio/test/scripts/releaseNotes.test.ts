import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { notesFor } from '../../scripts/releaseNotes.ts';

const CHANGELOG = `# Novidades

Texto de abertura.

## [0.3.0] — 2027-01-10

### Novidades
- Uma coisa nova.

## [0.2.0] — 2026-12-01

- Outra.
`;

test("a version's notes are its CHANGELOG section, without its heading, up to the next version", () => {
  assert.equal(notesFor(CHANGELOG, '0.3.0'), '### Novidades\n- Uma coisa nova.');
  assert.equal(notesFor(CHANGELOG, 'v0.2.0'), '- Outra.');
});

test('a version with no section is an error (a tag is never released without its notes)', () => {
  assert.throws(() => notesFor(CHANGELOG, '9.9.9'), /0\.3\.0|9\.9\.9/);
});

test("the repository's CHANGELOG has a section for the app's own version", () => {
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
  const changelog = readFileSync(new URL('../../../CHANGELOG.md', import.meta.url), 'utf8');
  assert.ok(notesFor(changelog, version).length > 0);
});
