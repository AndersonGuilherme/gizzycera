import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepOutOf } from '../../../src/application/use-cases/shots/shotKeepOut.ts';
import { lineIndexOf, segmentEnd } from '../../../src/application/use-cases/shots/shotLines.ts';
import { geometryOf, runStageOf } from '../../../src/application/use-cases/shots/shotStage.ts';
import { timelineShots } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { insertMoment } from '../../../src/domain/shot/shotSamples.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ShotJson } from '../../../src/domain/shot/ShotType.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { REAL_CHARACTERS, realFacts, realProject } from './realRigFixture.ts';
import { built, type ShotTestLine } from './shotFixture.ts';

// C1 calibration on the bundled rigs (the review's probe numbers): 16:9, the standard caption and a HUD.
const HUD = { fields: [{ label: 'VENTO', value: '0' }], bar: { label: 'pipas no céu', value: 0 } };
const field = (characters: CharacterInScene[], extra: Partial<ScenarioScene> = {}): ScenarioScene =>
  ({ type: 'scenario', background: { vector: 'field' }, characters, hud: HUD, ...extra });
const trioAround = (who: string): CharacterInScene[] => {
  const [left, right] = REAL_CHARACTERS.filter((one) => one !== who);
  return [{ character: left!, position: 'left' }, { character: who, position: 'center' }, { character: right!, position: 'right' }];
};

/** A scene, then a named close on `who`, a named medium on `who`, and a plain line. */
const closeThenMedium = (who: string, scene: ScenarioScene): ShotTestLine[] =>
  [{ speaker: who, scene }, { speaker: who, shot: { type: 'close', who } }, { speaker: who, shot: { type: 'medium', who } }, { speaker: who }];

async function shotsOf(project: Project): Promise<{ props: VideoProps; shots: ShotJson[] }> {
  const props = await built(project, false);
  return { props, shots: timelineShots(project, props, realFacts()) };
}

/** The share of the frame height the subject's head takes in the shot (at its first frame). */
function headShare(project: Project, props: VideoProps, shot: ShotJson): number {
  const clock = VideoClock.of(props.totalFrames);
  const run = SceneRuns.of(props, clock).each().find((each) => each.key === shot.sceneKey)!;
  const stage = runStageOf({ project, facts: realFacts(), clock }, run);
  const head = geometryOf(realFacts(), stage, [shot.from]).figures.find(({ id }) => id === shot.who![0])!.head;
  return (head.height * shot.framing.zoom) / project.aspect().height();
}

for (const who of REAL_CHARACTERS) {
  // The close's headroom is the head's drawn reach (0.3 head), so no hair, ear or hat meets the top edge: about 0.89 of the old zooms.
  test(`${who}: a close fills about 0.5 of the frame with the head (at least 1.6 at a trio spot, 1.42 alone); a medium sits between`, async () => {
    for (const [scene, least] of [[field(trioAround(who)), 1.6], [field([{ character: who, position: 'center' }]), 1.42]] as const) {
      const project = realProject(closeThenMedium(who, scene));
      const { props, shots } = await shotsOf(project);
      const close = shots.find(({ type }) => type === 'close')!;
      const label = shots.map(({ type, framing }) => `${type} ${framing.zoom}`).join(', ');
      assert.ok(close.framing.zoom >= least, label);
      // At most the region's share (the drawn head always fits); less when the search zooms out to keep a neighbour's head whole.
      const share = headShare(project, props, close);
      assert.ok(share <= 0.87 / 1.75 + 0.01 && share >= 0.4, `${label}: head share ${share}`);
      const medium = shots.find(({ type }) => type === 'medium');
      assert.ok(medium ? medium.framing.zoom >= 1.3 && medium.framing.zoom <= 0.8 * close.framing.zoom : 0.75 * close.framing.zoom < 1.3, label);
    }
  });
}

/** Every face on screen, every 3rd frame of every shot, against the text of the line it falls in. */
function facesUnderText(project: Project, props: VideoProps, shots: readonly ShotJson[]): string[] {
  const [facts, clock, aspect] = [realFacts(), VideoClock.of(props.totalFrames), project.aspect()];
  const stages = SceneRuns.of(props, clock).each().filter((run) => run.track).map((run) => runStageOf({ project, facts, clock }, run));
  const [lines, keepOut] = [lineIndexOf(project.script().lines().each()), keepOutOf(project, facts)];
  const screen = Box.of('quadro', { x: 0, y: 0, width: aspect.width(), height: aspect.height() });
  return shots.flatMap((shot, index) => {
    const stage = stages.find(({ run }) => run.key === shot.sceneKey)!;
    const to = shots[index + 1]?.sceneKey === shot.sceneKey ? shots[index + 1]!.from : stage.to;
    return Array.from({ length: Math.ceil((to - shot.from) / 3) }, (_unused, step) => shot.from + 3 * step).flatMap((frame) => {
      const segment = stage.run.segments.find((each) => each.start <= frame && frame < segmentEnd(each)) ?? stage.run.segments.at(-1)!;
      const texts = keepOut([lines.get(segment.lineId)!], lines.get(stage.run.segments[0]!.lineId)!);
      const view = geometryOf(facts, stage, [frame]);
      const faces = [...view.figures.map(({ head }) => head), ...view.elements.flatMap(({ id, head }) => (head ? [Box.of(id, { x: head.x, y: head.y, width: head.width, height: head.height })] : []))];
      return faces.map((face) => framedBox(face, Framing.of({ ...shot.framing, rotation: 0 }), aspect)).filter((face) => face.overlaps(screen))
        .flatMap((face) => texts.overlapping(face).map((text) => `${shot.type}@${frame}: ${face.label} under ${text.label}`));
    });
  });
}

