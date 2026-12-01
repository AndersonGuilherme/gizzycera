import { CROWD_LOOKS, CROWD_MOODS, CROWD_PRESETS } from '../../../domain/crowd/CrowdPresets.ts';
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
const CROWDS = `## Crowds (scene "crowd": {"preset", "density" 0–1, "mood", "look"}; background extras: never cast, no voices, no names): ${CROWD_PRESETS.join(', ')}; moods: ${CROWD_MOODS.join(', ')}; looks: ${CROWD_LOOKS.join(', ')} (a beat gives only what changes: {"mood": "cheering"})`;
// What the phone screen shows besides its bubbles, notification and video, and the series gauge that is only a label.
const PHONE_STATUS = '## Phone status (screen of kind "phone"): "status": {"battery" 0–100, "signal": false, "dark": true} (dark: the screen is off and shows nothing else)';
const PHONE_CONTENT = '## Phone photo or sheet (one at a time, alone on the glass): "photo": {"drawing": a prop id, "caption"} or "sheet": {"columns": up to 4 heads, "highlight": a column index}';
const TAG_GAUGE = '## Tag gauge (a series gauge of kind "tag"): a fixed label with no value; a line\'s "gauges" shows it with true and hides it with null';

// The full-frame insert drawings are not stage props: the AI writes no inserts, so they stay out of its reference.
const stagePropsOf = (library: SceneLibrary) => library.props().filter((prop) => prop.group !== 'inserts');

/** The props and animals a script may place, the positions and paths they take, the crowds, the phone's extras and the tag gauge: what the AI may use. */
export function libraryReference(library: SceneLibrary, language: Language): string {
  return [
    '# Scene elements library (use only these ids)',
    '## Props: id (name; group; motions: …; can be held | cannot be held)',
    ...stagePropsOf(library).map((prop) => propLine(prop, language)),
    '## Animals (scene "extras"; an animal that talks must be a cast member with an animal rig)',
    ...library.animals().map((animal) => animalLine(animal, language)),
    `## Positions: ${ELEMENT_POSITIONS.join(', ')}, or {"x","y"} fractions`,
    `## Paths: ${PATH_KINDS.join(', ')}`,
    CROWDS,
    PHONE_STATUS,
    PHONE_CONTENT,
    TAG_GAUGE,
  ].join('\n');
}
