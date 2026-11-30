import { Boxes } from '../../../domain/layout/Boxes.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { PlacedLine } from '../check/CheckRule.ts';
import { runTextBoxesOf, type LayoutDependencies } from '../check/layoutRule.ts';

/** The boxes no framed face may touch while a shot spans `lines` of the run `opening` opened. */
export type KeepOut = (lines: readonly Line[], opening: Line) => Boxes;

const chapterOf = (line: Line | undefined): number | undefined => line?.chapter().number();

// A layout the domain refuses (too many characters) is already a layout error of the line: here it keeps nothing out.
function textsOr(dependencies: LayoutDependencies, place: PlacedLine, opening: Line): Boxes {
  try {
    return runTextBoxesOf(dependencies, place, opening);
  } catch {
    return Boxes.empty();
  }
}

/**
 * The text over a shot: the scene's text boxes and frame of the run's opening line, and each spanned line's caption (as
 * the check reads them). Each line's boxes are worked out once.
 */
export function keepOutOf(project: Project, dependencies: LayoutDependencies): KeepOut {
  const lines = project.script().lines().each();
  const previous = new Map(lines.map((line, index) => [line, lines[index - 1]]));
  const known = new Map<Line, Boxes>();
  const boxesOf = (line: Line, opening: Line): Boxes => {
    const place = { project, line, opensChapter: chapterOf(previous.get(line)) !== chapterOf(line), sceneType: 'scenario' };
    const boxes = known.get(line) ?? textsOr(dependencies, place, opening);
    known.set(line, boxes);
    return boxes;
  };
  return (spanned, opening) => spanned.reduce((all, line) => all.plus(boxesOf(line, opening)), Boxes.empty());
}
