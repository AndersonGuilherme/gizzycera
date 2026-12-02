// Smoke test: boots the real app (electron-forge start) in an isolated Studio home (GIZZY_STUDIO_HOME) with the rehearsal
// machine tools (GIZZY_STUDIO_REHEARSAL=1: a pretend GPU and pretend downloads, no network), walks the whole first-run
// wizard through Chrome DevTools Protocol taking a screenshot of every step, then checks the bridge on core's coupon
// lesson (and that a folder never granted is refused), launches the app a second time (it opens that project in the
// first window) and opens Settings.
// Run: npm run smoke   (SMOKE_HEADLESS=1 for no display: Chromium's headless Ozone platform).
// SMOKE_APP=<program>: the same walk on the packaged app (npm run package, out/<name>-<platform>-<arch>/gizzycera)
// instead of the dev server: `npm run smoke:packaged` packages and runs it.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { devtools, poll, type Page } from './devtools.ts';
import { castStage, scenariosStage, storyProject, voicesStage } from './mediaSteps.ts';
import { castRepairs } from './bugs1Steps.ts';
import { videoStage } from './videoSteps.ts';
import { episodeStage } from './episodeSteps.ts';
import { seriesWizard } from './seriesSteps.ts';
import { firstTour, foldedLines, tourAgain, tourInEnglish } from './s6Steps.ts';
import { brokenScript, duplicateAndTrash, editLines, failAndCancel, generateWithAi, inEnglish, projectsList, undoMoveAndScene, writeByHand } from './scriptSteps.ts';
import { scriptAi, scriptAiInEnglish } from './w3Steps.ts';
import { promoteExtra, sceneElements } from './elementsSteps.ts';
import { stageMoment } from './momentSteps.ts';

const STUDIO = fileURLToPath(new URL('..', import.meta.url));
const FOLDER = resolve(STUDIO, '../core/examples/coupon-lesson/pt-BR');
const PACKAGED = process.env.SMOKE_APP;
const SHOTS = join(STUDIO, 'out', PACKAGED ? 'smoke-packaged' : 'smoke');
const PORT = 9400 + Math.floor(Math.random() * 400);
const HOME = await mkdtemp(join(tmpdir(), 'gizzy-smoke-home-'));
// A gizzycera.config.json the CLI already made: the Studio must keep its other keys (brand) and use its models folder.
await writeFile(join(HOME, 'gizzycera.config.json'), JSON.stringify({ brand: 'canal-de-teste', modelsDir: join(HOME, '.cache', 'gizzycera') }));

const headless = process.env.SMOKE_HEADLESS === '1' ? ['--ozone-platform=headless'] : [];
const env = { ...process.env, GIZZY_STUDIO_HOME: HOME, GIZZY_STUDIO_REHEARSAL: '1', GIZZY_QUIET: '1' };
const appArgs = [`--remote-debugging-port=${PORT}`, `--project=${FOLDER}`, '--lang=en-US', '--use-fake-device-for-media-stream', ...headless];
const [command, args] = PACKAGED ? [PACKAGED, appArgs] : ['npx', ['electron-forge', 'start', '--', ...appArgs]];
const app = spawn(command, args, {
  cwd: STUDIO, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env,
});
let output = '';
app.stdout.on('data', (chunk) => (output += chunk));
app.stderr.on('data', (chunk) => (output += chunk));

type Target = { type: string; url: string; webSocketDebuggerUrl: string };

async function pageTarget(): Promise<Target | undefined> {
  const targets = (await fetch(`http://127.0.0.1:${PORT}/json/list`).then((answer) => answer.json()).catch(() => [])) as Target[];
  return targets.find((target) => target.type === 'page' && !target.url.startsWith('devtools://'));
}

const json = async (file: string) => JSON.parse(await readFile(file, 'utf8'));
const shots: string[] = [];

// The S3 screens are shown as the window shows them (a long script is taller than any screen).
const S3_VIEW = { width: 1280, height: 860 };

async function shoot(page: Page, name: string): Promise<void> {
  const file = join(SHOTS, `${name}.png`);
  await page.screenshot(file, /^(s[3456]b?|bugs1|w3|vivos)-/.test(name) ? S3_VIEW : undefined);
  shots.push(file);
}

