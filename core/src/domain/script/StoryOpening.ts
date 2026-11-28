import { speechSeconds } from '../idea/speechPace.ts';
import type { Language } from '../values/Language.ts';
import type { Line } from './Line.ts';
import type { Scene } from './Scene.ts';

// A story may open on its set for a moment (a title, a sound); longer than that, the viewer leaves before anyone shows up.
const LONGEST_EMPTY_OPENING = 2;

const isEmpty = (scene: Scene | undefined): boolean => scene?.type === 'scenario' && scene.characters.length === 0;

/** How long a story keeps the screen without a character at its start. */
export class StoryOpening {
  /** The estimated seconds of the first lines whose scene (declared or inherited) is a scenario with no character. */
  static emptySeconds(lines: readonly Line[], language: Language): number {
    const scenes = lines.reduce<Array<Scene | undefined>>((list, line) => [...list, line.scene() ?? list.at(-1)], []);
    const firstShown = scenes.findIndex((scene) => !isEmpty(scene));
    const opening = lines.slice(0, firstShown === -1 ? lines.length : firstShown);
    return opening.reduce((seconds, line) => seconds + speechSeconds(line.text(), language), 0);
  }

  static isTooLong(seconds: number): boolean {
    return seconds > LONGEST_EMPTY_OPENING;
  }
}
