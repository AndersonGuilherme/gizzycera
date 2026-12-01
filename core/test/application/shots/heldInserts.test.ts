import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometryOf, runStageOf } from '../../../src/application/use-cases/shots/shotStage.ts';
import { timelineShots } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ShotJson } from '../../../src/domain/shot/ShotType.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { realFacts, realProject } from './realRigFixture.ts';
import { built, type ShotTestLine } from './shotFixture.ts';

// A held prop matters with its holder: an automatic insert frames the holder (a medium with the prop), never a headless body.
type Placed = Readonly<{ prop: string; id: string; position: Readonly<{ x: number; y: number }>; scale?: number }>;

const field = (props: readonly Placed[], right = 'pino'): ScenarioScene => ({
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'fofo', position: 'left' }, { character: right, position: 'right' }], props: [...props],
});

async function shotsOf(project: Project): Promise<{ props: VideoProps; shots: ShotJson[] }> {
  const props = await built(project, false);
  return { props, shots: timelineShots(project, props, realFacts()) };
}

const brief = (shots: readonly ShotJson[]): string => shots.map(({ type, who, from, framing }) => `${type} ${(who ?? []).join('+')}@${from} z${framing.zoom}`).join(', ');

/** How far a head's drawing (fur, ears, hair, a ponytail, a hat, the outline) reaches past its box, a share of it per side. */
const DRAWN = 0.3;
type Built = Readonly<{ props: VideoProps; shots: readonly ShotJson[]; reach?: number }>;

/** Every head of the shot's figures (grown by `reach` a side, as drawn), framed, every 3rd frame of its span. */
function framedHeads(project: Project, { props, shots, reach = 0 }: Built, index: number): Box[] {
  const shot = shots[index]!;
  const clock = VideoClock.of(props.totalFrames);
  const run = SceneRuns.of(props, clock).each().find((each) => each.key === shot.sceneKey)!;
  const stage = runStageOf({ project, facts: realFacts(), clock }, run);
  const to = shots[index + 1]?.sceneKey === shot.sceneKey ? shots[index + 1]!.from : stage.to;
  const frames = Array.from({ length: Math.ceil((to - shot.from) / 3) }, (_unused, step) => shot.from + 3 * step);
  const framing = Framing.of({ ...shot.framing, rotation: 0 });
  return geometryOf(realFacts(), stage, frames).figures.map(({ id, head }) => framedBox(Box.of(id, {
    x: head.x - reach * head.width, y: head.y - reach * head.height, width: head.width * (1 + 2 * reach), height: head.height * (1 + 2 * reach),
  }), framing, project.aspect()));
}

const insideOf = (project: Project) => (box: Box): boolean => {
  const [width, height] = [project.aspect().width(), project.aspect().height()];
  return box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1;
};

const offScreen = (project: Project) => (box: Box): boolean =>
  !box.overlaps(Box.of('quadro', { x: 0, y: 0, width: project.aspect().width(), height: project.aspect().height() }));

type Held = Readonly<{ holder: string; other: string; placed: Placed }>;

/**
 * Lines: the scene, then the holder picks the prop up (as Fofo picks up the apple) while the other one talks. The holder
 * never speaks, so no close on the holder bounds its medium (a medium frames at most 0.75 × a close on the same subject).
 */
const heldLines = ({ holder, other, placed }: Held, shot?: ShotTestLine['shot']): ShotTestLine[] => [
  { speaker: other, scene: field([placed], holder === 'fofo' ? other : holder) }, { speaker: other },
  { speaker: other, hold: { character: holder, prop: placed.id }, ...(shot ? { shot } : {}) }, { speaker: other }, { speaker: other }, { speaker: other },
];

// Pino's medium reads as a wide beside his close (his head box holds the hat), so the book is Nina's here.
const HELD: readonly Held[] = [
  { holder: 'fofo', other: 'nina', placed: { prop: 'apple', id: 'apple-1', position: { x: 0.4, y: 0.78 } } },
  { holder: 'nina', other: 'fofo', placed: { prop: 'book', id: 'escudo', position: { x: 0.62, y: 0.78 } } },
];

for (const held of HELD) {
  const { holder, placed } = held;
  test(`a held ${placed.prop} gets no automatic insert: a medium on ${holder}, the ${placed.prop} in frame and the head wholly inside`, async () => {
    const project = realProject(heldLines(held), { pacing: 'tv' });
    const { props, shots } = await shotsOf(project);
    assert.ok(shots.every(({ type }) => type !== 'insert'), brief(shots));
    const index = shots.findIndex(({ who }) => (who ?? []).includes(placed.id));
    assert.ok(index >= 0, `the held ${placed.id} is framed with its holder: ${brief(shots)}`);
    assert.deepEqual([shots[index]!.type, shots[index]!.who![0]], ['medium', holder], brief(shots));
    const head = framedHeads(project, { props, shots }, index).filter(({ label }) => label === holder);
    assert.ok(head.every(insideOf(project)), `${holder}'s head wholly inside: ${brief(shots)}`);
  });
}

