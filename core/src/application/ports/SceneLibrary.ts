import type { AnimalFacts, ElementLookup, PropFacts } from '../../domain/stage/ElementFacts.ts';

/** The props and animals a scene may place: each by id, and the whole list (for close matches and the AI's reference). */
export interface SceneLibrary extends ElementLookup {
  props(): readonly PropFacts[];
  animals(): readonly AnimalFacts[];
}
