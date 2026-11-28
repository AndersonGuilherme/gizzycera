import type { StanceData } from '../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from './RigModel.ts';

/** Where a character of this rig with these parameters draws: its own stance when the rig has one per parameter. */
export function stanceOf(rig: RigDefinition, parameters: ValidatedParameters): StanceData {
  return rig.stanceFor?.(parameters) ?? rig.stance;
}
