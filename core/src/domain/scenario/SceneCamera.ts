import { CameraMove } from '../camera/CameraMove.ts';
import { CameraPace, type CameraClock } from '../camera/CameraPace.ts';
import { Framing } from '../camera/Framing.ts';
import { MOTION_LIMITS, type MotionMode } from '../camera/MotionMode.ts';
import { Frame } from '../values/Time.ts';
import { DomainError } from '../DomainError.ts';
import type { CameraMoveJson } from '../script/SceneElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { Spot } from './Placement.ts';
import { Shake } from '../camera/Shake.ts';

const TARGET_ZOOM = 1.25;
// The camera aims at the chest: a little above the middle of the drawing.
const AIM_ABOVE_FEET = 0.55;

function aimAt(spot: Spot, zoom: number, aspect: AspectRatio): CameraMoveJson['to'] {
  const across = spot.x / aspect.width() - 0.5;
  const down = (spot.y - spot.height * AIM_ABOVE_FEET) / aspect.height() - 0.5;
  return { zoom, x: -zoom * across, y: -zoom * down };
}

function withTarget(json: CameraMoveJson, spots: readonly Spot[], aspect: AspectRatio): CameraMoveJson {
  if (json.target === undefined) return json;
  const spot = spots.find(({ character }) => character === json.target);
  if (!spot) throw new DomainError(`alvo da câmera "${json.target}" não está na cena (use um dos personagens da cena)`);
  return { ...json, to: aimAt(spot, json.to?.zoom ?? TARGET_ZOOM, aspect) };
}

// In gentle motion the camera never shakes (it rests where the shake would) and every move is eased in and out.
function inMode(json: CameraMoveJson, motion: MotionMode): CameraMoveJson {
  if (MOTION_LIMITS[motion].shake) return json;
  if (json.type === 'shake') return { type: 'still', from: Shake.restOf(json) };
  return { ...json, easing: 'smooth' };
}

type Move = Readonly<{ move: CameraMove; pace: CameraPace }>;
/** Where the characters stand (for `target`) in which frame. */
export type CameraStage = Readonly<{ spots: readonly Spot[]; aspect: AspectRatio }>;

/**
 * The camera of a scenario: the move from the JSON, with `target` resolved to where that character stands, paced by
 * the speed limits of the motion mode.
 */
export class SceneCamera {
  readonly #move: Move | undefined;

  private constructor(move: Move | undefined) {
    this.#move = move;
  }

  static of(json: CameraMoveJson | undefined, stage: CameraStage, motion: MotionMode = 'standard'): SceneCamera {
    if (!json) return new SceneCamera(undefined);
    const move = CameraMove.of(inMode(withTarget(json, stage.spots, stage.aspect), motion));
    return new SceneCamera({ move, pace: CameraPace.of(move, MOTION_LIMITS[motion]) });
  }

  /** The shortest time its move may take under the speed limits (0 without a move). */
  minimumSeconds(): number {
    return this.#move?.pace.minimumSeconds() ?? 0;
  }

  framingAt(clock: CameraClock): Framing {
    if (!this.#move) return Framing.neutral();
    const { move, pace } = this.#move;
    return move.framingAt(pace.progress(clock), Frame.of(clock.frame));
  }
}
