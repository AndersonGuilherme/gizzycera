// "Fazer falar": an extra (an animal of the scene) becomes a cast member that talks. Its cast file is a blank character
// on the animal's rig; on the line that opens the scene it leaves `extras` and stands among `characters` where it was.
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { characterLimitOf, characterPositionOf } from 'gizzycera-core/src/presentation/studio/stagePlaces.ts';
import type { LineJson } from '../../shared/script.ts';
import { idOf, isScenario, listOf, withKey, type Json } from './sceneElements.ts';

type Place = Parameters<typeof characterPositionOf>[0];
type Values = Readonly<Record<string, string | number | boolean>>;
export type CastFileChoice = Readonly<{ id: string; name: string; rig: string; parameters: Values }>;

const DEFAULT_PLACE = 'center';
const placeOf = (extra: Json): Place => (extra.position ?? DEFAULT_PLACE) as Place;

/** The scene of the line with the extra `extraId` standing as the character `characterId`; unchanged without that extra. */
export function promotedExtra(line: LineJson, extraId: string, characterId: string): LineJson {
  const scene = line.scene;
  if (!isScenario(scene)) return line;
  const extras = listOf(scene, 'animal');
  const extra = extras.find((each) => idOf('animal', each) === extraId);
  if (!extra) return line;
  const rest = extras.filter((each) => each !== extra);
  const characters = [...(Array.isArray(scene.characters) ? scene.characters : []), { character: characterId, position: characterPositionOf(placeOf(extra)) }];
  const withExtras = withKey(scene, 'extras', rest.length > 0 ? rest : undefined);
  return { ...line, scene: withKey(withExtras, 'characters', characters) };
}

/** What `cast.add` gets for an animal: its id and name, and the animal's rig with its parameters (only an animal talks). */
export function castFileChoice(entry: LibraryEntry, id: string, name: string): CastFileChoice {
  if (entry.kind !== 'animal' || !entry.rig) throw new Error(`only an animal becomes a cast member (${entry.id})`);
  return { id, name, rig: entry.rig, parameters: { ...entry.parameters } };
}

/** A plain id from a name ("Cão" → "cao"): lower case letters, digits and dashes. */
export const plainIdOf = (name: string): string =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const capitalized = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** What the dialog offers first: the animal's name in the project language, and the id made from it. */
export function promotedName(entry: LibraryEntry, language: 'pt-BR' | 'en'): Readonly<{ name: string; id: string }> {
  const name = capitalized(entry.names[language]);
  return { name, id: plainIdOf(name) };
}

/** The scene's character limit when one more would pass it (a check error after the promotion); none while it fits. */
export function crowdedLimit(line: LineJson, aspect: string): number | undefined {
  const characters = isScenario(line.scene) && Array.isArray(line.scene.characters) ? line.scene.characters.length : 0;
  const limit = characterLimitOf(aspect === '16:9' ? '16:9' : '9:16');
  return characters + 1 > limit ? limit : undefined;
}
