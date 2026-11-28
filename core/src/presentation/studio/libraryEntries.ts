// The scene library as the Studio's gallery shows it: one flat entry per prop and per animal, in plain data.
import { GRIP, type AnimalFacts, type Names, type PropFacts, type Tags } from '../../domain/stage/ElementFacts.ts';
import { SCENE_LIBRARY } from '../props/SceneLibraryFromCatalog.ts';

export { PROP_GROUPS } from '../../domain/stage/ElementFacts.ts';

/**
 * A library item for the editor: its names and tags in both languages, its shelf (`group`: a prop group or an animal body
 * plan), the motions it can make, its colour slots (`defaultColors`: a prop's default colour of each), whether a hand can
 * hold it and, for an animal, the rig and design parameters it is drawn with.
 */
export type LibraryEntry = Readonly<{
  kind: 'prop' | 'animal';
  id: string;
  names: Names;
  group: string;
  tags: Tags;
  motions: readonly string[];
  colors: readonly string[];
  holdable: boolean;
  rig?: string;
  parameters?: Readonly<Record<string, string | number | boolean>>;
  defaultColors?: Readonly<Record<string, string>>;
}>;

const propEntry = (prop: PropFacts): LibraryEntry => ({
  kind: 'prop', id: prop.id, names: prop.names, group: prop.group, tags: prop.tags, motions: Object.keys(prop.motions),
  colors: Object.keys(prop.colors), holdable: GRIP in prop.anchors, defaultColors: prop.colors,
});

const animalEntry = (animal: AnimalFacts): LibraryEntry => ({
  kind: 'animal', id: animal.id, names: animal.names, group: animal.group, tags: animal.tags, motions: animal.motions,
  colors: animal.colors, holdable: false, rig: animal.rig, parameters: animal.parameters,
});

/** Every prop (by id), then every animal of the library. */
export const LIBRARY_ENTRIES: readonly LibraryEntry[] = [...SCENE_LIBRARY.props().map(propEntry), ...SCENE_LIBRARY.animals().map(animalEntry)];
