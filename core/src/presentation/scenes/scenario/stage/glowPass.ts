import type { PlacedProp, StageView } from '../../../../domain/stage/StageView.ts';
import { propAsset } from '../../../props/propLibrary.ts';

/** A lit prop whose soft halos are drawn again over the night at `strength`. */
export type Glow = Readonly<{ prop: PlacedProp; strength: number }>;

// How much of its light shows: a prop with a `light` motion glows by how lit it is, and one that also opens (a
// laptop) by how open it is too, so a closed lid hides it. No light motion: it does not glow.
function shareOf(prop: PlacedProp): number {
  const motions = propAsset(prop.prop)?.motions;
  if (motions?.light === undefined) return 0;
  return prop.lit * (motions.open === undefined ? 1 : prop.open);
}

/**
 * The props whose light shows through the dark, with the strength their halos are drawn again on top: darkness × how
 * lit (× how open). The night colour dims the halos with the rest of the set, so the darker the room, the more they glow.
 */
export function glowingProps(view: StageView): Glow[] {
  return view.props.flatMap((prop) => {
    const strength = view.darkness * shareOf(prop);
    return strength > 0 ? [{ prop, strength }] : [];
  });
}
