import { CROWD_MOODS, CROWD_PRESETS } from '../../../domain/crowd/CrowdPresets.ts';
import { ELEMENT_POSITIONS, PATH_KINDS } from '../../../domain/script/StageElements.ts';
import { GRIP, type AnimalFacts, type PropFacts } from '../../../domain/stage/ElementFacts.ts';
import type { Language } from '../../../domain/values/Language.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';

// One short line per item (the prompt carries the whole library): the id, its name in the project language, its shelf,
// what it can do. The rest of the reference is English, as the prompt is.
const motionsOf = (motions: readonly string[]) => (motions.length > 0 ? motions.join(', ') : 'none');
const heldOf = (prop: PropFacts) => (Object.hasOwn(prop.anchors, GRIP) ? 'can be held' : 'cannot be held');

function propLine(prop: PropFacts, language: Language): string {
  return `- ${prop.id} (${prop.names[language.code()]}; ${prop.group}; motions: ${motionsOf(Object.keys(prop.motions))}; ${heldOf(prop)})`;
}

function animalLine(animal: AnimalFacts, language: Language): string {
  return `- ${animal.id} (${animal.names[language.code()]}; ${animal.group}; motions: ${motionsOf(animal.motions)})`;
}

// The background crowds: a scene field (a beat may change it), extras that are never cast members.
const CROWDS = `## Crowds (scene "crowd": {"preset", "density" 0–1, "mood"}; background extras: never cast, no voices, no names): ${CROWD_PRESETS.join(', ')}; moods: ${CROWD_MOODS.join(', ')} (a beat gives only what changes: {"mood": "cheering"})`;

/** The props and animals a script may place, and the positions and paths they take: what the AI may use, by id. */
export function libraryReference(library: SceneLibrary, language: Language): string {
  return [
    '# Scene elements library (use only these ids)',
    '## Props: id (name; group; motions: …; can be held | cannot be held)',
    ...library.props().map((prop) => propLine(prop, language)),
    '## Animals (scene "extras"; an animal that talks must be a cast member with an animal rig)',
    ...library.animals().map((animal) => animalLine(animal, language)),
    `## Positions: ${ELEMENT_POSITIONS.join(', ')}, or {"x","y"} fractions`,
    `## Paths: ${PATH_KINDS.join(', ')}`,
    CROWDS,
  ].join('\n');
}
