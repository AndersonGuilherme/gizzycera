// The series-kit part of the smoke test: the episode panel of the Video stage on a copy of core's coupon lesson split
// into two parts (episode.json written here: hook and title before them, no closing yet). Part 1 is marked published,
// one of its lines is edited in the Script stage (the badge shows back on the Video stage), and part 1's 9:16 render
// starts (rehearsal mode renders the whole cut: its progress is seen, then it is cancelled). Then "Escrever a próxima
// parte com IA": the Script stage opens with the AI dialog on the next part, two suggestions are pasted (2 001 characters
// keep it from running), the rehearsal AI writes the part and episode.json gets a new draft part.
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';
import type { Page } from './devtools.ts';
import { openLine, replace, type Context } from './scriptSteps.ts';

const SLUG = 'cupom-em-partes';
const EPISODE = {
  version: 1,
  blocks: { hook: { from: '001', to: '001' }, title: { from: '002', to: '002' } },
  parts: [{ id: 'part-1', from: '003', to: '005', status: 'draft' }, { id: 'part-2', from: '006', to: '009', status: 'draft' }],
};

type EpisodeFile = { parts: { id: string; from: string; to: string; status: string }[]; blocks?: Record<string, unknown> };
const episodeOf = async (folder: string) => JSON.parse(await readFile(join(folder, 'episode.json'), 'utf8')) as EpisodeFile;
const scriptIds = async (folder: string) => (JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')) as { lines: { id: string }[] }).lines.map(({ id }) => id);
const until = async (check: () => Promise<boolean>, what: string, deadline = Date.now() + 60_000): Promise<void> => {
  if (await check()) return;
  if (Date.now() > deadline) throw new Error(`timed out waiting for: ${what}`);
  await new Promise((done) => setTimeout(done, 200));
  return until(check, what, deadline);
};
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

const SUGGESTIONS = 'O cupom some da carteira do Teo\nA Lia descobre quem inventou o cupom';

/** Two suggestions pasted, 2 001 characters refused before any call; the part lands, saved with its episode.json. */
async function nextPartWithAi({ page, shoot }: Context, folder: string): Promise<void> {
  const [before, episodeBefore] = [await scriptIds(folder), await episodeOf(folder)];
  await page.click('[data-testid="episode-next-part"]');
  await page.until('[data-testid="ai-dialog"] [data-testid="ai-kinds"] [data-kind="part"].on');
  await replace(page, '[data-testid="ai-suggestions"]', 'x'.repeat(2001));
  await page.untilText('[data-testid="ai-suggestions-count"]', /^2001\/2000$/);
  await page.untilText('[data-testid="ai-problem"]', /As sugestões podem ter até 2000 caracteres/);
  assert.equal(await disabled(page, '[data-testid="ai-estimate"]'), true, 'too many characters: nothing is asked');
  await replace(page, '[data-testid="ai-suggestions"]', SUGGESTIONS);
  await page.untilText('[data-testid="ai-suggestions-count"]', new RegExp(`^${SUGGESTIONS.length}/2000$`));
  assert.equal(await disabled(page, '[data-testid="ai-estimate"]'), false);
  await shoot(page, 't14-01-proxima-parte-sugestoes');
  await page.click('[data-testid="ai-estimate"]');
  await page.until('[data-testid="generate-estimate"] [data-testid="worst-case"]');
  await page.click('[data-testid="generate-confirm"]');
  await page.untilText('[data-testid="ai-applied"]', /A IA escreveu a próxima parte, com 2 falas novas\. Se a história mudou, reescreva gancho\/abertura\/fecho\./);
  await page.until(`[data-testid="line-${before.length + 1}"]`);
  await until(async () => (await episodeOf(folder)).parts.length === 3, 'episode.json with the new part');
  const added = (await scriptIds(folder)).filter((id) => !before.includes(id));
  assert.equal(added.length, 2);
  assert.deepEqual((await episodeOf(folder)).parts[2], { id: 'part-3', from: added[0], to: added[1], status: 'draft' });
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="ai-episode-failed"]') === null`), true);
  await shoot(page, 't14-02-parte-escrita');
  await undoAndRedoBothSteps(page, folder, { episode: episodeBefore, lines: before.length });
}

// Waits until episode.json is `expected` (any key order); else says what the window showed.
async function untilEpisode(page: Page, folder: string, [expected, what]: readonly [EpisodeFile, string]): Promise<void> {
  await until(async () => isDeepStrictEqual(await episodeOf(folder), expected), what).catch(async (error: Error) => {
    const shown = await page.evaluate(`document.querySelector('[data-testid="ai-episode-failed"]')?.textContent ?? 'no failure shown'`);
    throw new Error(`${error.message} (${String(shown)}; script lines: ${(await scriptIds(folder)).length})`);
  });
}

/** "Gancho, abertura e fecho" after the part: the blocks are replaced, the closing written. */
async function blocksAfterThePart(page: Page, folder: string): Promise<EpisodeFile> {
  await page.click('[data-testid="ai-open"]');
  await page.until('[data-testid="ai-dialog"] [data-testid="ai-form"]');
  await page.click('[data-testid="ai-kinds"] [data-kind="blocks"] input');
  await page.click('[data-testid="ai-estimate"]');
  await page.until('[data-testid="generate-estimate"] [data-testid="worst-case"]');
  await page.click('[data-testid="generate-confirm"]');
  await page.untilText('[data-testid="ai-applied"]', /A IA escreveu o gancho, a abertura e o fecho/);
  await until(async () => (await episodeOf(folder)).blocks?.closing !== undefined, 'episode.json with the closing');
  return episodeOf(folder);
}

/**
 * Two AI steps (the part, then the blocks), each undone and redone: undo, undo writes back the episode.json from before
 * both, with the script it went with; redo, redo the blocks' one.
 */
async function undoAndRedoBothSteps(page: Page, folder: string, original: { episode: EpisodeFile; lines: number }): Promise<void> {
  const afterPart = await episodeOf(folder);
  const afterBlocks = await blocksAfterThePart(page, folder);
  await page.click('[data-testid="undo"]');
  await untilEpisode(page, folder, [afterPart, 'undo: the episode of the part']);
  await page.click('[data-testid="undo"]');
  await untilEpisode(page, folder, [original.episode, 'undo, undo: episode.json as it was before both steps']);
  await until(async () => (await scriptIds(folder)).length === original.lines, 'undo, undo: the script without the part');
  await page.click('[data-testid="redo"]');
  await untilEpisode(page, folder, [afterPart, 'redo: the part again']);
  await page.click('[data-testid="redo"]');
  await untilEpisode(page, folder, [afterBlocks, 'redo, redo: the blocks again']);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="ai-episode-failed"]') === null`), true);
}

/** The episode panel, from the parts to a part's render, and the AI's next part. */
export async function episodeStage(context: Context, coupon: string): Promise<void> {
  const folder = await episodeCopy(context.home, coupon);
  await openVideoStage(context.page);
  await parts(context);
  await publish(context, folder);
  await changeAfterPublishing(context);
  await renderPart(context, folder);
  await nextPartWithAi(context, folder);
  await context.page.until('[data-testid="check-report"]');
}
