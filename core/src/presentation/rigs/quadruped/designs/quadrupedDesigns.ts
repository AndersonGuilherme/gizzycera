import { BUNNY } from './bunny.ts';
import { CAT } from './cat.ts';
import { DOG } from './dog.ts';
import type { QuadrupedDesign } from './QuadrupedDesign.ts';

const DESIGNS = { cat: CAT, dog: DOG, bunny: BUNNY } as const satisfies Readonly<Record<string, QuadrupedDesign>>;

export type QuadrupedAnimal = keyof typeof DESIGNS;
/** The animals the four-legged rig draws (the `animal` parameter's options). */
export const QUADRUPED_ANIMALS = Object.keys(DESIGNS) as QuadrupedAnimal[];

/** The design of a four-legged animal; an unknown name (a cast written for a later version) draws the first one. */
export function quadrupedDesign(animal: string): QuadrupedDesign {
  return (DESIGNS as Readonly<Record<string, QuadrupedDesign>>)[animal] ?? DESIGNS[QUADRUPED_ANIMALS[0]!];
}
