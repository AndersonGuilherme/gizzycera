import type { AnimalFacts } from '../../../domain/stage/ElementFacts.ts';

/** Every library animal, drawn by a body-plan rig (`parameters.animal` picks the design); its colours are the rig's colour parameters. */
export const ANIMAL_LIBRARY: readonly AnimalFacts[] = [
  {
    id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['gato', 'bicho', 'casa'], en: ['cat', 'pet', 'home'] },
    rig: 'quadruped', parameters: { animal: 'cat' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'],
  },
  {
    id: 'dog', names: { 'pt-BR': 'cão', en: 'dog' }, group: 'quadruped', tags: { 'pt-BR': ['cão', 'cachorro', 'bicho', 'casa'], en: ['dog', 'puppy', 'pet', 'home'] },
    rig: 'quadruped', parameters: { animal: 'dog' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'],
  },
  {
    id: 'bunny', names: { 'pt-BR': 'coelho', en: 'bunny' }, group: 'quadruped', tags: { 'pt-BR': ['coelho', 'bicho', 'jardim'], en: ['bunny', 'rabbit', 'pet', 'garden'] },
    rig: 'quadruped', parameters: { animal: 'bunny' }, motions: ['idle', 'hop'], travel: 'hop', colors: ['coat', 'accent', 'eyeColor'],
  },
  {
    id: 'bird', names: { 'pt-BR': 'passarinho', en: 'bird' }, group: 'bird',
    tags: { 'pt-BR': ['passarinho', 'pássaro', 'ave', 'bicho', 'céu', 'jardim'], en: ['bird', 'songbird', 'pet', 'sky', 'garden'] },
    rig: 'bird', parameters: { animal: 'bird' }, motions: ['idle', 'hop', 'fly'], travel: 'fly', colors: ['coat', 'accent', 'eyeColor'],
  },
  {
    id: 'fish', names: { 'pt-BR': 'peixe', en: 'fish' }, group: 'swimmer',
    tags: { 'pt-BR': ['peixe', 'peixinho', 'bicho', 'água', 'mar', 'aquário'], en: ['fish', 'pet', 'water', 'sea', 'aquarium'] },
    rig: 'swimmer', parameters: { animal: 'fish' }, motions: ['swim'], travel: 'swim', colors: ['coat', 'accent', 'eyeColor'],
  },
  {
    id: 'butterfly', names: { 'pt-BR': 'borboleta', en: 'butterfly' }, group: 'insect',
    tags: { 'pt-BR': ['borboleta', 'inseto', 'bicho', 'jardim', 'flor', 'céu'], en: ['butterfly', 'insect', 'bug', 'garden', 'flower', 'sky'] },
    rig: 'insect', parameters: { animal: 'butterfly' }, motions: ['flutter', 'idle'], travel: 'flutter', colors: ['coat', 'accent', 'eyeColor'],
  },
];
