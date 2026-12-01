import { speechPaceOf } from '../idea/speechPace.ts';
import { BeatText } from '../timeline/BeatText.ts';
import type { Language } from '../values/Language.ts';
import type { Line } from './Line.ts';
import type { Scene } from './Scene.ts';

// A story may open on its set for a moment (a title, a sound); longer than that, the viewer leaves before anyone shows up.
const LONGEST_EMPTY_OPENING = 2;

const isEmpty = (scene: Scene | undefined): boolean => scene?.type === 'scenario' && scene.characters.length === 0;

const bringsCharacters = (beat: Readonly<Record<string, unknown>>): boolean => Array.isArray(beat.characters) && beat.characters.length > 0;

// The words of a line said on the empty set: all of them, or the ones before the beat that brings a character in.
function emptyWords(line: Line): number {
  if (line.silence() !== undefined) return 0;
  const words = line.pronunciation().split(/\s+/).filter(Boolean).length;
  const entering = line.beats().findIndex(bringsCharacters);
  if (entering === -1) return words;
  return BeatText.of(line.text()).openingWords()[entering] ?? words;
}

// The seconds of a silent line on the empty set: all of them, or the part before the beat that brings a character in.
function emptySilence(line: Line): number {
  const silence = line.silence() ?? 0;
  const entering = line.beats().findIndex(bringsCharacters);
  if (entering === -1) return silence;
  return silence * (BeatText.of(line.text()).fractions()[entering] ?? 1);
}

/** How long a story keeps the screen without a character at its start. */
export class StoryOpening {
  /**
   * The estimated seconds of the first lines whose scene (declared or inherited) is a scenario with no character, up to
   * the word where a beat brings a character in (a silent line counts by its seconds).
   */
  static emptySeconds(lines: readonly Line[], language: Language): number {
    const scenes = lines.reduce<Array<Scene | undefined>>((list, line) => [...list, line.scene() ?? list.at(-1)], []);
    const firstShown = scenes.findIndex((scene) => !isEmpty(scene));
    const opening = lines.slice(0, firstShown === -1 ? lines.length : firstShown);
    const entered = opening.findIndex((line) => line.beats().some(bringsCharacters));
    const said = entered === -1 ? opening : opening.slice(0, entered + 1);
    const silences = said.reduce((seconds, line) => seconds + emptySilence(line), 0);
    return said.reduce((words, line) => words + emptyWords(line), 0) / speechPaceOf(language) + silences;
  }

  static isTooLong(seconds: number): boolean {
    return seconds > LONGEST_EMPTY_OPENING;
  }
}
