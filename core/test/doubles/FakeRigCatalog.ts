import type { RigCatalog, ParameterDefinitions } from '../../src/application/ports/RigCatalog.ts';
import type { RigBody } from '../../src/domain/character/BodyAnchors.ts';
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

/**
 * The test rig's arms: 30 units each (15 + 15), from shoulders at (40, 40) and (60, 40), bent so the hands are at
 * (20, 50) and `HAND` (80, 50) in every pose: the shoulder turns toward the hand and past it by the bend, the elbow folds back.
 */
const ARMS = {
  left: { shoulder: { x: 40, y: 40 }, upper: 15, fore: 15, turn: -1 },
  right: { shoulder: { x: 60, y: 40 }, upper: 15, fore: 15, turn: 1 },
} as const;
const DEGREES = 180 / Math.PI;
const BEND = Math.acos(Math.hypot(20, 10) / 30) * DEGREES;
const TOWARD = Math.atan2(20, 10) * DEGREES;
const PERSON: RigBody = {
  anchors: () => ({
    'nose': { x: 50, y: 15 }, 'head-top': { x: 50, y: 5 }, 'shoulder-left': ARMS.left.shoulder, 'shoulder-right': ARMS.right.shoulder,
    'hand-left': { x: 20, y: 50 }, 'hand-right': HAND, 'belly': { x: 50, y: 55 }, 'back': { x: 35, y: 55 },
  }),
  arms: ARMS,
  armAngles: () => ({ shoulder: TOWARD + BEND, elbow: -2 * BEND }),
  width: 30,
};
/** The test animal: a nose, a head-top and a back, no arms. */
const ANIMAL: RigBody = { anchors: () => ({ 'nose': { x: 80, y: 60 }, 'head-top': { x: 75, y: 45 }, 'back': { x: 45, y: 65 } }), width: 60 };
const BODIES: Readonly<Record<string, RigBody>> = { test: PERSON, 'test-animal': ANIMAL };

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

  body(rigId: string): RigBody | undefined {
    return Object.hasOwn(BODIES, rigId) ? BODIES[rigId] : undefined;
  }
}
