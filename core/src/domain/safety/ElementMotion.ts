/**
 * How fast things in the frame (props, animals, wind, lights) may move, so a scene never jolts a sensitive viewer.
 * Speeds are in frame widths per second; `gentleShare` scales them (and the wind) in gentle mode.
 */
export const ELEMENT_MOTION_LIMITS = {
  travelPerSecond: 0.6,
  throwPeakPerSecond: 1.0,
  throwFastSeconds: 0.4,
  nearShare: 0.9,
  gentleShare: 0.5,
  autoStretch: 1.25,
} as const;

/** Wind: sway stays under 1 Hz and 12° (own sway plus wind), eases in and out, and is halved in gentle mode. */
export const WIND_LIMITS = { hertz: 1, degrees: 12, swayHertz: 0.5, rampSeconds: 1.5, gentleShare: 0.5 } as const;

/** Lights: one steady change of this length, and no two changes closer than the gap. */
export const LIGHT_LIMITS = { rampSeconds: 0.8, minimumGapSeconds: 1 } as const;

/** Opacity of the night overlay for each light. */
export const LIGHT_DARKNESS = { on: 0, dim: 0.3, off: 0.55 } as const;
