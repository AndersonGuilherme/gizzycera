import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageContextOf } from '../../../src/application/use-cases/check/checkAnchors.ts';
import { spotsOr } from '../../../src/application/use-cases/check/characterRules.ts';
import { figuresOf } from '../../../src/application/use-cases/check/coverRules.ts';
import { runTextBoxesOf } from '../../../src/application/use-cases/check/layoutRule.ts';
import { timelineShots } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { coveredFigures, type Figure } from '../../../src/domain/layout/CharacterCover.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ShotJson } from '../../../src/domain/shot/ShotType.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { elementsAt } from '../../../src/application/use-cases/shots/shotStage.ts';
import { built, dialogue, PAIR, shotFacts, shotProject } from './shotFixture.ts';

const shotsFor = async (project: Project): Promise<{ props: VideoProps; shots: ShotJson[] }> => {
  const props = await built(project, false);
  return { props, shots: timelineShots(project, props, shotFacts()) };
};

/** Where each shot ends: the next one's start, or the end of the video's last line. */
const endOf = (shots: readonly ShotJson[], index: number, props: VideoProps): number => shots[index + 1]?.from ?? props.totalFrames;

test('a calm project with no named shot plans nothing', async () => {
  assert.deepEqual((await shotsFor(shotProject(dialogue(6)))).shots, []);
  assert.deepEqual((await shotsFor(shotProject(dialogue(6), { audience: 'general', pacing: 'calm' }))).shots, []);
});

// A shot that would cut a head in one aspect falls to the wide there (and merges into a wide before it).
test('16:9 and 9:16 cut at the same frames to the same types (or the wide, where a head would be cut), framed each for its own frame', async () => {
  const project = shotProject(dialogue(8), { audience: 'general' });
  const [wide, tall] = [(await shotsFor(project)).shots, (await shotsFor(project.inAspect(AspectRatio.VERTICAL))).shots];
  const kept = (shots: readonly ShotJson[], other: readonly ShotJson[]) => shots.filter(({ from, type }) => type !== 'wide' && other.some((one) => one.from === from && one.type !== 'wide'));
  assert.deepEqual(kept(tall, wide).map(({ from, type }) => `${type}@${from}`), kept(wide, tall).map(({ from, type }) => `${type}@${from}`));
  assert.ok(tall.every(({ from, type }) => type === 'wide' || wide.some((one) => one.from === from)), 'no cut of its own in 9:16');
  assert.ok(kept(tall, wide).length >= 3, tall.map(({ from, type }) => `${type}@${from}`).join(' '));
  assert.notDeepEqual(tall.map(({ framing }) => framing), wide.map(({ framing }) => framing));
});

// Far apart: in 9:16 a close on one then leaves the other's drawn head wholly out of the frame.
const LOW: ScenarioScene = { ...PAIR, characters: [{ character: 'a', position: { x: 0.15, y: 0.78 } }, { character: 'b', position: { x: 0.85, y: 0.6 } }] };

// A framed head only: the W2 rule is about faces, and a head out of the frame shows no face.
const framedHeads = (figures: readonly Figure[], framing: Framing, aspect: AspectRatio): Figure[] =>
  figures.map((figure) => framedBox(figure.head, framing, aspect))
    .filter((head) => head.overlaps(Box.of('quadro', { x: 0, y: 0, width: aspect.width(), height: aspect.height() })))
    .map((head) => ({ id: head.label, head, body: Box.of(head.label, { x: head.x, y: head.y, width: 0, height: 0 }) }));

test('9:16 with a figure standing low: no shot puts a text over a framed face', async () => {
  const project = shotProject(dialogue(8, LOW), { audience: 'general', aspect: '9:16' });
  const { props, shots } = await shotsFor(project);
  const lines = project.script().lines().each();
  const figures = figuresOf(project, spotsOr(() => Placement.for(LOW.characters, project.aspect(), undefined)), shotFacts().rigs);
  assert.ok(shots.some(({ type }) => type !== 'wide'), 'some shot is not wide');
  shots.forEach((shot, index) => {
    const spanned = props.segments.filter((segment) => segment.start < endOf(shots, index, props) && shot.from < segment.start + segment.totalDuration);
    const texts = spanned.reduce((boxes, segment) => {
      const line = lines.find((each) => each.id() === segment.lineId)!;
      return boxes.plus(runTextBoxesOf(shotFacts(), { project, line, opensChapter: line === lines[0], sceneType: 'scenario' }, lines[0]!));
    }, Boxes.empty());
    const framing = Framing.of({ ...shot.framing, rotation: 0 });
    assert.deepEqual(coveredFigures(texts, framedHeads(figures, framing, project.aspect())), [], `${shot.type}@${shot.from}`);
  });
});

test('a character entering on line 3 gets no shot of its own before it walks in', async () => {
  const lines = dialogue(8, PAIR, { 2: { moves: [{ who: 'b', path: 'enter-left' }] } });
  const { props, shots } = await shotsFor(shotProject(lines, { audience: 'general' }));
  const entrance = props.segments[2]!.start;
  const early = shots.filter((shot) => shot.from < entrance && (shot.who ?? []).includes('b'));
  assert.deepEqual(early, []);
  assert.ok(shots.some((shot) => shot.from >= entrance && (shot.who ?? []).includes('b')), 'b is framed once it is in');
});

