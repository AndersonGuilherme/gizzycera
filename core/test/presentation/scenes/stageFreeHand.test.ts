import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import { GRIP } from '../../../src/domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { SCENE_LIBRARY } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import type { CastMember } from '../../../src/presentation/scenes/SceneRegistry.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { drawnHand } from '../../support/drawnReach.ts';

// Free hand on the real rigs: Nina and Fofo each hold a kite and take hands. Holding hands takes the hand on the
// partner's side, so each kite is in the drawn hand away from the partner (both aspects), not with the arm that holds.
const CAST: readonly CastMember[] = [{ id: 'nina', rig: 'gizzy', parameters: { hair: 'ponytail' } }, { id: 'fofo', rig: 'gizzy', parameters: { species: 'werewolf' } }];
const COLORS: Readonly<Record<string, string>> = { nina: '#f28c28', fofo: '#3d9be0' };
const kite = (id: string) => ({ prop: 'kite-line', id: `${id}-kite`, at: { of: id }, colors: { main: COLORS[id]! } });
const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' },
  characters: [{ character: 'nina', position: 'left' }, { character: 'fofo', position: 'right' }], props: [kite('nina'), kite('fofo')],
};
const HOLD: readonly StageEventJson[] = [{ frame: 0, changes: { holdHands: { between: ['nina', 'fofo'] } } }];

function runOf(aspect: AspectRatio, events: readonly StageEventJson[]) {
  const spots = Placement.for(SCENE.characters, aspect);
  const context = { aspect, motion: 'standard' as const, facts: SCENE_LIBRARY, anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  const frames = StageFrames.of({ base: SCENE, events, ends: [150, 300] }, context);
  const figuresAt = (frame: number) => drawnFigures(spots, frames.at(frame), { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast: CAST });
  return { frames, figuresAt };
}

/** Where a held kite's grip is at `frame` (px, before its holder's body motion). */
function gripOf(frames: StageFrames, frame: number, id: string): Point {
  const prop = frames.at(frame).props.find((each) => each.id === id)!;
  const facts = SCENE_LIBRARY.prop(prop.prop)!;
  return PropFrame.of(facts).pointFor(prop.ground, prop.height, facts.anchors[GRIP]!);
}
const distance = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

for (const aspect of ['16:9', '9:16']) {
  test(`free hand (${aspect}): each kite's grip is in the drawn hand away from the partner, not with the holding arm`, () => {
    const { frames, figuresAt } = runOf(AspectRatio.of(aspect), HOLD);
    const frame = Math.max(...frames.contacts().map(({ reached }) => reached)) + 5;
    const figures = figuresAt(frame);
    for (const id of ['nina', 'fofo']) {
      const figure = figures.find(({ spot }) => spot.character === id)!;
      const grip = gripOf(frames, frame, `${id}-kite`);
      assert.ok(distance(grip, drawnHand(figure, 'left')) <= 4, `${id}: grip ${JSON.stringify(grip)} vs far hand ${JSON.stringify(drawnHand(figure, 'left'))}`);
      assert.ok(distance(grip, drawnHand(figure, 'right')) > 40, `${id}: the kite is not in the hand that holds`);
      assert.equal(figure.overArm, 'right');
      assert.deepEqual(figure.touches?.hand, [], `${id}'s kite is drawn with the body, not the holding arm`);
    }
  });
}

/** The test's markup module, bundled from its JSX (node runs no .tsx) next to the packages it imports. */
async function markupModule(): Promise<typeof import('../../support/stageMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/stage-markup-free-hand/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/stageMarkup.tsx', import.meta.url));
  const out = `${folder}stageMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

/** A box placed on the stage (a figure's, a prop's): its left and its width (px), and the markup from it on. */
type Placed = Readonly<{ left: number; width: number; text: string }>;
const boxesOf = (markup: string): Placed[] => markup.split('<div style="position:absolute;left:').slice(1).map((text) => (
  { left: Number.parseFloat(text), width: Number.parseFloat(/<svg[^>]*\swidth="([\d.]+)"/.exec(text)?.[1] ?? 'NaN'), text }
));
const centre = (box: Placed): number => box.left + box.width / 2;

/** The centre of the kite drawn in `color` and of its holder (drawn right before it: its body, or the arm that has it). */
function kiteAndHolder(boxes: readonly Placed[], color: string): Readonly<{ kite: number; holder: number }> {
  const index = boxes.findIndex(({ text }) => text.slice(0, text.indexOf('</svg>')).includes(color));
  assert.ok(index > 0, `a kite in ${color} is drawn after its holder`);
  return { kite: centre(boxes[index]!), holder: centre(boxes[index - 1]!) };
}

/** Which way each kite is drawn from its holder: 1 away from the partner, -1 toward it. */
function kiteWays(markup: string): Readonly<Record<string, number>> {
  const boxes = boxesOf(markup);
  const [nina, fofo] = [kiteAndHolder(boxes, COLORS.nina!), kiteAndHolder(boxes, COLORS.fofo!)];
  const way = (own: typeof nina, partner: typeof nina) => Math.sign(own.kite - own.holder) * Math.sign(own.holder - partner.holder);
  return { nina: way(nina, fofo), fofo: way(fofo, nina) };
}

for (const aspect of ['16:9', '9:16']) {
  test(`free hand (${aspect}): the stage draws each kite on its holder's side away from the partner while they hold hands`, async () => {
    const { stageMarkup } = await markupModule();
    const drawn = (events: readonly StageEventJson[]) => stageMarkup({ aspect, scene: SCENE, cast: CAST, events, poses: [] }, 30);
    assert.deepEqual(kiteWays(drawn([])), { nina: -1, fofo: -1 }, 'facing each other, unheld: in the facing hand');
    assert.deepEqual(kiteWays(drawn(HOLD)), { nina: 1, fofo: 1 });
  });
}
