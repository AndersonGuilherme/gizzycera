import { CameraMove } from '../../../domain/camera/CameraMove.ts';
import type { Framing } from '../../../domain/camera/Framing.ts';
import { Box } from '../../../domain/layout/Box.ts';
import { framedBox } from '../../../domain/layout/framedBox.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { Frame } from '../../../domain/values/Time.ts';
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
// the head down to the soles, or to the lowest point of one that hovers (no empty air under it): a rig's view box is
// wider than the body it draws (room for the arms).
function figureOf(spot: Spot, stance: Stance): Figure {
  const head = stance.headBoxFor(spot);
  const body = Box.of(`personagem ${spot.character}`, { x: head.x, y: head.y, width: head.width, height: stance.bottomFor(spot) - head.y });
  return { id: spot.character, head, body, hovering: stance.hovers() };
}

/** The characters of the spots that have a rig: each one's head and body, as its rig draws it there. */
export function figuresOf(project: Project, spots: readonly Spot[], rigs: RigCatalog): Figure[] {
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

// Where the camera ends: a zoom brings the heads up toward the HUD. A move aimed at a character (`target`) frames that
// character, so it is measured where the characters stand.
export function endFraming(scene: ScenarioScene): Framing | undefined {
  const { camera } = scene;
  if (!camera || camera.target !== undefined) return undefined;
  return CameraMove.of(camera).framingAt(1, Frame.of(0));
}

// Only the head is measured there: a zoom in always takes the legs down toward the caption, as a close-up does.
function framedHead(figure: Figure, framing: Framing, aspect: AspectRatio): Figure {
  const head = framedBox(figure.head, framing, aspect);
  return { ...figure, head, body: Box.of(figure.body.label, { x: head.x, y: head.y, width: 0, height: 0 }) };
}

/** On the line that opens a scenario: no text over a face, no caption over a body, where the camera starts and ends. */
export function scenarioCoverRule(dependencies: CoverDependencies): LineRule {
  return (placed) => {
    const { project, line } = placed;
    const scene = line.scene();
    if (scene?.type !== 'scenario') return [];
    const spots = spotsOr(() => Placement.for(scene.characters, project.aspect(), scene.together));
    const figures = figuresOf(project, spots, dependencies.rigs);
    const texts = textsOr(dependencies, placed);
    const framing = endFraming(scene);
    const ended = framing ? coveredFigures(texts, figures.map((figure) => framedHead(figure, framing, project.aspect()))) : [];
    return [...new Set([...coveredFigures(texts, figures), ...ended])];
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
