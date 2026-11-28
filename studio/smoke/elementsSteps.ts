// The T28 part of the smoke test: "Elementos da cena" in the Script tab. On the W3 story (its line 01 opens a scenario,
// staged with the rehearsal ball), a kite ("pipa") comes from the gallery, is dragged on the small preview, gets
// nudged with the arrow keys, gets `flutter`, and the folded row shows its chip; script.json holds it.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Page } from './devtools.ts';
import { choose, openLine, type Context } from './scriptSteps.ts';

type Prop = Readonly<{ prop: string; id: string; position?: unknown; motion?: string }>;
type Line = Readonly<{ scene?: Readonly<{ props?: readonly Prop[] }> }>;

const FOLDER = (home: string) => join(home, 'Gizzycera', 'projetos', 'gatos-detetives');
const kiteOf = async (home: string) => ((JSON.parse(await readFile(join(FOLDER(home), 'script.json'), 'utf8')) as { lines: Line[] }).lines[0]?.scene?.props ?? []).find(({ prop }) => prop === 'kite');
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
  await page.evaluate(`document.querySelector('[data-testid="elements-0"]').open = true`);
  await page.click('[data-testid="add-element-0"]');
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
