// The T29 part of the smoke test: "Neste momento" in the Script tab. On the W3 story's line 01 (the scenario with the
// rehearsal ball and the T28 kite), the kite arcs to the sky with its safe minimum shown before any duration is typed,
// a character throws a prop, the lights go dim, and a duration typed under the minimum is raised to it. Then, on a copy
// of the Fofo example, Nina tickles Fofo ("toca", a contact with its preview).
import { cp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import type { Page } from './devtools.ts';
import { choose, openLine, type Context } from './scriptSteps.ts';
import { tvCuts } from './shotSteps.ts';

type Move = Readonly<{ who: string; path: string; to?: string; duration?: number }>;
type Line = Readonly<{ moves?: readonly Move[]; throw?: Readonly<{ character: string; prop: string; to?: string }>; lights?: string }>;

const FOLDER = (home: string) => join(home, 'Gizzycera', 'projetos', 'gatos-detetives');
const firstLine = async (home: string): Promise<Line> => (JSON.parse(await readFile(join(FOLDER(home), 'script.json'), 'utf8')) as { lines: Line[] }).lines[0]!;
const until = async (check: () => Promise<boolean>, what: string, deadline = Date.now() + 60_000): Promise<void> => {
  if (await check()) return;
  if (Date.now() > deadline) throw new Error(`timed out waiting for: ${what}`);
  await new Promise((done) => setTimeout(done, 200));
  return until(check, what, deadline);
};
const optionsOf = (page: Page, selector: string) => page.evaluate(`[...document.querySelector(${JSON.stringify(selector)}).options].map(({ value }) => value).filter(Boolean)`) as Promise<string[]>;
const kiteMove = async (home: string) => (await firstLine(home)).moves?.find(({ who }) => who === 'kite');
// The moves on top of the window: laid out at the shot's own size first (a wider window wraps less, so the same scroll
// would land lower), the elements fold closed (its preview is in the earlier shots), with room below the last line.
async function showMoment(page: Page): Promise<void> {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await page.evaluate(`document.querySelector('[data-testid="elements-0"]').open = false; document.body.style.paddingBottom = '900px'; document.querySelector('[data-testid="moves-0"]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -90)`);
}

// "+ Movimento", then the kite on an arc to the sky: the check's safe minimum shows under the empty duration.
async function kiteArc({ page, home }: Context): Promise<string> {
  await page.click('[data-testid="add-move-0"]');
  await until(async () => ((await firstLine(home)).moves ?? []).length > 0, 'a move added to line 01');
  const [first] = (await firstLine(home)).moves!;
  await choose(page, `[data-testid="move-who-0-${first!.who}"]`, 'kite');
  await until(async () => (await kiteMove(home)) !== undefined, 'the move is the kite\'s');
  await choose(page, '[data-testid="move-to-0-kite"]', 'sky-center');
  await until(async () => (await kiteMove(home))?.to === 'sky-center', 'the kite arcs to sky-center');
  await page.untilText('[data-testid="move-minimum-0-kite"]', /mínimo seguro: \d+\.\d s/);
  return String(await page.evaluate(`document.querySelector('[data-testid="move-minimum-0-kite"]').innerText`)).match(/(\d+\.\d) s/)![1]!;
}

// "joga": the first character with a body throws a prop that is not the kite (the kite is flying) toward the sky.
async function throwAndLights({ page, home }: Context): Promise<void> {
  const [character] = await optionsOf(page, '[data-testid="throw-character-0"]');
  assert.ok(character, 'a character with a body is on stage to throw');
  await choose(page, '[data-testid="throw-character-0"]', character);
  await page.until('[data-testid="throw-prop-0"]');
  const props = await optionsOf(page, '[data-testid="throw-prop-0"]');
  const prop = props.find((id) => id !== 'kite') ?? props[0]!;
  await choose(page, '[data-testid="throw-prop-0"]', prop);
  await choose(page, '[data-testid="throw-to-0"]', 'sky-right');
  await until(async () => JSON.stringify((await firstLine(home)).throw) === JSON.stringify({ character, prop, to: 'sky-right' }), `${character} throws ${prop} to sky-right`);
  await page.click('[data-testid="lights-choice-0"] [data-value="dim"]');
  await until(async () => (await firstLine(home)).lights === 'dim', 'the lights go dim on line 01');
}

const FOFO_EXAMPLE = fileURLToPath(new URL('../../core/examples/sneeze-kite/pt-BR', import.meta.url));
// The example's project.json names its series one folder up (`../series.pt-BR.json`): it goes next to the copy.
const FOFO_SERIES = fileURLToPath(new URL('../../core/examples/sneeze-kite/series.pt-BR.json', import.meta.url));
const FOFO = (home: string) => join(home, 'Gizzycera', 'projetos', 'segredo-do-fofo');
type FofoLine = Readonly<{ scene?: { characters?: { character: string }[] }; touch?: unknown }>;
const fofoLines = async (home: string): Promise<FofoLine[]> => (JSON.parse(await readFile(join(FOFO(home), 'script.json'), 'utf8')) as { lines: FofoLine[] }).lines;
const withBoth = (line: FofoLine) => ['nina', 'fofo'].every((id) => line.scene?.characters?.some(({ character }) => character === id));

// A copy of the Fofo example (without its renders and voices): on the first line with Nina and Fofo on stage, "toca"
// Nina → Fofo, a tickle; script.json gets its `touch` and the row shows the contact's still.
async function fofoTickle({ page, shoot, home }: Context): Promise<void> {
  await cp(FOFO_EXAMPLE, FOFO(home), { recursive: true, filter: (source) => !/[/\\](output|voice)$/.test(source) });
  await cp(FOFO_SERIES, join(FOFO(home), '..', 'series.pt-BR.json'));
  const index = (await fofoLines(home)).findIndex(withBoth);
  assert.ok(index >= 0, 'the Fofo example has a line with Nina and Fofo on stage');
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-segredo-do-fofo"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
  await openLine(page, index);
  await page.evaluate(`document.querySelector('[data-testid="moment-${index}"]').open = true`);
  await choose(page, `[data-testid="touch-by-${index}"]`, 'nina');
  await choose(page, `[data-testid="touch-target-${index}"]`, 'fofo');
  await choose(page, `[data-testid="touch-kind-${index}"]`, 'tickle');
  const touch = async () => JSON.stringify((await fofoLines(home))[index]?.touch);
  await until(async () => (await touch()) === JSON.stringify({ by: 'nina', target: 'fofo', kind: 'tickle' }), 'Nina tickles Fofo in script.json');
  assert.match(await readFile(join(FOFO(home), 'script.json'), 'utf8'), /"touch"/);
  await page.until(`[data-testid="contact-preview-touch-${index}"]`);
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await page.evaluate(`document.querySelector('[data-testid="elements-${index}"]').open = false; document.body.style.paddingBottom = '900px'; document.querySelector('[data-testid="touch-${index}"]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -90)`);
  await new Promise((done) => setTimeout(done, 1500));
  await shoot(page, 'vivos-05b-cosquinha');
  await page.evaluate(`document.body.style.paddingBottom = ''`);
}

/** A move with its safe minimum, a throw and dim lights on line 01; a duration under the minimum becomes the minimum; a tickle. */
export async function stageMoment(context: Context): Promise<void> {
  const { page, shoot, home } = context;
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-gatos-detetives"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
  await openLine(page, 0);
  await page.evaluate(`document.querySelector('[data-testid="moment-0"]').open = true`);
  const minimum = await kiteArc(context);
  await throwAndLights(context);
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await showMoment(page);
  await shoot(page, 'vivos-04-neste-momento');
  await page.type('[data-testid="move-duration-0-kite"]', '0.2');
  await until(async () => (await kiteMove(home))?.duration === 0.2, 'the typed 0.2 s saved');
  await page.untilText('[data-testid="move-minimum-0-kite"]', /Abaixo do mínimo seguro/);
  await showMoment(page);
  await shoot(page, 'vivos-05-abaixo-do-minimo');
  await page.evaluate(`document.querySelector('[data-testid="move-duration-0-kite"]').blur()`);
  await page.evaluate(`document.body.style.paddingBottom = ''`);
  await until(async () => (await kiteMove(home))?.duration === Number(minimum), `leaving the field raises 0.2 s to the safe ${minimum} s`);
  // A farther target makes the kept duration too fast: once the check has planned the new arc, the field says so and
  // "usar X s" raises it (it never clamps on a stale minimum).
  await choose(page, '[data-testid="move-to-0-kite"]', 'far-left');
  await page.untilText('[data-testid="move-minimum-0-kite"]', /Abaixo do mínimo seguro \(\d+\.\d s\)/);
  const farther = String(await page.evaluate(`document.querySelector('[data-testid="move-minimum-0-kite"]').innerText`)).match(/(\d+\.\d) s/)![1]!;
  await page.click('[data-testid="move-use-minimum-0-kite"]');
  await until(async () => (await kiteMove(home))?.duration === Number(farther), `"usar ${farther} s" raises the duration`);
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await fofoTickle(context);
  await tvCuts(context);
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-um-robo-aprende-a-cozinhar"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
}
