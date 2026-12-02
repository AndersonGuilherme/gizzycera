import { foreignLanguageOf } from '../../../domain/craft/foreignWords.ts';
import { mentions } from '../../../domain/craft/textMeasures.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { byBody, finding, type CraftContext, type CraftFinding } from './craftContext.ts';

type Unnamed = Readonly<{ line: Line; name: string }>;

// How many unnamed speakers the message names (the lines list them all).
const SHOWN = 6;

const nameOf = (project: Project, line: Line) => project.cast().character(line.speaker()).name();

// Around a character's first line (the line before, its own and the next), someone says the character's name.
function namedAround(lines: readonly Line[], index: number, name: string): boolean {
  return lines.slice(Math.max(0, index - 1), index + 2).some((line) => mentions(line.text(), name));
}

// The first line of each character with a body in these lines, when no one says the character's name around it.
function unnamedIn(project: Project, lines: readonly Line[]): Unnamed[] {
  const speakers = new Set<string>();
  return lines.flatMap((line, index) => {
    const speaker = line.speaker().text();
    if (speakers.has(speaker) || !byBody(project, line)) return [];
    speakers.add(speaker);
    const name = nameOf(project, line);
    return namedAround(lines, index, name) ? [] : [{ line, name }];
  });
}

// Each episode part is read alone (it is a short video too); without an episode, the whole script.
function readings(context: CraftContext): readonly (readonly Line[])[] {
  const episode = context.project.episode();
  if (episode === undefined) return [context.spoken];
  return episode.parts().map((part) => {
    const ids = new Set(episode.lineIdsOf(part));
    return context.spoken.filter((line) => ids.has(line.id()));
  });
}

/** The first-viewer reading (G2.5) the app can do: who speaks with no one saying their name around their first line. */
export function speakerIntroducedCheck(context: CraftContext): CraftFinding {
  const unnamed = readings(context).flatMap((lines) => unnamedIn(context.project, lines));
  const shown = unnamed.slice(0, SHOWN).map(({ line, name }) => `${name} (fala ${line.id()})`).join(', ');
  const named = unnamed.length > SHOWN ? `${shown} e mais ${unnamed.length - SHOWN}` : shown;
  const message = unnamed.length === 0 ? 'todo personagem é nomeado perto da primeira fala' : `fala(m) antes de ser nomeado(s): ${named}`;
  return finding('speaker-introduced', unnamed.map(({ line }) => line.id()), message);
}

/** A line that reads as another language needs its `translation` under the caption. */
export function translationCheck(context: CraftContext): CraftFinding {
  const language = context.project.language().code();
  const foreign = context.spoken.filter((line) => line.translation() === undefined && foreignLanguageOf(line.text(), language) !== undefined);
  return finding('translation', foreign.map((line) => line.id()), `${foreign.length} fala(s) em outra língua sem tradução (campo "translation")`);
}