test('a touch: one two-shot on the pair covers the whole contact window', async () => {
  const project = shotProject(dialogue(8, PAIR, { 3: { touch: { by: 'a', target: 'b', kind: 'touch' } } }), { audience: 'general' });
  const { props, shots } = await shotsFor(project);
  const clock = VideoClock.of(props.totalFrames);
  const run = SceneRuns.of(props, clock).each()[0]!;
  const [window] = StageFrames.of(run.track!, stageContextOf(project, run.track!.base, shotFacts())).contacts();
  const [from, to] = [clock.toTimeline(run.from + window!.start), clock.toTimeline(run.from + window!.end)];
  const covering = shots.filter((shot, index) => shot.from <= from && endOf(shots, index, props) >= to);
  assert.equal(covering.length, 1, JSON.stringify({ from, to, shots: shots.map((shot) => `${shot.type}@${shot.from}`) }));
  assert.deepEqual({ type: covering[0]!.type, who: [...(covering[0]!.who ?? [])].sort() }, { type: 'two', who: ['a', 'b'] });
});

test('a medium frames at most 0.75 × a close on the same subject in its run (the closes zoom out to clear the text)', async () => {
  const { shots } = await shotsFor(shotProject(dialogue(8), { audience: 'general' }));
  const closes = shots.filter(({ type }) => type === 'close');
  const mediums = shots.filter(({ type }) => type === 'medium');
  assert.ok(closes.length > 0 && mediums.length > 0, shots.map(({ type, from }) => `${type}@${from}`).join(' '));
  mediums.forEach((medium) => {
    const same = closes.filter((close) => close.sceneKey === medium.sceneKey && close.who?.[0] === medium.who?.[0]);
    same.forEach((close) => assert.ok(medium.framing.zoom <= 0.75 * close.framing.zoom + 1e-4, `medium@${medium.from} ${medium.framing.zoom} vs close@${close.from} ${close.framing.zoom}`));
  });
});

// b walks in from the right, never through a's close (a head crossing it would make the close fall).
test('W5: a shot over a walk zooms at most so the walk crosses 55 screen px a frame', async () => {
  const lines = (walk: boolean) => dialogue(4, PAIR, { 2: { shot: { type: 'close', who: 'a' }, ...(walk ? { moves: [{ who: 'b', path: 'enter-right' as const }] } : {}) } });
  const [still, walking] = [await shotsFor(shotProject(lines(false))), await shotsFor(shotProject(lines(true)))];
  const closeOf = (shots: readonly ShotJson[]) => shots.find(({ type }) => type === 'close')!;
  const project = shotProject(lines(true));
  const clock = VideoClock.of(walking.props.totalFrames);
  const run = SceneRuns.of(walking.props, clock).each()[0]!;
  const frames = StageFrames.of(run.track!, stageContextOf(project, run.track!.base, shotFacts()));
  const close = closeOf(walking.shots);
  const span = Array.from({ length: endOf(walking.shots, walking.shots.indexOf(close), walking.props) - close.from }, (_unused, step) => clock.toVideo(close.from + step) - run.from);
  const speed = Math.max(...span.slice(1).map((frame, index) => {
    const [before, after] = [frames.feet(span[index]!).get('b')!, frames.feet(frame).get('b')!];
    return Math.hypot(after.x - before.x, after.y - before.y) / Math.max(1, frame - span[index]!);
  }));
  assert.ok(speed > 0, 'b walks during the close');
  assert.ok(close.framing.zoom < closeOf(still.shots).framing.zoom, `${close.framing.zoom} vs ${closeOf(still.shots).framing.zoom}`);
  assert.ok(close.framing.zoom * speed <= 55 * 1.05, `zoom ${close.framing.zoom} × ${speed.toFixed(1)} px/frame`);
});

test('W5: an insert on a thrown ball is capped by how fast the ball flies (here under the floor: it stays wide)', async () => {
  const scene: ScenarioScene = { ...PAIR, props: [{ prop: 'ball', id: 'ball', position: 'center' }] };
  const lines = (thrown: boolean) => dialogue(4, scene, {
    1: { hold: { character: 'a', prop: 'ball' } },
    2: { shot: { type: 'insert', who: 'ball' }, ...(thrown ? { throw: { character: 'a', prop: 'ball', to: 'b' } } : {}) },
  });
  const [still, flying] = [await shotsFor(shotProject(lines(false))), await shotsFor(shotProject(lines(true)))];
  const line = { from: flying.props.segments[2]!.start, to: flying.props.segments[3]!.start };
  const covering = (shots: readonly ShotJson[]) => shots.filter(({ from }) => from <= line.from).at(-1)!;
  const project = shotProject(lines(true));
  const clock = VideoClock.of(flying.props.totalFrames);
  const run = SceneRuns.of(flying.props, clock).each()[0]!;
  const frames = StageFrames.of(run.track!, stageContextOf(project, run.track!.base, shotFacts()));
  const centre = (frame: number) => {
    const box = elementsAt(shotFacts(), frames, clock.toVideo(frame) - run.from).find(({ id }) => id === 'ball')!.box;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const speed = Math.max(...Array.from({ length: line.to - line.from - 1 }, (_unused, step) => {
    const [before, after] = [centre(line.from + step), centre(line.from + step + 1)];
    return Math.hypot(after.x - before.x, after.y - before.y);
  }));
  const [asked, shot] = [covering(still.shots), covering(flying.shots)];
  assert.equal(asked.type, 'insert', 'without the throw the insert stands');
  assert.ok(speed > 55 / asked.framing.zoom, `the ball flies (peak ${speed.toFixed(1)} px/frame) faster than the uncapped insert allows`);
  assert.ok(shot.framing.zoom === 1 || shot.framing.zoom * speed <= 55 * 1.5, `${shot.type} zoom ${shot.framing.zoom} × peak ${speed.toFixed(1)}`);
});
