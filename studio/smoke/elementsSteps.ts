// The T28 part of the smoke test: "Elementos da cena" in the Script tab. On the W3 story (its line 01 opens a scenario,
// staged with the rehearsal ball), a kite ("pipa") comes from the gallery, is dragged on the small preview, gets
// nudged with the arrow keys, gets `flutter`, and the folded row shows its chip; script.json holds it.
// The T30 part: the kite goes to `sky-left`, a cat ("gato") comes from the gallery and is made to talk as "Mia" (a cast
// member on the four-legged rig, standing where the cat stood), and the Cast tab draws her with the animal option grid.
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Page } from './devtools.ts';
import { choose, openLine, type Context } from './scriptSteps.ts';

type Prop = Readonly<{ prop: string; id: string; position?: unknown; motion?: string; label?: Readonly<{ text: string }>; scale?: number }>;
type Scene = Readonly<{ props?: readonly Prop[]; extras?: readonly Readonly<{ animal: string; id?: string }>[]; characters?: readonly Readonly<{ character: string; position?: unknown }>[] }>;
type Line = Readonly<{ scene?: Scene }>;

const FOLDER = (home: string) => join(home, 'Gizzycera', 'projetos', 'gatos-detetives');
const sceneOf = async (home: string): Promise<Scene> => (JSON.parse(await readFile(join(FOLDER(home), 'script.json'), 'utf8')) as { lines: Line[] }).lines[0]?.scene ?? {};
const kiteOf = async (home: string) => ((await sceneOf(home)).props ?? []).find(({ prop }) => prop === 'kite');
const exists = (file: string) => access(file).then(() => true, () => false);
const until = async (check: () => Promise<boolean>, what: string, deadline = Date.now() + 60_000): Promise<void> => {
  if (await check()) return;
  if (Date.now() > deadline) throw new Error(`timed out waiting for: ${what}`);
  await new Promise((done) => setTimeout(done, 200));
  return until(check, what, deadline);
};

// A press, three moves and a release on the small preview (from its middle to a point up and to the right).
async function dragOnPreview(page: Page, selector: string): Promise<void> {
  await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'center' })`);
  const box = (await page.evaluate(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: box.left, y: box.top, width: box.width, height: box.height }; })()`)) as { x: number; y: number; width: number; height: number };
  const at = (share: Readonly<{ x: number; y: number }>) => ({ x: box.x + box.width * share.x, y: box.y + box.height * share.y });
  const mouse = (type: string, point: Readonly<{ x: number; y: number }>) => page.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await mouse('mousePressed', at({ x: 0.5, y: 0.6 }));
  for (const share of [{ x: 0.55, y: 0.5 }, { x: 0.62, y: 0.4 }, { x: 0.7, y: 0.32 }]) await mouse('mouseMoved', at(share));
  await mouse('mouseReleased', at({ x: 0.7, y: 0.32 }));
}

/** "+ Adicionar" → "pipa", a drag on the preview, `flutter`, then the folded row with its chip. */
export async function sceneElements({ page, shoot, home }: Context): Promise<void> {
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-gatos-detetives"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
  await openLine(page, 0);
  // "Adicionar na cena → Objeto" opens the elements and their gallery at once.
  await page.click('[data-testid="add-object-0"]');
  await page.until('[data-testid="element-gallery"] [data-testid="gallery-prop-kite"]');
  await page.type('[data-testid="gallery-search"]', 'vento');
  await page.untilText('[data-testid="element-gallery"]', /pipa/);
  await shoot(page, 'vivos-01-galeria');
  await page.click('[data-testid="gallery-prop-kite"]');
  await until(async () => (await kiteOf(home))?.position === 'center', 'the kite saved at the center of line 01');
  await page.until('[data-testid="scene-placer-0"] canvas, [data-testid="scene-placer-0"] svg');
  await dragOnPreview(page, '[data-testid="scene-placer-0"]');
  await until(async () => typeof (await kiteOf(home))?.position === 'object', 'the dragged point saved');
  const { position } = (await kiteOf(home))!;
  assert.deepEqual(position, { x: 0.7, y: 0.32 }, 'the point under the pointer, in frame fractions');
  await page.evaluate(`document.querySelector('[data-testid="scene-placer-0"]').focus()`);
  for (const modifiers of [8, 0]) {
    await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37, modifiers });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37, modifiers });
  }
  await until(async () => JSON.stringify((await kiteOf(home))?.position) === JSON.stringify({ x: 0.64, y: 0.32 }), 'Shift+← then ← nudge the kite by 0.05 and 0.01');
  await choose(page, '[data-testid="element-motion-kite"]', 'flutter');
  await until(async () => (await kiteOf(home))?.motion === 'flutter', 'the kite flutters');
  await page.type('[data-testid="element-label-kite"]', 'Pipa 1');
  await choose(page, '[data-testid="element-scale-kite"]', '1.5');
  await until(async () => (await kiteOf(home))?.label?.text === 'Pipa 1' && (await kiteOf(home))?.scale === 1.5, 'the kite has its text and its size');
  // "Adicionar na cena → Efeito sonoro": the effect of the line, heard before it is kept.
  await page.click('[data-testid="add-effect-0"]');
  await page.until('[data-testid="extras-0"][open]');
  await choose(page, '[data-testid="sfx-0"]', 'boing');
  await page.until('[data-testid="sfx-0-listen"]:not(:disabled)');
  await page.click('[data-testid="add-interaction-0"]');
  await page.until('[data-testid="moment-0"][open] [data-testid="interactions-0"]');
  await page.until('[data-testid="project-music"] [data-testid="editor-music"]');
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await page.evaluate(`document.querySelector('[data-testid="elements-0"]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -80)`);
  await shoot(page, 'vivos-02-elemento');
  await page.click('[data-testid="line-toggle-0"]');
  await page.until('[data-testid="line-0"][data-open="false"]');
  await page.untilText('[data-testid="line-0"] .row-facts', /pipa/);
  await page.evaluate('window.scrollTo(0, 0)');
  await shoot(page, 'vivos-03-fala-recolhida');
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-um-robo-aprende-a-cozinhar"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
}

