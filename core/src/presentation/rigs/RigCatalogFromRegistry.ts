import type { RigCatalog, ParameterDefinitions } from '../../application/ports/RigCatalog.ts';
import { currentRigId } from '../../domain/cast/formerRigIds.ts';
import type { Pose } from '../../domain/cast/PoseAndExpression.ts';
import type { ParameterValue } from '../../domain/cast/Character.ts';
import type { RigBody } from '../../domain/character/BodyAnchors.ts';
import type { StanceData } from '../../domain/scenario/Stance.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { RigDefinition } from './RigModel.ts';
import type { RigRegistry } from './rigRegistry.ts';
import { stanceOf } from './rigStance.ts';

/** The real rig catalog: parameter definitions come from the rig registry (a former rig id gives the rig it is now). */
export class RigCatalogFromRegistry implements RigCatalog {
  readonly #registry: RigRegistry<RigDefinition>;

  constructor(registry: RigRegistry<RigDefinition>) {
    this.#registry = registry;
  }

  definition(rigId: string): ParameterDefinitions | undefined {
    return this.#rigOf(rigId)?.parameters;
  }

  ids(): string[] {
    return this.#registry.all().map(({ id }) => id);
  }

  stance(rigId: string, parameters: Readonly<Record<string, ParameterValue>>): StanceData | undefined {
    const rig = this.#rigOf(rigId);
    return rig && stanceOf(rig, parameters);
  }

  hand(rigId: string, pose: Pose): Point | undefined {
    return this.#rigOf(rigId)?.hand?.(pose);
  }

  body(rigId: string, parameters: Readonly<Record<string, ParameterValue>>): RigBody | undefined {
    return this.#rigOf(rigId)?.bodyFor?.(parameters);
  }

  #rigOf(rigId: string): RigDefinition | undefined {
    const current = currentRigId(rigId);
    return this.#registry.all().find(({ id }) => id === current);
  }
}
