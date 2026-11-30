import { test } from 'node:test';
import assert from 'node:assert/strict';
import { animalStances, stageContextOf } from '../../../src/application/use-cases/check/checkAnchors.ts';
import { runTextBoxesOf } from '../../../src/application/use-cases/check/layoutRule.ts';
import { timelineShots } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ShotJson } from '../../../src/domain/shot/ShotType.ts';
import { ElementBoxes } from '../../../src/domain/stage/ElementBoxes.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { built, dialogue, PAIR, shotFacts, shotProject } from './shotFixture.ts';

/** The pair on the field, and a cat at `a`'s feet, low, toward the caption. */
const WITH_CAT: ScenarioScene = { ...PAIR, extras: [{ animal: 'cat', id: 'cat', position: { x: 0.33, y: 0.86 } }] };

/** The text boxes over a shot: the run's opening scene texts and each spanned line's caption, as the check reads them. */
function keepOut(project: Project, props: VideoProps, span: Readonly<{ from: number; to: number }>): Boxes {
  const lines = project.script().lines().each();
  const spanned = props.segments.filter((segment) => segment.start < span.to && span.from < segment.start + segment.totalDuration);
  return spanned.reduce((boxes, segment) => {
    const line = lines.find((each) => each.id() === segment.lineId)!;
    return boxes.plus(runTextBoxesOf(shotFacts(), { project, line, opensChapter: line === lines[0], sceneType: 'scenario' }, lines[0]!));
  }, Boxes.empty());
}

/** The cat's head (as the check boxes an animal extra) at a timeline frame. */
function catHeadAt(project: Project, props: VideoProps, frame: number) {
  const clock = VideoClock.of(props.totalFrames);
  const run = SceneRuns.of(props, clock).each()[0]!;
  const frames = StageFrames.of(run.track!, stageContextOf(project, run.track!.base, shotFacts()));
  const boxes = ElementBoxes.of(frames.at(clock.toVideo(frame) - run.from), shotFacts().library, animalStances(shotFacts().rigs));
  return boxes.find(({ id }) => id === 'cat')!.head!;
}

const endOf = (shots: readonly ShotJson[], index: number, props: VideoProps): number => shots[index + 1]?.from ?? props.totalFrames;

for (const aspect of ['16:9', '9:16']) {
  test(`${aspect}: no shot on a character with a cat beside it puts the cat head under a text`, async () => {
    const project = shotProject(dialogue(8, WITH_CAT), { audience: 'general', aspect });
    const props = await built(project, false);
    const shots = timelineShots(project, props, shotFacts());
    assert.ok(shots.some(({ type }) => type === 'medium' || type === 'close'), 'some shot frames a character');
    shots.forEach((shot, index) => {
      const head = framedBox(catHeadAt(project, props, shot.from), Framing.of({ ...shot.framing, rotation: 0 }), project.aspect());
      const texts = keepOut(project, props, { from: shot.from, to: endOf(shots, index, props) });
      assert.deepEqual(texts.overlapping(head).map(({ label }) => label), [], `${shot.type}@${shot.from} zoom ${shot.framing.zoom}`);
    });
  });
}
