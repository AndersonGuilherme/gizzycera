/**
 * How far a part leans this frame (degrees): `calm` from motions the item makes on its own, `windy` from the wind
 * (the wind's term, plus the whole wave of a motion only the wind drives).
 */
export type Lean = Readonly<{ calm: number; windy: number }>;
export type Leans = Readonly<Record<string, Lean>>;

const WHOLE_ITEM = '';
const STILL: Lean = { calm: 0, windy: 0 };

function clamped(degrees: number, cap: number): number {
  return Math.min(cap, Math.max(-cap, degrees));
}

/** The turn shown on top of `base`: the calm lean capped first, then the wind gets only the room left under the cap. */
function shownOver(base: number, lean: Lean, cap: number): number {
  const calm = clamped(base + lean.calm, cap);
  return clamped(calm + lean.windy, cap);
}

/**
 * Each part's own `rotate` from its leans, so that what the viewer sees (the whole item's turn plus the part's, see
 * PartPose) stays within `cap` (spec §7: 12°, 6° gentle). Parts that lean are siblings inside the whole item.
 */
export function leanTurns(leans: Leans, cap: number): Readonly<Record<string, number>> {
  const whole = shownOver(0, leans[WHOLE_ITEM] ?? STILL, cap);
  const parts = Object.entries(leans).filter(([part]) => part !== WHOLE_ITEM);
  const turns = Object.fromEntries(parts.map(([part, lean]) => [part, shownOver(whole, lean, cap) - whole]));
  if (!Object.hasOwn(leans, WHOLE_ITEM)) return turns;
  return { ...turns, [WHOLE_ITEM]: whole };
}

/** Two leans on one part add up. */
export function leanSum(first: Lean | undefined, second: Lean): Lean {
  const before = first ?? STILL;
  return { calm: before.calm + second.calm, windy: before.windy + second.windy };
}
