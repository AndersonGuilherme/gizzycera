import type { EFFECT_TYPES } from '../script/SceneElements.ts';

/**
 * The scenario, back to front: the background, effects that light the set behind the characters, the characters,
 * effects in the world in front of them (moved by the camera), the background's front layer, effects on the glass,
 * then the HUD and the big text.
 */
export const SCENARIO_LAYERS = ['background', 'behindCharacters', 'characters', 'world', 'backgroundFront', 'screen', 'texts'] as const;

/** The layers an effect may live in: behind the characters or in front of them (both moved by the camera), or on the glass. */
export type EffectLayer = Extract<(typeof SCENARIO_LAYERS)[number], 'behindCharacters' | 'world' | 'screen'>;

/** A glow lights the set behind the characters (over them it washed out their faces); a fire burns in front of them. */
export const EFFECT_LAYERS: Readonly<Record<(typeof EFFECT_TYPES)[number], EffectLayer>> = {
  vignette: 'screen',
  glow: 'behindCharacters',
  particles: 'screen',
  fire: 'world',
  rain: 'screen',
  snow: 'screen',
  tint: 'screen',
};
