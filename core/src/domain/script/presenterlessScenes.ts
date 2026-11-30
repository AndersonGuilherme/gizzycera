import type { Scene } from './Scene.ts';

/** The scenes that draw no lesson presenters: a scenario draws its own characters and the series title card draws its own cast. */
export const PRESENTERLESS_SCENES: readonly Scene['type'][] = ['scenario', 'series-title'];

/** Whether the scene type is one the lesson presenters stand with (beside its content or on the talk stage). */
export const hasPresenters = (type: Scene['type'] | undefined): boolean => type !== undefined && !PRESENTERLESS_SCENES.includes(type);
