// "Fazer falar": an extra (an animal of the scene) becomes a cast member that talks. Its cast file is a blank character
// on the animal's rig; on the line that opens the scene it leaves `extras` and stands among `characters` where it was.
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { characterLimitOf, characterPositionOf } from 'gizzycera-core/src/presentation/studio/stagePlaces.ts';
import type { EditorCastMember, LineJson, ScriptJson } from '../../shared/script.ts';
import { idOf, isScenario, listOf, withKey, type Json } from './sceneElements.ts';
import { isScene } from './sceneTemplates.ts';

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

// The fields of a line that name what is on stage (who moves and where to, who holds, gives, throws, points and at what).
const NAMING = ['moves', 'hold', 'give', 'throw', 'point'] as const;

// `value` with every text equal to `from` (an id) changed to `to`, through lists and objects.
function renamed(value: unknown, from: string, to: string): unknown {
  if (value === from) return to;
  if (Array.isArray(value)) return value.map((each) => renamed(each, from, to));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, renamed(each, from, to)]));
}

// A line of the scene run after the promotion: what it says of the extra names the character; its own changes of the
// extra (a patch of an extra that is no more) go.
function lineAfter(line: LineJson, from: string, to: string): LineJson {
  const named = NAMING.reduce((current, field) => (current[field] === undefined ? current : { ...current, [field]: renamed(current[field], from, to) }), line);
  if (!Array.isArray(named.extras)) return named;
  const extras = (named.extras as Json[]).filter((change) => idOf('animal', change) !== from);
  return withKey(named, 'extras', extras.length > 0 ? extras : undefined) as LineJson;
}

/**
 * The script after the extra `extraId` of the scene opened at `index` stands as `characterId`: the opening line's scene
 * changed (`promotedExtra`), and every line of that scene (down to the next one) saying `characterId` for it.
 */
export function promotedScript(script: ScriptJson, { index, extraId, characterId }: Readonly<{ index: number; extraId: string; characterId: string }>): ScriptJson {
  const next = script.lines.findIndex((line, at) => at > index && isScene(line.scene));
  const end = next < 0 ? script.lines.length : next;
  const lines = script.lines.map((line, at) => {
    if (at < index || at >= end) return line;
    return lineAfter(at === index ? promotedExtra(line, extraId, characterId) : line, extraId, characterId);
  });
  return { ...script, lines };
}

type Look = Pick<CastFileChoice, 'rig' | 'parameters'>;
/** What the dialog weighs a name and an id against: the cast, the ids in use (cast and stage), the characters on stage. */
export type PromotionContext = Readonly<{ cast: readonly EditorCastMember[]; taken: readonly string[]; onStage: readonly string[] }>;
export type Named = Readonly<{ name: string; id: string }>;

const PLAIN = /^[a-z0-9][a-z0-9_-]*$/;
const sameLook = (member: EditorCastMember, look: Look): boolean =>
  member.rig === look.rig && Object.entries(look.parameters).every(([name, value]) => member.parameters?.[name] === value);
// A cast member drawn as this animal and not on stage yet: promoting again (after an undo) can stand it in.
const reusableOf = (look: Look, context: PromotionContext) => context.cast.filter((member) => sameLook(member, look) && !context.onStage.includes(member.id));

type Asked = Readonly<{ entry: LibraryEntry; extraId: string; language: 'pt-BR' | 'en'; look: Look }>;

/** The name and id the dialog starts with: a cast member already drawn as this animal; else the extra's id when free. */
export function promotionDefaults({ entry, extraId, language, look }: Asked, context: PromotionContext): Named {
  const [member] = reusableOf(look, context);
  if (member) return { name: member.name, id: member.id };
  const { name, id } = promotedName(entry, language);
  return { name, id: PLAIN.test(extraId) && !context.taken.includes(extraId) ? extraId : id };
}

/** What a name and id give: a new cast member, the reuse of one drawn as this animal, or why not. */
export type Standing = 'new' | 'reuse' | 'badId' | 'idTaken' | 'noName' | 'nameTaken';

const sameName = (first: string, second: string) => first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase();

export function promotionStanding({ name, id }: Named, look: Look, context: PromotionContext): Standing {
  if (!PLAIN.test(id)) return 'badId';
  if (reusableOf(look, context).some((member) => member.id === id)) return 'reuse';
  if (context.taken.includes(id)) return 'idTaken';
  if (!name.trim()) return 'noName';
  return context.cast.some((member) => sameName(member.name, name)) ? 'nameTaken' : 'new';
}
