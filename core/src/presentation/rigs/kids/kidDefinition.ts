import type { RigDefinition } from '../RigModel.ts';
import { kidBody, kidStance } from './kidBody.ts';
import type { KidMeasures } from './kidMeasures.ts';

type Naming = Readonly<{ id: string; name: string }>;

/**
 * A Gizzycera kid's rig definition: no parameters (the kid is drawn as the approved art), the Gizzy frame and skeleton
 * with the kid's own shoulders, arms and head, so poses, reaches, hugs and held props work as with any person rig.
 */
export function kidDefinition({ id, name }: Naming, measures: KidMeasures): RigDefinition {
  const body = kidBody(measures);
  return {
    id, name: { 'pt-BR': name, en: name }, parameters: {}, stance: kidStance(measures),
    hand: (pose) => body.anchors(pose)['hand-right'] ?? { x: 200, y: 400 },
    bodyFor: () => body,
  };
}
