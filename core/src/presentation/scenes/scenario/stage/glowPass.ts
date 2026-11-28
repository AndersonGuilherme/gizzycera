import type { PlacedProp, StageView } from '../../../../domain/stage/StageView.ts';
import { propAsset } from '../../../props/propLibrary.ts';

/** A lit prop's light parts, drawn again over the night at `strength` (the room's darkness). */
export type Glow = Readonly<{ prop: PlacedProp; parts: readonly string[]; strength: number }>;

// The parts its `light` motion names; a light without parts lights the whole item ('').
function lightPartsOf(prop: PlacedProp): readonly string[] | undefined {
  const light = propAsset(prop.prop)?.motions.light;
  if (light === undefined) return undefined;
  return light.parts ?? [''];
}

/**
 * The props whose light shows through the dark: lit, with a `light` motion. The night colour dims their glow with the
 * rest of the set, so it is drawn again on top as strongly as the room is dark: the darker the room, the more it glows.
 */
export function glowingProps(view: StageView): Glow[] {
  if (view.darkness <= 0) return [];
  return view.props.flatMap((prop) => {
    const parts = prop.lit ? lightPartsOf(prop) : undefined;
    return parts === undefined ? [] : [{ prop, parts, strength: view.darkness }];
  });
}
