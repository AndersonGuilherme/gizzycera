import { Bird } from './bird/Bird.tsx';
import { birdDefinition } from './bird/parameters.ts';
import { Gizzy } from './gizzy/Gizzy.tsx';
import { gizzyDefinition } from './gizzy/parameters.ts';
import { Insect } from './insect/Insect.tsx';
import { insectDefinition } from './insect/parameters.ts';
import { LiaStyle } from './lia-style/LiaStyle.tsx';
import { liaStyleDefinition } from './lia-style/parameters.ts';
import { Quadruped } from './quadruped/Quadruped.tsx';
import { quadrupedDefinition } from './quadruped/parameters.ts';
import type { RigModel } from './RigModel.ts';
import { RigRegistry } from './rigRegistry.ts';
import { swimmerDefinition } from './swimmer/parameters.ts';
import { Swimmer } from './swimmer/Swimmer.tsx';

/** The rigs with their components, for the Remotion bundle only (Node cannot load `.tsx`). */
export const rigModels = RigRegistry.with<RigModel>([
  { ...gizzyDefinition, Component: Gizzy },
  { ...liaStyleDefinition, Component: LiaStyle },
  { ...quadrupedDefinition, Component: Quadruped },
  { ...birdDefinition, Component: Bird },
  { ...swimmerDefinition, Component: Swimmer },
  { ...insectDefinition, Component: Insect },
]);
