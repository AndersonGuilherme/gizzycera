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
import { leavesFrame, lineView, standingSpots } from './elementCoverRules.ts';
import { hiddenAllAlong } from '../../../domain/insert/insertTrack.ts';

const NEUTRAL: Pose = 'neutral';

/** `hidden`: the line is under a full-frame insert all along, so no face shows (only the frame is judged). */
type Holding = Readonly<{ project: Project; prop: PlacedProp; spot: Spot; facts: StageFacts; hidden: boolean }>;

/**
 * The poses the holder takes on this line, as the renderer resets them on every line: the speaker's pose (neutral when
 * the line gives none) and its beats' poses; a listener's reaction pose (neutral when none).
 */
export function posesOf(line: Line, character: string): Pose[] {
  const speaker = line.speaker();
  const speaks = speaker.text() === character;
  const poses = speaks ? [line.pose() ?? NEUTRAL, ...line.beats().map((beat) => beat.pose)] : [line.reaction()?.pose ?? NEUTRAL];
  return [...new Set(poses.filter((pose): pose is Pose => pose !== undefined))];
}

/** Where the prop is with the holder's hand at `pose`: the part that can hide a face, and all it draws. */
type Posed = Readonly<{ cover: Box; drawing: Box; head: Box }>;

// As the renderer hangs it: by its grip, or by its ground point when it has none.
function posed({ project, prop, spot, facts }: Holding, pose: Pose): Posed | undefined {
  const [known, rig, stance] = [facts.library.prop(prop.prop), rigOf(project, spot.character), stanceOf(project, spot, facts.rigs)];
  const hand = rig === undefined ? undefined : facts.rigs.hand(rig, pose);
  if (known === undefined || stance === undefined || hand === undefined) return undefined;
  const [frame, palm, label] = [PropFrame.of(known), stance.pointFor(spot, hand), `objeto ${prop.id}`];
  const ground = Object.hasOwn(known.anchors, GRIP) ? frame.groundFor(GRIP, palm, prop.height) : palm;
  const [cover, drawing] = [Box.of(label, frame.coverFor(ground, prop.height)), Box.of(label, frame.rectangleFor(ground, prop.height))];
  return { cover, drawing, head: stance.headBoxFor(spot) };
}

function poseMessages(holding: Holding, pose: Pose): string[] {
  const where = posed(holding, pose);
  if (where === undefined) return [];
  const [id, holder] = [holding.prop.id, holding.spot.character];
  const face = !holding.hidden && where.head.overlaps(where.cover) ? [`objeto ${id} cobre a cabeça de ${holder} na pose "${pose}": segure o objeto com outra pose`] : [];
  const height = holding.project.aspect().height();
  return [...face, ...(leavesFrame(where.drawing, height) ? [`objeto ${id} sai do quadro na pose "${pose}" de ${holder}: use outra pose ou diminua o objeto`] : [])];
}

/**
 * A held prop moves with its holder's hand: a pose that brings the hand up (think, hands on the mouth) brings it over the
 * face, and one that raises it (celebrate) can take its drawing out of the top of the frame. Judged on every line of a
 * scene run (stage changes or not), where the line leaves the stage, for each pose the line gives the holder: warnings.
 * A line under a full-frame insert all along shows no face: only the frame is judged there.
 */
export function heldPropRule(dependencies: StageFacts): LineRule {
  return ({ project, line }) => {
    const measured = lineView(project, line, dependencies);
    if (measured === undefined) return [];
    const spots = standingSpots(project, measured);
    return measured.view.props.flatMap((prop) => {
      const spot = spots.find(({ character }) => character === prop.heldBy);
      if (spot === undefined) return [];
      const holding = { project, prop, spot, facts: dependencies, hidden: hiddenAllAlong(line) };
      return posesOf(line, spot.character).flatMap((pose) => poseMessages(holding, pose));
    });
  };
}
