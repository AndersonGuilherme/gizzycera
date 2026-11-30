import type { Cast } from '../../../domain/cast/Cast.ts';
import type { Character } from '../../../domain/cast/Character.ts';
import { LessonPresenters } from '../../../domain/lesson/LessonPresenters.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { StoryOpening } from '../../../domain/script/StoryOpening.ts';
import { beatCountMismatch } from '../../../domain/timeline/Beats.ts';
import { refusalMessage, type LineRule, type Problem, type ProjectRule } from './CheckRule.ts';

function linesOf(project: Project): readonly Line[] {
  const script = project.script();
  const lines = script.lines();
  return lines.each();
}

/** The `[span]` count of the text and the beat count must match. */
export const beatRule: LineRule = ({ line }) => {
  const mismatch = beatCountMismatch(line);
  return mismatch === undefined ? [] : [mismatch];
};

/** Lines without a scene inherit the previous one, so the first line must open one. */
export const firstSceneRule: ProjectRule = (project) => {
  const first = linesOf(project)[0];
  if (!first || first.scene()) return [];
  return [{ line: first.id(), message: 'a primeira fala precisa de cena (as falas sem cena herdam a anterior)' }];
};

/** A story should not open on an empty set for more than a moment: the viewer leaves before anyone shows up. */
export const storyOpeningRule: ProjectRule = (project) => {
  const lines = linesOf(project);
  const seconds = StoryOpening.emptySeconds(lines, project.language());
  if (project.format() !== 'story' || !StoryOpening.isTooLong(seconds)) return [];
  const message = `a história abre sem personagem em cena por uns ${Math.round(seconds)} s: comece com quem conta ou vive a história`;
  return [{ line: lines[0]!.id(), message }];
};

function idText(character: Character): string {
  const id = character.id();
  return id.text();
}

function bodyIds(cast: Cast): string[] {
  const characters = cast.each();
  return characters.filter((character) => character.rig() !== undefined).map(idText);
}

const opensLessonScene = (line: Line): boolean => {
  const scene = line.scene();
  return scene !== undefined && scene.type !== 'scenario' && scene.type !== 'series-title';
};

// The presenters of a lesson scene stand beside its content: more than two with a body do not fit (a scenario has its
// own limit). The cast is the same on every line, so the error is reported once, on the first lesson scene.
export const presenterRule: ProjectRule = (project) => {
  const first = linesOf(project).find(opensLessonScene);
  if (!first) return [];
  try {
    LessonPresenters.beside(bodyIds(project.cast()), project.aspect());
    return [];
  } catch (error) {
    return [{ line: first.id(), message: refusalMessage(error) } satisfies Problem];
  }
};
