import type { CatalogItem } from '../../application/ports/Catalog.ts';
import { BackgroundPalette } from '../../domain/scenario/BackgroundPalette.ts';
import { VECTOR_BACKGROUNDS, type VectorBackground } from '../../domain/scenario/BackgroundSource.ts';
import { EFFECT_LAYERS } from '../../domain/scenario/EffectLayers.ts';
import { EVERYDAY_PALETTES } from '../../domain/scenario/palettes/everydayPalettes.ts';
import { PAST_PALETTES } from '../../domain/scenario/palettes/pastPalettes.ts';
import { PRESENT_AND_FUTURE_PALETTES } from '../../domain/scenario/palettes/presentAndFuturePalettes.ts';
import { ROUTINE_PALETTES } from '../../domain/scenario/palettes/routinePalettes.ts';
import { SPOOKY_PALETTES } from '../../domain/scenario/palettes/spookyPalettes.ts';
import { EFFECT_TYPES } from '../../domain/script/SceneElements.ts';
import type { AnimalFacts } from '../../domain/stage/ElementFacts.ts';
import type { PropAsset } from '../props/PropArt.ts';
import { BACKGROUND_GROUP_NAMES, BACKGROUND_NAMES, BODY_PLAN_NAMES, EFFECT_LAYER_NAMES, EFFECT_NAMES, nameOr, PROP_GROUP_NAMES } from './catalogNames.ts';

/** A library prop: its motions, colour slots and size (in people). */
export const propItem = (asset: PropAsset): CatalogItem => ({
  kind: 'prop', id: asset.id, names: asset.names, group: asset.group, groupNames: PROP_GROUP_NAMES[asset.group], tags: asset.tags,
  motions: Object.keys(asset.motions), colors: Object.keys(asset.colors), palette: asset.colors, size: asset.size, look: { prop: asset.id },
});

/** A library animal: its body plan, motions and colour slots. */
export const animalItem = (facts: AnimalFacts): CatalogItem => ({
  kind: 'animal', id: facts.id, names: facts.names, group: facts.group, groupNames: nameOr(BODY_PLAN_NAMES, facts.group), tags: facts.tags,
  motions: facts.motions, colors: facts.colors, look: { animal: facts.id },
});

const FAMILIES: readonly (readonly [string, Readonly<Record<string, unknown>>])[] = [
  ['everyday', EVERYDAY_PALETTES], ['past', PAST_PALETTES], ['present-future', PRESENT_AND_FUTURE_PALETTES], ['spooky', SPOOKY_PALETTES],
  ['routine', ROUTINE_PALETTES],
];
const familyOf = (background: VectorBackground) => FAMILIES.find(([, palettes]) => background in palettes)?.[0] ?? 'everyday';

/** A vector background (16:9) with its palette: the slots a scene may recolour and their default colours. */
export function backgroundItem(background: VectorBackground): CatalogItem {
  const group = familyOf(background);
  const groupNames = nameOr(BACKGROUND_GROUP_NAMES, group);
  const tags = { 'pt-BR': [groupNames['pt-BR']], en: [groupNames.en] };
  const palette = BackgroundPalette.defaults(background);
  return { kind: 'background', id: background, names: BACKGROUND_NAMES[background], group, groupNames, tags, colors: Object.keys(palette), palette, look: { vector: background } };
}

type EffectType = (typeof EFFECT_TYPES)[number];

// The background each effect is shown over (a fire in the cave, the snow in the village…); `room` for the others.
const SHOWN_OVER: Partial<Record<EffectType, VectorBackground>> = { fire: 'cave', rain: 'street', snow: 'village', glow: 'night-sky', particles: 'graveyard', tint: 'field' };
// A tint has no colour of its own to show: the thumbnail uses the cold one of the "castelo sob chuva" preset.
const SAMPLES: Partial<Record<EffectType, Readonly<{ color: string; intensity: number }>>> = { tint: { color: '#4a6a8a', intensity: 0.5 } };

/** A scene effect, shown as a still over a background, with the layer it is drawn in. */
export function effectItem(effect: EffectType): CatalogItem {
  const group = EFFECT_LAYERS[effect];
  const names = EFFECT_NAMES[effect];
  const tags = { 'pt-BR': [names['pt-BR'], 'efeito'], en: [names.en, 'effect'] };
  return { kind: 'effect', id: effect, names, group, groupNames: EFFECT_LAYER_NAMES[group], tags, colors: [], look: { effect, vector: SHOWN_OVER[effect] ?? 'room', ...SAMPLES[effect] } };
}

/** Every prop, animal, background and effect of the registries. */
export function registryItems(props: readonly PropAsset[], animals: readonly AnimalFacts[]): CatalogItem[] {
  return [...props.map(propItem), ...animals.map(animalItem), ...VECTOR_BACKGROUNDS.map(backgroundItem), ...EFFECT_TYPES.map(effectItem)];
}