/** The insert's element at its moment (`insertMoment`), framed, wholly inside the frame. */
function flowerInFrame(project: Project, props: VideoProps, { insert, to }: Readonly<{ insert: ShotJson; to: number }>): boolean {
  const clock = VideoClock.of(props.totalFrames);
  const run = SceneRuns.of(props, clock).each().find((each) => each.key === insert.sceneKey)!;
  const stage = runStageOf({ project, facts: realFacts(), clock }, run);
  const moves = stage.frames.moves().map(({ who, start, frames }) => ({ who, start: clock.toTimeline(run.from + start), frames }));
  const moment = insertMoment('flower', { from: insert.from, to }, moves);
  const flower = geometryOf(realFacts(), stage, [moment]).elements.find(({ id }) => id === 'flower')!.box;
  const seen = framedBox(flower, Framing.of({ ...insert.framing, rotation: 0 }), project.aspect());
  return seen.x >= -1 && seen.y >= -1 && seen.x + seen.width <= project.aspect().width() + 1 && seen.y + seen.height <= project.aspect().height() + 1;
}

const CAT_AT_CAPTION = { animal: 'cat', id: 'cat', position: { x: 0.37, y: 0.76 }, direction: 'left', motion: 'idle' } as const;

test('a cat lying on the caption line among the trio (Fofo\'s field): tv shots keep every face off the caption and the HUD, each cut visible', async () => {
  const scene = field(trioAround('pino'), { extras: [CAT_AT_CAPTION] });
  const speakers = ['nina', 'pino', 'fofo', 'nina', 'fofo', 'pino', 'nina', 'fofo'];
  const project = realProject(speakers.map((speaker, index) => ({ speaker, ...(index === 0 ? { scene } : {}) })), { pacing: 'tv' });
  const { props, shots } = await shotsOf(project);
  assert.ok(shots.filter(({ type }) => type !== 'wide').length >= 4, shots.map(({ type }) => type).join(' '));
  assert.deepEqual(facesUnderText(project, props, shots), []);
  assert.ok(shots.every(({ type, framing }) => type === 'wide' || framing.zoom >= 1.3), shots.map(({ type, framing }) => `${type} ${framing.zoom}`).join(', '));
  assert.ok(shots.some(({ type, framing }) => type === 'close' && framing.zoom >= 1.8), 'a close away from the cat is still a real close');
});

test('a named insert on a flower Nina picks up and walks over to tickle Fofo with: every face off the text all along, the flower whole in frame at its moment', async () => {
  const scene = field([{ character: 'nina', position: 'left' }, { character: 'fofo', position: 'right' }], {
    props: [{ prop: 'flower', id: 'flower', position: { x: 0.42, y: 0.76 }, layer: 'behind' }], extras: [{ ...CAT_AT_CAPTION, position: { x: 0.5, y: 0.76 } }],
  });
  const tickle: ShotTestLine = {
    speaker: 'pino', text: 'A Nina [fez cosquinha no nariz dele] com uma flor.', scene, hold: { character: 'nina', prop: 'flower' }, shot: { type: 'insert', who: 'flower' },
    beats: [{ touch: { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose', with: 'flower' } }],
  };
  const project = realProject([tickle, { speaker: 'fofo' }, { speaker: 'nina' }], { pacing: 'tv' });
  const { props, shots } = await shotsOf(project);
  const insert = shots.find(({ type }) => type === 'insert');
  assert.ok(insert && insert.framing.zoom >= 1.3, shots.map(({ type, framing }) => `${type} ${framing.zoom}`).join(', '));
  assert.deepEqual(facesUnderText(project, props, shots), []);
  const next = shots[shots.indexOf(insert!) + 1];
  assert.ok(flowerInFrame(project, props, { insert: insert!, to: next?.sceneKey === insert!.sceneKey ? next.from : props.totalFrames }), 'the flower is wholly inside the frame where the insert looks');
  assert.ok(shots.some(({ type, who }) => type === 'two' && [...(who ?? [])].sort().join() === 'fofo,nina'),
    `the tickle gets the two of the pair: ${shots.map(({ type, from, framing }) => `${type}@${from} ${framing.zoom} ${framing.x}`).join(', ')}`);
});
