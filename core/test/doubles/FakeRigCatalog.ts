import type { RigCatalog, ParameterDefinitions } from '../../src/application/ports/RigCatalog.ts';
import type { StanceData } from '../../src/domain/scenario/Stance.ts';
import type { Point } from '../../src/domain/script/SceneElements.ts';

const TEST_RIG: ParameterDefinitions = {
  skin: { type: 'color', defaultValue: '#f0c8a0' },
  height: { type: 'number', defaultValue: 1, min: 0.5, max: 1.5 },
  hair: { type: 'option', defaultValue: 'short', options: ['short', 'long'] },
  glasses: { type: 'boolean', defaultValue: false },
};

/** `test` is a person with hands; `test-animal` has no parameters and no hands. */
const DEFINITIONS: Readonly<Record<string, ParameterDefinitions>> = { test: TEST_RIG, 'test-animal': {} };
const BOX: StanceData = { viewBox: { x: 0, y: 0, width: 100, height: 100 }, feet: { x: 50, y: 100 } };
/** The test rig's facing hand: out to the side at mid height, whatever the pose. */
const HAND: Point = { x: 80, y: 50 };

export class FakeRigCatalog implements RigCatalog {
  definition(rigId: string): ParameterDefinitions | undefined {
    return Object.hasOwn(DEFINITIONS, rigId) ? DEFINITIONS[rigId] : undefined;
  }

  ids(): string[] {
    return Object.keys(DEFINITIONS);
  }

  /**
   * Both test rigs draw in a 100 × 100 box with the soles at the bottom middle; `test` reaches `top` when given, and
   * hovers with its lowest point at `bottom` when given.
   */
  stance(rigId: string, parameters: Readonly<Record<string, unknown>> = {}): StanceData | undefined {
    if (rigId === 'test-animal') return BOX;
    if (rigId !== 'test') return undefined;
    const reach = (name: 'top' | 'bottom') => (typeof parameters[name] === 'number' ? { [name]: parameters[name] } : {});
    return { ...BOX, ...reach('top'), ...reach('bottom') };
  }

  /** The pose does not matter to the test rig. */
  hand(rigId: string): Point | undefined {
    return rigId === 'test' ? HAND : undefined;
  }
}
