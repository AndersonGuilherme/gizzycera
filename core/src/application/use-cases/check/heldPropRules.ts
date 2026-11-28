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

const NEUTRAL: Pose = 'neutral';

type Holding = Readonly<{ project: Project; prop: PlacedProp; spot: Spot; facts: StageFacts }>;

/**
 * The poses the holder takes on this line, as the renderer resets them on every line: the speaker's pose (neutral when
 * the line gives none) and its beats' poses; a listener's reaction pose (neutral when none).
 */
function posesOf(line: Line, character: string): Pose[] {
  const speaker = line.speaker();
  const speaks = speaker.text() === character;
  const poses = speaks ? [line.pose() ?? NEUTRAL, ...line.beats().map((beat) => beat.pose)] : [line.reaction()?.pose ?? NEUTRAL];
  return [...new Set(poses.filter((pose): pose is Pose => pose !== undefined))];
}

/** Whether the prop, held by its grip in the holder's hand at `pose`, lands over the holder's head. */
function coversFace({ project, prop, spot, facts }: Holding, pose: Pose): boolean {
  const [known, rig, stance] = [facts.library.prop(prop.prop), rigOf(project, spot.character), stanceOf(project, spot, facts.rigs)];
  const hand = rig === undefined ? undefined : facts.rigs.hand(rig, pose);
  if (known === undefined || stance === undefined || hand === undefined) return false;
  const [frame, palm] = [PropFrame.of(known), stance.pointFor(spot, hand)];
  // As the renderer hangs it: by its grip, or by its ground point when it has none.
  const ground = Object.hasOwn(known.anchors, GRIP) ? frame.groundFor(GRIP, palm, prop.height) : palm;
  return stance.headBoxFor(spot).overlaps(Box.of(`objeto ${prop.id}`, frame.rectangleFor(ground, prop.height)));
}

/**
 * A held prop over its holder's face: a pose that brings the hand up (think, hands on the mouth) brings the prop with it.
 * Judged on every line of a scene run, where the line leaves the stage, for the poses the line gives the holder: warnings.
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
      const covering = posesOf(line, spot.character).filter((pose) => coversFace(holding, pose));
      return covering.map((pose) => `objeto ${prop.id} cobre a cabeça de ${spot.character} na pose "${pose}": segure o objeto com outra pose`);
    });
  };
}
