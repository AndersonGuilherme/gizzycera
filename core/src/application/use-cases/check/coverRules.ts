import { Box } from '../../../domain/layout/Box.ts';
import { Boxes } from '../../../domain/layout/Boxes.ts';
import { coveredFigures, type Figure } from '../../../domain/layout/CharacterCover.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import type { Stance } from '../../../domain/scenario/Stance.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import { ARRANGEMENTS, bodyIds, spotsOr, stanceOf } from './characterRules.ts';
import type { LineRule, PlacedLine, Problem, ProjectRule } from './CheckRule.ts';
import { textBoxesOf, type LayoutDependencies } from './layoutRule.ts';

type CoverDependencies = LayoutDependencies & Readonly<{ rigs: RigCatalog }>;

// Each character with a rig, as its rig draws it on its spot (a hat included in the head). The body is the column under
// the head down to the soles: a rig's view box is wider than the body it draws (room for the arms).
function figureOf(spot: Spot, stance: Stance): Figure {
  const head = stance.headBoxFor(spot);
  const body = Box.of(`personagem ${spot.character}`, { x: head.x, y: head.y, width: head.width, height: spot.y - head.y });
  return { id: spot.character, head, body };
}

function figuresOf(project: Project, spots: readonly Spot[], rigs: RigCatalog): Figure[] {
  return spots.flatMap((spot) => {
    const stance = stanceOf(project, spot, rigs);
    return stance ? [figureOf(spot, stance)] : [];
  });
}

// A layout the domain refuses (too many characters) is already a layout error of the line: here it covers nothing.
function textsOr(dependencies: LayoutDependencies, placed: PlacedLine): Boxes {
  try {
    return textBoxesOf(dependencies, placed);
  } catch {
    return Boxes.empty();
  }
}

/** On the line that opens a scenario: no text over a face, no caption over a body. */
export function scenarioCoverRule(dependencies: CoverDependencies): LineRule {
  return (placed) => {
    const { project, line } = placed;
    const scene = line.scene();
    if (scene?.type !== 'scenario') return [];
    const spots = spotsOr(() => Placement.for(scene.characters, project.aspect()));
    return coveredFigures(textsOr(dependencies, placed), figuresOf(project, spots, dependencies.rigs));
  };
}

/** The lesson presenters stand in the same places on every scene: checked once beside the content and once on the talk stage. */
export function presenterCoverRule(dependencies: CoverDependencies): ProjectRule {
  return (project) => {
    const script = project.script();
    const lines = script.lines().each();
    return ARRANGEMENTS.flatMap(({ opens, place }): Problem[] => {
      const first = lines.find(opens);
      if (!first) return [];
      const spots = spotsOr(() => place(bodyIds(project), project.aspect()));
      const texts = textsOr(dependencies, { project, line: first, opensChapter: true, sceneType: first.scene()?.type });
      return coveredFigures(texts, figuresOf(project, spots, dependencies.rigs)).map((message) => ({ line: first.id(), message }));
    });
  };
}
