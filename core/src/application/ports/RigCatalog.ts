import type { ParameterValue } from '../../domain/cast/Character.ts';
import type { RigBody } from '../../domain/character/BodyAnchors.ts';
import type { Pose } from '../../domain/cast/PoseAndExpression.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { StanceData } from '../../domain/scenario/Stance.ts';

export type ParameterType = 'color' | 'number' | 'option' | 'boolean';

export type ParameterDefinition = {
  type: ParameterType;
  defaultValue: string | number | boolean;
  min?: number;
  max?: number;
  options?: string[];
};

export type ParameterDefinitions = Record<string, ParameterDefinition>;

/** The available rigs, the parameters each one accepts and where a character of each rig draws. */
export interface RigCatalog {
  definition(rigId: string): ParameterDefinitions | undefined;
  ids(): string[];
  /** The rig's stance for a character with these (validated) parameters, with how high it reaches; `undefined` for an unknown rig. */
  stance(rigId: string, parameters: Readonly<Record<string, ParameterValue>>): StanceData | undefined;
  /** The hand on the side the character faces, in rig units, for this pose; `undefined` for a rig without hands (or unknown). */
  hand(rigId: string, pose: Pose): Point | undefined;
  /** The body of a character of this rig with these parameters (anchors, arm chains, width); `undefined` for an unknown rig or one without a body. */
  body(rigId: string, parameters: Readonly<Record<string, ParameterValue>>): RigBody | undefined;
}
