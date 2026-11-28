import type { AnimalFacts } from '../../../domain/stage/ElementFacts.ts';

/** Every library animal, drawn by a body-plan rig (`parameters.animal` picks the design); its colours are the rig's colour parameters. */
export const ANIMAL_LIBRARY: readonly AnimalFacts[] = [
  {
    id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['gato', 'bicho', 'casa'], en: ['cat', 'pet', 'home'] },
    rig: 'quadruped', parameters: { animal: 'cat' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'],
  },
];
