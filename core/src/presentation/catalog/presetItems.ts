import type { CatalogItem, CatalogKind, CatalogNames } from '../../application/ports/Catalog.ts';
import type { CastPreset, ScenePreset } from '../../application/ports/ScriptMaterials.ts';
import { rigRegistry } from '../rigs/rigRegistry.ts';
import { BACKGROUND_NAMES, ERA_NAMES, nameOr, SCENE_NAMES_EN, SPECIES_NAMES } from './catalogNames.ts';

type Json = Readonly<Record<string, unknown>>;
/** A folder of ready characters: an era of people, or the creatures. */
export type CastShelf = 'past' | 'present' | 'future' | 'creatures';

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');
const parametersOf = (preset: CastPreset): Json => (preset.json.parameters ?? {}) as Json;

// The looks that tell a character apart (species, outfit, headwear, hair), as written in its file.
const LOOKS = ['species', 'outfit', 'headwear', 'hair', 'facialHair'];
const looksOf = (parameters: Json) => LOOKS.map((name) => textOf(parameters[name])).filter((value) => value && value !== 'none' && value !== 'human');

const colorSlotsOf = (rig: string) => Object.entries(rigRegistry.get(rig).parameters).filter(([, definition]) => definition.type === 'color').map(([name]) => name);

// The colours the character's file sets (a slot left to the rig's default is not in it).
const paletteOf = (slots: readonly string[], parameters: Json) =>
  Object.fromEntries(slots.flatMap((slot) => (/^#[0-9a-fA-F]{6}$/.test(textOf(parameters[slot])) ? [[slot, textOf(parameters[slot])]] : [])));

function shelfOf(shelf: CastShelf, parameters: Json): Readonly<{ kind: CatalogKind; group: string; groupNames: CatalogNames }> {
  if (shelf !== 'creatures') return { kind: 'character', group: shelf, groupNames: ERA_NAMES[shelf] };
  const species = textOf(parameters.species) || 'human';
  return { kind: 'creature', group: species, groupNames: nameOr(SPECIES_NAMES, species) };
}

/** A ready character (`casts/presets/<shelf>/<id>.json`), drawn with its rig, parameters and default expression. */
export function castItem(shelf: CastShelf, preset: CastPreset): CatalogItem {
  const parameters = parametersOf(preset);
  const rig = preset.rig ?? 'gizzy';
  const place = shelfOf(shelf, parameters);
  const looks = looksOf(parameters);
  const tags = { 'pt-BR': [place.groupNames['pt-BR'], preset.personality, ...looks].filter(Boolean), en: [place.groupNames.en, ...looks] };
  const look = { rig, parameters, expression: textOf(preset.json.defaultExpression) || 'neutral' };
  const colors = colorSlotsOf(rig);
  return { ...place, id: preset.id, names: { 'pt-BR': preset.name, en: preset.name }, tags, colors, palette: paletteOf(colors, parameters), look };
}

const englishOf = (id: string) => SCENE_NAMES_EN[id] ?? id.replaceAll('-', ' ');

/** A ready scene (`presets/scenes/<id>.json`): its background is its group, its effects and camera are tags. */
export function sceneItem(preset: ScenePreset): CatalogItem {
  const scene = (preset.scene ?? {}) as Json;
  const background = textOf(((scene.background ?? {}) as Json).vector) || 'room';
  const effects = ((scene.effects ?? []) as readonly Json[]).map((effect) => textOf(effect.type));
  const camera = textOf(((scene.camera ?? {}) as Json).type);
  const groupNames = nameOr(BACKGROUND_NAMES, background);
  const tags = { 'pt-BR': [preset.description, groupNames['pt-BR'], ...effects, camera].filter(Boolean), en: [groupNames.en, ...effects, camera].filter(Boolean) };
  return { kind: 'scene', id: preset.id, names: { 'pt-BR': preset.name, en: englishOf(preset.id) }, group: background, groupNames, tags, colors: [], look: { scene } };
}

/** Every ready character of the shelves and every ready scene. */
export function presetItems(shelves: readonly (readonly [CastShelf, readonly CastPreset[]])[], scenes: readonly ScenePreset[]): CatalogItem[] {
  return [...shelves.flatMap(([shelf, presets]) => presets.map((preset) => castItem(shelf, preset))), ...scenes.map(sceneItem)];
}
