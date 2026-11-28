import type { SceneLibrary } from '../../application/ports/SceneLibrary.ts';
import type { AnimalFacts, PropFacts } from '../../domain/stage/ElementFacts.ts';
import { ANIMAL_LIBRARY } from '../rigs/animals/animalLibrary.ts';
import { PROP_ASSETS } from './propLibrary.ts';

/** The real scene library: the generated props and the animal library (or the lists given). */
export class SceneLibraryFromCatalog implements SceneLibrary {
  readonly #props: ReadonlyMap<string, PropFacts>;
  readonly #animals: ReadonlyMap<string, AnimalFacts>;

  constructor(props: readonly PropFacts[] = PROP_ASSETS, animals: readonly AnimalFacts[] = ANIMAL_LIBRARY) {
    this.#props = new Map(props.map((prop) => [prop.id, prop]));
    this.#animals = new Map(animals.map((animal) => [animal.id, animal]));
  }

  prop(id: string): PropFacts | undefined {
    return this.#props.get(id);
  }

  animal(id: string): AnimalFacts | undefined {
    return this.#animals.get(id);
  }

  props(): readonly PropFacts[] {
    return [...this.#props.values()];
  }

  animals(): readonly AnimalFacts[] {
    return [...this.#animals.values()];
  }
}

/** The one library the Remotion bundle and the composition share. */
export const SCENE_LIBRARY: SceneLibrary = new SceneLibraryFromCatalog();
