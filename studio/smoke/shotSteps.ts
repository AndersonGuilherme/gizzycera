// The TV cuts part of the smoke test, on the copy of the Fofo example the moment steps made: "Plano" in "Neste momento"
// names a close-up of Fofo on line 02 (script.json gets its `shot`), and "Ritmo dos cortes" on the Video stage sets the
// TV pace (project.json gets `pacing: "tv"`); "Automático" takes it out again.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { choose, openLine, type Context } from './scriptSteps.ts';

const FOFO = (home: string) => join(home, 'Gizzycera', 'projetos', 'segredo-do-fofo');
const json = async (home: string, file: string): Promise<Record<string, unknown>> => JSON.parse(await readFile(join(FOFO(home), file), 'utf8')) as Record<string, unknown>;
const shotOf = async (home: string, index: number) => JSON.stringify((((await json(home, 'script.json')).lines as Record<string, unknown>[])[index])?.shot);
const until = async (check: () => Promise<boolean>, what: string, deadline = Date.now() + 60_000): Promise<void> => {
  if (await check()) return;
  if (Date.now() > deadline) throw new Error(`timed out waiting for: ${what}`);
  await new Promise((done) => setTimeout(done, 200));
  return until(check, what, deadline);
};

/** A close-up of Fofo on line 02 and the TV pace, both found in the project's files. */
export async function tvCuts({ page, shoot, home }: Context): Promise<void> {
  await openLine(page, 1);
  await page.evaluate(`document.querySelector('[data-testid="moment-1"]').open = true`);
  await choose(page, '[data-testid="shot-type-1"]', 'close');
  await choose(page, '[data-testid="shot-who-1-0"]', 'fofo');
  await until(async () => (await shotOf(home, 1)) === JSON.stringify({ type: 'close', who: 'fofo' }), 'a close-up of Fofo on line 02 in script.json');
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await page.click('[data-testid="tab-video"]');
  await page.until('[data-testid="video-screen"][data-loading="false"]');
  await page.click('[data-testid="video-pacing"] button[data-value="tv"]');
  await until(async () => (await json(home, 'project.json')).pacing === 'tv', 'project.json with pacing: tv');
  await page.until('[data-testid="video-pacing"] button[data-value="tv"][aria-checked="true"]');
  await page.until('[data-testid="video-screen"][data-loading="false"]');
  await shoot(page, 'tv-01-ritmo-dos-cortes');
  assert.equal(await shotOf(home, 1), JSON.stringify({ type: 'close', who: 'fofo' }));
  await page.click('[data-testid="video-pacing"] button[data-value="auto"]');
  await until(async () => !('pacing' in (await json(home, 'project.json'))), 'project.json without pacing');
  await page.until('[data-testid="video-screen"][data-loading="false"]');
}
