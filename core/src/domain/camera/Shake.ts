import type { CameraMoveJson } from '../script/SceneElements.ts';
import type { Frame } from '../values/Time.ts';
import { Framing } from './Framing.ts';

/**
 * The safe shake: one gentle sway that eases in and out, never a jitter. `amplitude` is the largest offset (a frame
 * fraction) at intensity 1, the most a project may ask; `seconds` how long it lasts; `hertz` keeps it to 2 reversals
 * in its half second (at most 3 in any second); `degrees` the largest tilt.
 */
export const SHAKE_LIMITS = { amplitude: 0.008, seconds: 0.5, hertz: 2, degrees: 0.35, maximumIntensity: 1 } as const;

const FPS = 30;
const TURN = Math.PI * 2;
// The zoom leaves room for the sway: the edge of the background never shows.
const ROOM = 4;

/** 0 at the start and at the end of the shake, 1 in its middle; 0 after it. */
function envelope(seconds: number): number {
  if (seconds >= SHAKE_LIMITS.seconds) return 0;
  return Math.sin((Math.PI * seconds) / SHAKE_LIMITS.seconds);
}

const DEFAULT_BASE = { zoom: 1.04, x: 0, y: 0 } as const;

function baseFraming(json: CameraMoveJson, amplitude: number): Framing {
  const given = json.to ?? json.from ?? DEFAULT_BASE;
  return Framing.of({ ...given, zoom: Math.max(given.zoom, 1 + ROOM * amplitude), rotation: 0 });
}

/** A short sway around the base framing; depends only on the frame since the shake began (no Math.random). */
export class Shake {
  readonly #json: CameraMoveJson;

  constructor(json: CameraMoveJson) {
    this.#json = json;
  }

  framingAt(_progress: number, frame: Frame): Framing {
    const intensity = Math.max(0, Math.min(SHAKE_LIMITS.maximumIntensity, this.#json.intensity ?? 1));
    const base = baseFraming(this.#json, SHAKE_LIMITS.amplitude);
    const seconds = frame.value() / FPS;
    const sway = envelope(seconds) * intensity;
    if (sway === 0) return base;
    const wave = Math.sin(TURN * SHAKE_LIMITS.hertz * seconds);
    return Framing.of({
      zoom: base.zoom,
      x: base.x + SHAKE_LIMITS.amplitude * sway * wave,
      y: base.y + SHAKE_LIMITS.amplitude * 0.6 * sway * Math.sin((TURN * SHAKE_LIMITS.hertz * seconds) / 2),
      rotation: SHAKE_LIMITS.degrees * sway * wave,
    });
  }

  /** Where the camera rests once the shake is over (and all along, in gentle motion), as JSON. */
  static restOf(json: CameraMoveJson): NonNullable<CameraMoveJson['to']> {
    const { zoom, x, y } = baseFraming(json, SHAKE_LIMITS.amplitude);
    return { zoom, x, y };
  }
}
