// The series-kit part of the smoke test: the episode panel of the Video stage on a copy of core's coupon lesson split
// into two parts (episode.json written here: hook and title before them, no closing yet). Part 1 is marked published,
// one of its lines is edited in the Script stage (the badge shows back on the Video stage), and part 1's 9:16 render
// starts (rehearsal mode renders the whole cut: its progress is seen, then it is cancelled).
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Page } from './devtools.ts';
import { openLine, type Context } from './scriptSteps.ts';

const SLUG = 'cupom-em-partes';
const EPISODE = {
  version: 1,
  blocks: { hook: { from: '001', to: '001' }, title: { from: '002', to: '002' } },
  parts: [{ id: 'part-1', from: '003', to: '005', status: 'draft' }, { id: 'part-2', from: '006', to: '009', status: 'draft' }],
};

const episodeOf = async (folder: string) => JSON.parse(await readFile(join(folder, 'episode.json'), 'utf8')) as { parts: { status: string }[] };
const disabled = (page: Page, selector: string) => page.evaluate(`document.querySelector(${JSON.stringify(selector)})?.disabled`) as Promise<boolean>;

/** A copy of the coupon lesson in the projects folder (without its output), with its episode.json. */
async function episodeCopy(home: string, coupon: string): Promise<string> {
  const folder = join(home, 'Gizzycera', 'projetos', SLUG);
  await cp(coupon, folder, { recursive: true, filter: (source) => !source.includes(`${coupon}/output`) });
  await writeFile(join(folder, 'episode.json'), JSON.stringify(EPISODE, null, 2));
  return folder;
}

async function openVideoStage(page: Page): Promise<void> {
  await page.click('[data-testid="go-home"]');
  await page.click(`[data-testid="project-${SLUG}"] [data-testid="project-open"]`);
  await page.until('[data-testid="check-report"]');
  await page.click('[data-testid="tab-video"]');
  await page.until('[data-testid="video-screen"][data-loading="false"]');
  await page.until('[data-testid="episode-card"]');
}

/** The parts with their lines and seconds, drafts; the blocks; the full render disabled, naming the missing closing. */
async function parts({ page, shoot }: Context): Promise<void> {
  await page.untilText('[data-testid="episode-part-1"]', /Parte 1 · falas 3–5 · ~\d+ s/);
  await page.untilText('[data-testid="episode-part-2"]', /Parte 2 · falas 6–9 · ~\d+ s/);
  await page.untilText('[data-testid="episode-status-1"]', /^Rascunho$/);
  await page.untilText('[data-testid="episode-blocks"]', /^Gancho ✓ · Abertura ✓ · Fecho —$/);
  await page.untilText('[data-testid="episode-full-missing"]', /Falta para a versão completa: Fecho\./);
  assert.equal(await disabled(page, '[data-testid="episode-render-full"]'), true, 'the full episode needs its closing');
  await page.evaluate(`document.querySelector('[data-testid="episode-card"]').scrollIntoView({ block: 'start' })`);
  await shoot(page, 't13-01-episodio-em-partes');
}

/** "Marcar como publicada": the chip reads Publicada, episode.json says so, and the button leaves (nothing changed). */
async function publish({ page, shoot }: Context, folder: string): Promise<void> {
  await page.click('[data-testid="episode-publish-1"]');
  await page.untilText('[data-testid="episode-status-1"]', /^Publicada$/);
  assert.deepEqual((await episodeOf(folder)).parts.map(({ status }) => status), ['published', 'draft']);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="episode-publish-1"]') === null`), true);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="episode-changed-1"]') === null`), true);
  await shoot(page, 't13-02-parte-publicada');
}

/** A line of part 1 edited in the Script stage: back on the Video stage, part 1 shows the badge and "Publicar de novo". */
async function changeAfterPublishing({ page, shoot }: Context): Promise<void> {
  await page.click('[data-testid="tab-script"]');
  await page.until('[data-testid="check-report"]');
  await openLine(page, 2);
  await page.evaluate(`(() => { const box = document.querySelector('[data-testid="text-2"]'); box.focus(); box.select(); })()`);
  await page.send('Input.insertText', { text: 'Vamos descobrir o que houve de verdade.' });
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await page.click('[data-testid="tab-video"]');
  await page.untilText('[data-testid="episode-changed-1"]', /^Mudou desde a publicação$/);
  await page.untilText('[data-testid="episode-publish-1"]', /^Publicar de novo$/);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="episode-changed-2"]') === null`), true, 'only the part that changed');
  await page.evaluate(`document.querySelector('[data-testid="episode-card"]').scrollIntoView({ block: 'start' })`);
  await shoot(page, 't13-03-mudou-depois-de-publicada');
}

/** "Renderizar parte (9:16)": the panel names the cut and shows its progress; main reports it; it is cancelled. */
async function renderPart({ page, shoot }: Context, folder: string): Promise<void> {
  await page.until('[data-testid="video-screen"][data-loading="false"]');
  await page.click('[data-testid="episode-render-1"]');
  // The cut's name is a heading (drawn in capitals).
  await page.untilText('[data-testid="episode-render"]', /Parte 1 \(9:16\)[\s\S]*(Preparando|Renderizando)/i);
  assert.equal(await disabled(page, '[data-testid="episode-render-2"]'), true, 'one render at a time');
  await page.untilText('[data-testid="video-render"] [data-testid="render-blocked"]', /Parte 1 \(9:16\) deste projeto está renderizando/);
  await page.untilText('[data-testid="episode-render"]', /Renderizando… [1-9]/);
  const status = (await page.evaluate('window.gizzy.video.status()')) as { value: { folder: string; aspect: string; cut?: unknown } | null };
  assert.deepEqual([status.value?.folder, status.value?.aspect, status.value?.cut], [folder, '9:16', { part: 1 }]);
  await page.evaluate(`document.querySelector('[data-testid="episode-card"]').scrollIntoView({ block: 'start' })`);
  await shoot(page, 't13-04-renderizando-parte');
  await page.click('[data-testid="episode-render-cancel"]');
  await page.untilText('[data-testid="episode-render"]', /Render cancelado/);
}

/** The episode panel, from the parts to a part's render. */
export async function episodeStage(context: Context, coupon: string): Promise<void> {
  const folder = await episodeCopy(context.home, coupon);
  await openVideoStage(context.page);
  await parts(context);
  await publish(context, folder);
  await changeAfterPublishing(context);
  await renderPart(context, folder);
  await context.page.click('[data-testid="tab-script"]');
  await context.page.until('[data-testid="check-report"]');
}
