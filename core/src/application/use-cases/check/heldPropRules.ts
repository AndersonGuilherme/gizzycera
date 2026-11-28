import { Box } from '../../../domain/layout/Box.ts';
import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Spot } from '../../../domain/scenario/Placement.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { GRIP } from '../../../domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../domain/stage/PropFrame.ts';
import type { PlacedProp } from '../../../domain/stage/StageView.ts';
import type { LineRule } from './CheckRule.ts';
import { stanceOf } from './characterRules.ts';
import { rigOf, type StageFacts } from './checkAnchors.ts';
import { lineView, standingSpots } from './elementCoverRules.ts';
import type { EstimatedRun } from './stageTracks.ts';
import { changesOf } from './stageWalk.ts';

type Holding = Readonly<{ project: Project; prop: PlacedProp; spot: Spot; facts: StageFacts }>;

/** The poses the line gives `character`: its own pose and its beats' when it speaks, the listeners' reaction otherwise. */
function posesOf(line: Line, character: string): Pose[] {
  const speaker = line.speaker();
  const speaks = speaker.text() === character;
  const poses = speaks ? [line.pose(), ...line.beats().map((beat) => beat.pose)] : [line.reaction()?.pose];
  return [...new Set(poses.filter((pose): pose is Pose => pose !== undefined))];
}

// The poses to judge on this line: those it gives the holder and, where it changes the stage (a hold), the one the
// holder keeps from the run's earlier lines.
function judgedPoses(run: EstimatedRun, line: Line, character: string): Pose[] {
  const own = posesOf(line, character);
  if (changesOf(line).length === 0) return own;
  const earlier = run.lines.slice(0, run.lines.indexOf(line)).flatMap((each) => posesOf(each, character));
  return [...new Set([...earlier.slice(-1), ...own])];
}

/** Whether the prop, held by its grip in the holder's hand at `pose`, lands over the holder's head. */
function coversFace({ project, prop, spot, facts }: Holding, pose: Pose): boolean {
  const [known, rig, stance] = [facts.library.prop(prop.prop), rigOf(project, spot.character), stanceOf(project, spot, facts.rigs)];
  const hand = rig === undefined ? undefined : facts.rigs.hand(rig, pose);
  if (known === undefined || stance === undefined || hand === undefined || !Object.hasOwn(known.anchors, GRIP)) return false;
  const frame = PropFrame.of(known);
  const ground = frame.groundFor(GRIP, stance.pointFor(spot, hand), prop.height);
  return stance.headBoxFor(spot).overlaps(Box.of(`objeto ${prop.id}`, frame.rectangleFor(ground, prop.height)));
}

/**
 * A held prop over its holder's face: a pose that brings the hand up (think, hands on the mouth) brings the prop with it.
 * Judged on every line of a scene run, where the line leaves the stage, for the poses the line gives the holder (and the
 * pose kept from before, on a line that changes the stage): warnings.
 */
export function heldFaceRule(dependencies: StageFacts): LineRule {
  return ({ project, line }) => {
    const measured = lineView(project, line, dependencies);
    if (measured === undefined) return [];
    const spots = standingSpots(project, measured);
    return measured.view.props.flatMap((prop) => {
      const spot = spots.find(({ character }) => character === prop.heldBy);
      if (spot === undefined) return [];
      const holding = { project, prop, spot, facts: dependencies };
      const covering = judgedPoses(measured.run, line, spot.character).filter((pose) => coversFace(holding, pose));
      return covering.map((pose) => `objeto ${prop.id} cobre a cabeça de ${spot.character} na pose "${pose}": segure o objeto com outra pose`);
    });
  };
}