// On a cold Vite dev server the first page load sometimes never mounts (an empty #root, every module answered 200, no
// error): the dev server's own hiccup, not the app's. One reload, logged, gets past it; a second miss still fails.
async function firstScreen(page: Page): Promise<void> {
  const mounted = await page.until('[data-testid="wizard-language"]', Date.now() + 30_000).catch(() => false);
  if (mounted) return;
  const cause = await page.evaluate(`document.readyState + ', #root children: ' + (document.getElementById('root')?.childElementCount ?? 'none')`).catch(String);
  const mainLog = output.split('\n').filter((line) => line.includes('Gizzycera page:')).slice(-10).join(' | ');
  console.log(`smoke: the window did not mount in 30 s (page ${cause}; main: ${mainLog || 'no page problem logged'}; console: ${page.problems.join(' | ') || 'nothing'}); reloading once`);
  await page.send('Page.reload', { ignoreCache: true });
  await page.until('[data-testid="wizard-language"]');
}

async function languageStep(page: Page): Promise<void> {
  await firstScreen(page);
  const isolation = await page.evaluate(`({ require: typeof require, process: typeof process, gizzy: typeof window.gizzy })`);
  assert.deepEqual(isolation, { require: 'undefined', process: 'undefined', gizzy: 'object' });
  await page.untilText('h2', /Let's set up Gizzycera/);
  await shoot(page, '01-language-en');
  await page.click('[data-testid="language-pt-BR"] button');
  await page.untilText('h2', /Vamos preparar o Gizzycera/);
  await shoot(page, '01-idioma');
  await page.click('[data-testid="wizard-next"]');
}

async function projectsStep(page: Page): Promise<void> {
  await page.until('[data-testid="wizard-projects"]');
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="wizard-next"]').disabled`), true, 'the projects folder is required');
  await page.click('[data-testid="projects-default"]');
  await page.untilText('[data-testid="projects-folder"]', /Os projetos ficam em[\s\S]*Gizzycera\/projetos/i);
  assert.ok((await stat(join(HOME, 'Gizzycera', 'projetos'))).isDirectory());
  await shoot(page, '02-pasta-de-projetos');
  await page.click('[data-testid="wizard-next"]');
}

// No graphics card step: the card found is prepared in the background by itself, its state shown with the local voice.
async function gpuInBackground(page: Page): Promise<void> {
  await page.until('[data-testid="gpu-status"]');
  await page.untilText('[data-testid="gpu-status"]', /NVIDIA GeForce RTX 4060 \(ensaio\)/);
  await page.until('[data-testid="gpu-status"][data-state="in-use"]');
  await page.untilText('[data-testid="gpu-status"]', /em uso/);
  assert.equal((await json(join(HOME, 'gizzycera.config.json'))).device, 'cuda', 'a prepared card becomes the voice device of the CLI too');
}

async function modelsStep(page: Page): Promise<void> {
  await page.until('[data-testid="wizard-models"]');
  await page.untilText('.panel-title', /Modelo de voz local/);
  await page.untilText('.panel', /não precisa de nenhum serviço de IA nem de chave, e é grátis/);
  await page.untilText('[data-testid="models-once"]', /uma vez só/);
  await gpuInBackground(page);
  await shoot(page, '03-modelo-de-voz-local');
  await page.until('[data-testid="download-voice-0.6b"]');
  await page.click('[data-testid="download-voice-0.6b"]');
  await page.untilText('[data-testid="task-voice-0.6b"]', /Qwen3-TTS 0.6B · [1-9]/);
  await page.click('[data-testid="task-voice-0.6b"] button');
  await page.untilText('[data-testid="task-voice-0.6b"]', /pausado/);
  await shoot(page, '03a-modelos-pausado');
  await page.click('[data-testid="download-voice-0.6b"]');
  await page.until('[data-testid="ready-voice-0.6b"]');
  await page.click('[data-testid="download-whisper"]');
  await page.until('[data-testid="ready-whisper"]');
  await page.click('[data-testid="download-voice-1.7b"]');
  await page.untilText('[data-testid="task-voice-1.7b"]', /1.7B · [1-9]/);
  await shoot(page, '03b-modelos-baixando');
  await page.until('[data-testid="ready-voice-1.7b"]');
  await page.click('[data-testid="model-1.7b"] button');
  await page.untilText('[data-testid="model-1.7b"]', /Usado nos vídeos/);
  assert.equal((await json(join(HOME, 'gizzycera.config.json'))).model, '1.7b');
  await page.click('[data-testid="wizard-next"]');
}

