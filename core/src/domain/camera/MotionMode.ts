/**
 * How much the camera may move, for viewers with vestibular disorders or motion sickness: `standard` is already safe
 * (gentle shake, capped speeds, eased moves); `gentle` is calmer still (no shake, about half the speed), for children
 * and sensitive audiences.
 */
export const MOTION_MODES = ['standard', 'gentle'] as const;
export type MotionMode = (typeof MOTION_MODES)[number];

/** `zoomPerSecond`: change of zoom per second at the fastest instant; `panPerSecond`: frame fractions per second. */
export type MotionLimits = Readonly<{ shake: boolean; zoomPerSecond: number; panPerSecond: number }>;

export const MOTION_LIMITS: Readonly<Record<MotionMode, MotionLimits>> = {
  standard: { shake: true, zoomPerSecond: 0.25, panPerSecond: 0.25 },
  gentle: { shake: false, zoomPerSecond: 0.12, panPerSecond: 0.12 },
};

/** The mode of a project: the declared one, or `standard`. */
export function motionModeOf(declared?: MotionMode): MotionMode {
  return declared ?? 'standard';
}