// The part on top of the window, laid out at the shot's own size first (a wider window wraps less: the same scroll
// would land elsewhere).
async function inView(page: Page, selector: string): Promise<void> {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start' }); window.scrollBy(0, -90)`);
}

// A text box's whole value replaced by typing (select all, then the new text).
async function retype(page: Page, selector: string, text: string): Promise<void> {
  await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).select()`);
  await page.type(selector, text);
}

/** The kite to `sky-left`, then a cat from the gallery made to talk as "Mia"; the Cast tab shows her on her animal rig. */
export async function promoteExtra({ page, shoot, home }: Context): Promise<void> {
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-gatos-detetives"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
  await openLine(page, 0);
  await page.evaluate(`document.querySelector('[data-testid="elements-0"]').open = true`);
  await choose(page, '[data-testid="element-position-kite"]', 'sky-left');
  await until(async () => (await kiteOf(home))?.position === 'sky-left', 'the kite at sky-left');
  await page.click('[data-testid="add-element-0"]');
  await page.type('[data-testid="gallery-search"]', 'gato');
  await page.click('[data-testid="gallery-animal-cat"]');
  await until(async () => ((await sceneOf(home)).extras ?? []).some(({ animal }) => animal === 'cat'), 'the cat saved among the extras');
  await page.click('[data-testid="element-promote-cat"]');
  await page.untilText('[data-testid="promote-dialog"]', /Fazer gato falar/);
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="promote-name"]').value`), 'Gato', "the animal's name in the project language comes first");
  assert.equal(await page.evaluate(`document.querySelector('[data-testid="promote-id"]').value`), 'cat', "the extra's own id, while it is free");
  // bia and caio already stand on line 01: a third character passes the 9:16 limit, and the dialog says so first
  await page.untilText('[data-testid="promote-crowded"]', /já tem 2 personagens, o máximo em 9:16/);
  await retype(page, '[data-testid="promote-name"]', 'Mia');
  await retype(page, '[data-testid="promote-id"]', 'mia');
  await page.untilText('[data-testid="promote-dialog"]', /cast\/mia\.json/);
  await shoot(page, 'vivos-06-fazer-falar');
  await page.click('[data-testid="promote-confirm"]');
  await until(async () => ((await sceneOf(home)).characters ?? []).some(({ character }) => character === 'mia'), 'Mia among the characters of line 01');
  const scene = await sceneOf(home);
  assert.equal((scene.extras ?? []).some(({ animal }) => animal === 'cat'), false, 'the cat left the extras');
  assert.deepEqual(scene.characters?.find(({ character }) => character === 'mia'), { character: 'mia', position: 'left' }, 'far-left stands at left');
  assert.equal((await kiteOf(home))?.position, 'sky-left');
  assert.ok(await exists(join(FOLDER(home), 'cast', 'mia.json')), 'cast/mia.json written');
  const mia = JSON.parse(await readFile(join(FOLDER(home), 'cast', 'mia.json'), 'utf8')) as { rig: string; parameters: object; voice: { id: string } };
  assert.deepEqual([mia.rig, mia.parameters, mia.voice.id], ['quadruped', { animal: 'cat' }, 'vivian']);
  await page.until('[data-testid="save-status"][data-status="saved"]');
  await page.untilText('[data-testid="check-report"]', /no máximo 2 personagens em 9:16 \(a cena tem 3\)/);
  await page.evaluate(`document.querySelector('[data-testid="elements-0"]').open = true`);
  // three characters in 9:16 is the check's error, and the small preview cannot place them: it says so
  await page.untilText('[data-testid="placer-crowded-0"]', /personagens demais para 9:16/);
  await inView(page, '[data-testid="elements-0"]');
  await shoot(page, 'vivos-07-mia-em-cena');
  await page.click('[data-testid="tab-cast"]');
  await page.click('[data-testid="cast-screen"] [data-testid="member-mia"]');
  await page.untilText('[data-testid="character-rig"] [aria-checked="true"]', /Quatro patas/);
  await page.click('[data-testid="param-animal"] .option-current');
  await page.until('[data-testid="param-animal"] .option-choice[data-value="dog"] svg');
  await page.until('[data-testid="live-preview"] .player-frame svg');
  await page.until('[data-testid="member-mia"] svg');
  await page.untilText('[data-testid="preview-poses"]', /assustado/);
  assert.equal(/mãos na boca/.test(String(await page.evaluate(`document.querySelector('[data-testid="preview-poses"]').innerText`))), false, 'an animal has no hands to put on its mouth');
  await inView(page, '[data-testid="body-fields"]');
  await shoot(page, 'vivos-08-elenco-animal');
  await page.click('[data-testid="param-animal"] .option-current');
  await page.click('[data-testid="tab-script"]');
  await page.until('[data-testid="check-report"]');
  await page.click('[data-testid="go-home"]');
  await page.click('[data-testid="project-um-robo-aprende-a-cozinhar"] [data-testid="project-open"]');
  await page.until('[data-testid="check-report"]');
}