async function saveKey(page: Page, provider: string, key: string): Promise<void> {
  await page.type(`[data-testid="key-${provider}"]`, key);
  await page.click(`[data-testid="account-${provider}"] button[type="submit"]`);
  await page.until(`[data-testid="remove-${provider}"]`);
}

// Each AI can be turned off ("no AI" is kept); each key has its guide, its official page and, for Gemini, the free tier.
async function aiSwitches(page: Page): Promise<void> {
  await page.until('[data-testid="price-note"]');
  await page.untilText('[data-testid="price-note"]', /não incluem o uso por outros apps/);
  await page.click('[data-testid="ai-voice"]');
  await page.untilText('[data-testid="ai-off-voice"]', /voz grátis do seu computador/);
  await page.click('[data-testid="ai-image"]');
  await page.until('[data-testid="ai-off-image"]');
  await page.click('[data-testid="ai-image"]');
  await page.until('.choice:nth-child(2) .segmented');
  const saved = async () => JSON.stringify((await json(join(HOME, 'userData', 'studio.json'))).aiUse) === JSON.stringify({ text: true, image: true, voice: false });
  for (const deadline = Date.now() + 10_000; !(await saved()) && Date.now() < deadline;) await new Promise((done) => setTimeout(done, 100));
  assert.equal(await saved(), true, 'the AI switches are saved in studio.json');
  await page.untilText('[data-testid="key-guide-gemini"]', /Como conseguir sua chave[\s\S]*Google AI Studio/);
  await page.until('[data-testid="key-free-gemini"]');
  const opened = (await page.evaluate(`window.gizzy.app.openKeyPage('gemini')`)) as { ok: boolean };
  assert.equal(opened.ok, true, 'the key page opens (nothing opens in rehearsal)');
  const refused = (await page.evaluate(`window.gizzy.app.openKeyPage('https://example.com')`)) as { ok: boolean };
  assert.equal(refused.ok, false, 'the window cannot name an address');
}

