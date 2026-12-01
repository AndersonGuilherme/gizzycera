// The series kit in the new-project wizard: "Nova série…" opens the editor (name, emblem, audience, default cast, a
// meter), the saved series lands in the projects folder's series/ and fills who watches and the cast; then a story of
// that series is generated with the rehearsal AI as a whole episode: project.json names the series, idea.json keeps
// the episode mode and episode.json has the blocks and the parts.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { choose, fillIdea, replace, type Context } from './scriptSteps.ts';

const SERIES_ID = 'fofo-e-a-turma';
const jsonOf = async (folder: string, file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'));
const projectsOf = (home: string) => join(home, 'Gizzycera', 'projetos');

async function makeSeries({ page, shoot, home }: Context): Promise<void> {
  await choose(page, '[data-testid="series-choice"]', '+new');
  await page.until('[data-testid="series-editor"]');
  await replace(page, '[data-testid="series-name"]', 'Fofo e a Turma');
  await page.click('[data-testid="series-emblem"] [data-value="kite"]');
  await choose(page, '[data-testid="series-audience"]', 'kids');
  await page.click('[data-testid="series-cast-bia"]');
  await page.click('[data-testid="series-gauge-add"]');
  await page.click('[data-testid="series-gauge-kind-0"] [data-value="meter"]');
  await replace(page, '[data-testid="series-gauge-label-0"]', 'Vento');
  await page.untilText('[data-testid="series-swatch"]', /Fofo e a Turma/);
  await page.evaluate(`document.querySelector('.series-editor').scrollTop = 0`);
  await shoot(page, 'series-01-editor');
  await page.click('[data-testid="series-save"]');
  await page.untilText('[data-testid="series-choice"]', /Fofo e a Turma/);
  const series = await jsonOf(join(projectsOf(home), 'series'), `${SERIES_ID}.json`);
  assert.deepEqual([series.name, series.audience, series.look.emblem, series.cast], ['Fofo e a Turma', 'kids', 'kite', ['bia']]);
  assert.deepEqual(series.gauges, [{ id: 'vento', kind: 'meter', label: 'Vento', max: 100 }]);
}

/** A series made in the wizard, then a whole episode of it written by the rehearsal AI. */
export async function seriesWizard(context: Context): Promise<void> {
  const { page, shoot, home } = context;
  await page.click('[data-testid="go-home"]');
  await fillIdea(page, 'A pipa do Fofo');
  await page.until('[data-testid="series-picker"]');
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="episode-mode"]')`), null, 'no episode mode without a series');
  await makeSeries(context);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="series-editor"]')`), null, 'the editor closes on save');
  await page.until('[data-testid="idea-viewers"] [data-value="kids"][aria-checked="true"]');
  await page.until('[data-testid="cast-bia"][aria-pressed="true"]');
  await page.until('[data-testid="episode-mode-choice"] [data-value="whole"][aria-checked="true"]');
  await shoot(page, 'series-02-ideia');
  await page.click('[data-testid="generate-ai"]');
  await page.click('[data-testid="generate-confirm"]');
  await page.until('[data-testid="editor"] [data-testid="line-2"]');
  const folder = join(projectsOf(home), 'a-pipa-do-fofo');
  assert.equal((await jsonOf(folder, 'project.json')).series, `../series/${SERIES_ID}.json`);
  assert.deepEqual((await jsonOf(folder, 'idea.json')).episode, { mode: 'whole' });
  const episode = await jsonOf(folder, 'episode.json');
  assert.deepEqual([episode.mode, Object.keys(episode.blocks)], ['whole', ['hook', 'title', 'closing']]);
  const check = (await page.evaluate(`window.gizzy.script.check(${JSON.stringify(folder)})`)) as { ok: boolean; value: { errors: unknown[] } };
  assert.deepEqual([check.ok, check.value.errors], [true, []]);
  await shoot(page, 'series-03-editor');
}