test('a named insert on a held prop keeps every head wholly in frame or wholly out, never cut by an edge', async () => {
  for (const held of HELD) {
    const project = realProject(heldLines(held, { type: 'insert', who: held.placed.id }), { pacing: 'tv' });
    const { props, shots } = await shotsOf(project);
    const asked = props.segments[2]!.start;
    const index = shots.filter(({ from }) => from <= asked).length - 1;
    const cut = framedHeads(project, { props, shots }, index).filter((head) => !insideOf(project)(head) && !offScreen(project)(head));
    assert.deepEqual(cut.map(({ label, x, y }) => `${label} ${Math.round(x)},${Math.round(y)}`), [], brief(shots));
  }
});

// A small apple high in the sky: at the insert cap it would fill under 12 % of the frame height (nearly empty sky).
const SKY: Placed = { prop: 'apple', id: 'sky-apple', position: { x: 0.3, y: 0.22 }, scale: 0.5 };

test('a named insert on a tiny prop in the sky falls back to a medium on the nearest character', async () => {
  const lines: ShotTestLine[] = [{ speaker: 'pino', scene: field([SKY]) }, { speaker: 'pino', shot: { type: 'insert', who: SKY.id } }, { speaker: 'pino' }];
  const { shots } = await shotsOf(realProject(lines, { pacing: 'tv' }));
  assert.ok(shots.every(({ type }) => type !== 'insert'), brief(shots));
  assert.ok(shots.some(({ type, who }) => type === 'medium' && who?.[0] === 'fofo'), brief(shots));
});

test('an automatic insert on a tiny prop in the sky falls back to the wide', async () => {
  // The apple comes in on line 3 (a prop a later line adds is a stage moment worth an insert).
  const lines: ShotTestLine[] = [{ speaker: 'pino', scene: field([]) }, { speaker: 'fofo' }, { speaker: 'pino', props: [SKY] }, { speaker: 'fofo' }, { speaker: 'pino' }];
  const { shots } = await shotsOf(realProject(lines, { pacing: 'tv' }));
  assert.ok(shots.every(({ type, who }) => type !== 'insert' && !(who ?? []).includes(SKY.id)), brief(shots));
});

// Any shot, any cast member: a head, as drawn (fur, ears, hair, a ponytail, a hat), is wholly in the frame or wholly out of it.
const cutHeads = (project: Project, built: Built): string[] => [...new Set(built.shots.flatMap((shot, index) => framedHeads(project, { ...built, reach: DRAWN }, index)
  .filter((head) => !insideOf(project)(head) && !offScreen(project)(head)).map(({ label }) => `${shot.type}@${shot.from}: ${label}`)))];

test('in a trio talking at tv pace, no shot cuts a cast member\'s drawn head with a frame edge', async () => {
  const scene: ScenarioScene = { ...field([]), characters: [{ character: 'fofo', position: 'left' }, { character: 'nina', position: 'center' }, { character: 'pino', position: 'right' }] };
  const speakers = ['nina', 'pino', 'fofo', 'nina', 'fofo', 'pino', 'nina', 'fofo'];
  const project = realProject(speakers.map((speaker, index) => ({ speaker, ...(index === 0 ? { scene } : {}) })), { pacing: 'tv' });
  const { props, shots } = await shotsOf(project);
  assert.ok(shots.filter(({ type }) => type !== 'wide').length >= 3, brief(shots));
  assert.deepEqual(cutHeads(project, { props, shots }), [], brief(shots));
});

// As at 2:46 of the v2 animatic: Fofo and Nina side by side, a two and closes; no hair, ear or ponytail at an edge.
test('a pair side by side (named two, then closes and mediums): no drawn head grazes a frame edge', async () => {
  const scene: ScenarioScene = { ...field([]), characters: [{ character: 'fofo', position: 'left' }, { character: 'nina', position: 'right' }] };
  const lines: ShotTestLine[] = [{ speaker: 'nina', scene }, { speaker: 'fofo', shot: { type: 'two', who: ['fofo', 'nina'] } }, { speaker: 'nina' }, { speaker: 'fofo' }, { speaker: 'nina' }, { speaker: 'fofo' }];
  const project = realProject(lines, { pacing: 'tv' });
  const { props, shots } = await shotsOf(project);
  assert.deepEqual(cutHeads(project, { props, shots }), [], brief(shots));
});