async function accountsStep(page: Page): Promise<void> {
  await page.until('[data-testid="account-anthropic"]');
  await shoot(page, '04a-contas-vazias');
  await aiSwitches(page);
  await saveKey(page, 'anthropic', 'sk-ensaio-ok-123');
  await page.click('[data-testid="test-anthropic"]');
  await page.untilText('[data-testid="account-anthropic"]', /Funcionou \(modelo-de-ensaio, 11 tokens/);
  await saveKey(page, 'openai', 'sk-errada');
  await page.click('[data-testid="test-openai"]');
  await page.untilText('[data-testid="account-openai"]', /a chave foi recusada \(401\)/);
  await page.click('.choice:nth-child(2) .segmented button:nth-child(3)');
  await page.until('[data-testid="missing-key-fal"]');
  await saveKey(page, 'elevenlabs', 'xi-ensaio');
  await page.untilText('[data-testid="account-elevenlabs"]', /sem teste por enquanto/);
  const status = (await page.evaluate('window.gizzy.keys.status()')) as { value: { secure: boolean; keys: Record<string, string | null> } };
  assert.equal(JSON.stringify(status).includes('sk-ensaio'), false, 'no answer carries a key');
  const secure = status.value.secure;
  if (!secure) assert.equal(((await stat(join(HOME, '.config', 'gizzycera', 'anthropic.key'))).mode & 0o777), 0o600, 'without a keychain: the CLI file, mode 600');
  if (!secure) await page.until('[data-testid="no-keychain"]');
  await shoot(page, '04b-contas');
  // A key typed and never saved by its own button is saved by "Continuar" (it used to be lost).
  await page.type('[data-testid="key-fal"]', 'fal-ensaio-digitada');
  await page.click('[data-testid="wizard-next"]');
  await page.until('[data-testid="license-notice"]');
  // The key is saved first, then the step (closing the app here would reopen the wizard on this step).
  const saved = async () => (await json(join(HOME, 'userData', 'studio.json'))).setupStep === 4;
  for (const deadline = Date.now() + 10_000; !(await saved()) && Date.now() < deadline;) await new Promise((done) => setTimeout(done, 100));
  assert.equal(await saved(), true, 'the wizard step is saved in studio.json');
  const typed = (await page.evaluate('window.gizzy.keys.status()')) as { value: { keys: Record<string, string | null> } };
  assert.notEqual(typed.value.keys.fal, null, 'the typed fal key was saved on the way');
}

async function licenseStep(page: Page): Promise<void> {
  await page.until('[data-testid="license-notice"]');
  await page.click('[data-testid="license-pessoa-fisica"] button');
  await page.untilText('.panel', /Gratuito para você/);
  await shoot(page, '05-licenca');
  const shared = await json(join(HOME, 'gizzycera.config.json'));
  assert.deepEqual([shared.remotionLicense, shared.brand], ['pessoa-fisica', 'canal-de-teste'], 'the CLI keys the Studio does not own stay');
  await page.click('[data-testid="wizard-next"]');
}

async function studio(page: Page): Promise<Record<string, unknown>> {
  await page.until('[data-testid="check-report"]');
  const check = (await page.evaluate(`window.gizzy.script.check(${JSON.stringify(FOLDER)})`)) as { ok: boolean; value: { errors: unknown[]; warnings: unknown[] } };
  assert.equal(check.ok, true);
  assert.deepEqual(check.value.errors, []);
  const refused = (await page.evaluate(`window.gizzy.script.check('')`)) as { failure: { code: string } };
  assert.equal(refused.failure.code, 'invalid-request');
  const ungranted = (await page.evaluate(`window.gizzy.script.check('/tmp')`)) as { failure: { code: string } };
  assert.equal(ungranted.failure.code, 'invalid-request');
  const named = (await page.evaluate(`window.gizzy.settings.update({ modelsDir: '/etc' })`)) as { failure: { code: string } };
  assert.equal(named.failure.code, 'invalid-request', 'the window cannot name a folder');
  await page.untilText('[data-testid="check-report"]', /Tudo certo/);
  await shoot(page, '07-estudio');
  const app = await json(join(HOME, 'userData', 'studio.json'));
  assert.deepEqual([app.language, app.firstRunDone, app.providers.image], ['pt-BR', true, 'fal']);
  return { errors: check.value.errors.length, warnings: check.value.warnings.length, refused: refused.failure.code, ungranted: ungranted.failure.code };
}

async function settings(page: Page): Promise<void> {
  await page.click('[data-testid="open-settings"]');
  await page.until('[data-testid="settings-language"]');
  await page.click('[data-testid="settings-tab-models"]');
  await page.until('[data-testid="ready-voice-1.7b"]');
  await shoot(page, '08a-configuracoes-modelos');
  await page.click('[data-testid="tours-reset"]');
  await page.untilText('[data-testid="tours-reset-note"]', /vão aparecer de novo/);
  assert.deepEqual((await json(join(HOME, 'userData', 'studio.json'))).toursSeen, [], 'the tours are forgotten');
  await page.click('[data-testid="settings-tab-language"]');
  await page.click('[data-testid="language-en"] button');
  await page.click('[data-testid="settings-tab-accounts"]');
  await page.untilText('.settings-nav h2', /^Settings$/);
  await shoot(page, '08b-settings-accounts-en');
  await page.click('[data-testid="settings-close"]');
  await page.until('[data-testid="check-report"]');
}

// S3: the projects, the new-project wizard and the script editor (in pt-BR; Settings then switches to English).
async function scriptStage(page: Page): Promise<void> {
  const context = { page, shoot, home: HOME };
  await shoot(page, 's3-00-editor-aula');
  await projectsList(context);
  await writeByHand(context);
  const folder = await editLines(context);
  await undoMoveAndScene(context, folder);
  await duplicateAndTrash(context, folder);
  await brokenScript(context);
  await generateWithAi(context);
  await failAndCancel(context);
  await scriptAi(context);
  await sceneElements(context);
  await stageMoment(context);
  await promoteExtra(context);
}

// S4: the cast, the scenarios and the voices of a story (in pt-BR, before Settings switches to English).
async function mediaStages(page: Page): Promise<void> {
  const context = { page, shoot, home: HOME };
  const folder = await storyProject(context);
  await castStage(context, folder);
  await castRepairs(context, folder);
  await scenariosStage(context, folder);
  await voicesStage(context, folder);
  // The sample and every voice job (all pending, one line again, a take) ran in one long-lived voice worker.
  assert.equal(output.match(/gizzy voices: worker ready/g)?.length, 1, 'one voice worker, kept for every job');
  await page.click('[data-testid="tab-script"]');
  await page.until('[data-testid="check-report"]');
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-um-robo-aprende-a-cozinhar"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
}

// A second launch of the app (its own process, the same isolated home) hands its --project folder to this one and
// quits at once; this window opens that project (the single-instance lock).
async function launchAgain(page: Page, folder: string, title: RegExp): Promise<void> {
  const [again, base] = PACKAGED ? [PACKAGED, []] : ['npx', ['electron', '.']];
  const second = spawn(again, [...base, `--project=${folder}`, ...headless], { cwd: STUDIO, stdio: 'ignore', env });
  const code = await Promise.race([new Promise((done) => second.once('exit', done)), new Promise((done) => setTimeout(() => done('still running'), 60_000))]);
  assert.equal(code, 0, 'the second launch quits: one Studio at a time');
  await page.untilText('.editor-title h2', title);
}

async function secondLaunch(page: Page): Promise<void> {
  await launchAgain(page, resolve(STUDIO, '../core/examples/internet-story/en'), /What if the internet stopped/);
  await shoot(page, 's7-01-segunda-abertura');
  await launchAgain(page, FOLDER, /O cupom que deixava mais caro/);
  await page.until('[data-testid="check-report"]');
}

let lastPage: Page | undefined;

async function smoke(): Promise<void> {
  const target = await poll(pageTarget, 'the window');
  const page = devtools(target.webSocketDebuggerUrl);
  lastPage = page;
  await mkdir(SHOTS, { recursive: true });
  for (const step of [languageStep, projectsStep, modelsStep, accountsStep, licenseStep]) await step(page);
  const context = { page, shoot, home: HOME };
  await firstTour(context);
  const bridge = await studio(page);
  await tourAgain(context);
  await scriptStage(page);
  await foldedLines(context);
  await mediaStages(page);
  await videoStage({ page, shoot, home: HOME }, FOLDER);
  await episodeStage({ page, shoot, home: HOME }, FOLDER);
  await seriesWizard({ page, shoot, home: HOME });
  await secondLaunch(page);
  await settings(page);
  await tourInEnglish(context);
  await scriptAiInEnglish(context);
  await inEnglish({ page, shoot, home: HOME });
  // The packaged page has the strict policy (no inline style or script): nothing it shows may need what it refuses.
  if (PACKAGED) assert.deepEqual(page.violations, [], 'the packaged page breaks none of its Content-Security-Policy');
  page.close();
  console.log(JSON.stringify({ window: target.url, ...bridge, screenshots: shots }, null, 1));
}

try {
  await smoke();
  console.log('smoke: ok');
} catch (error) {
  console.error(output.slice(-3000));
  const shown = await lastPage?.evaluate(`location.href + ' | ' + document.body.innerText.slice(0, 600) + ' | ' + document.getElementById('root')?.innerHTML.length + ' | ' + performance.getEntriesByType('resource').map((entry) => entry.name.replace(location.origin, '') + ':' + entry.responseStatus).join(' ')`).catch((reason) => String(reason));
  console.error('page:', shown);
  console.error('console:', lastPage?.problems.join('\n'));
  console.error('smoke: FAILED', error);
  process.exitCode = 1;
} finally {
  const exited = new Promise((done) => app.once('exit', done));
  process.kill(-(app.pid ?? 0), 'SIGTERM');
  await Promise.race([exited, new Promise((done) => setTimeout(done, 5000))]);
  // Electron may still be writing its userData for a moment after the kill.
  const clean = () => rm(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => undefined);
  await clean();
  await new Promise((done) => setTimeout(done, 2000));
  await clean();
}
