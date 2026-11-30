import type { Rectangle } from '../layout/Box.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { HudLayout, TALLEST_HUD } from '../scenario/HudLayout.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { GaugeSurroundings } from './gaugeSurroundings.ts';
import { CARD_GAP, type GaugeMeasures } from './gaugeMeasures.ts';

// The hat of a character rises about 50 px above its head box: the card stops this far above it.
const HEAD_MARGIN = 60;
/** The card is drawn at its full height, and shrinks to this one at the least to stay clear of the heads. */
export const CARD_MIN_HEIGHT = 170;
/** `clear`: it keeps clear of the heads (and so of every face); false only when no place and no height does. */
export type CardPlace = Readonly<{ rectangle: Rectangle; clear: boolean }>;

const heightUnder = (top: number, x: Readonly<{ x: number; width: number }>, heads: readonly Rectangle[]): number => {
  const over = heads.filter((head) => head.x < x.x + x.width && head.x + head.width > x.x);
  return Math.min(Infinity, ...over.map((head) => head.y - HEAD_MARGIN - top));
};

// Centred, then at the right end, then at the left end of the room it has (the tallest HUD takes the left of a 16:9 frame).
function xsOf(aspect: AspectRatio, hud: boolean | undefined, width: number): number[] {
  const safe = SafeArea.for(aspect);
  const left = !aspect.vertical() && hud ? HudLayout.for(TALLEST_HUD, aspect).panel.x + HudLayout.for(TALLEST_HUD, aspect).panel.width + CARD_GAP : safe.x;
  const right = safe.x + safe.width - width;
  const centred = Math.max(left, Math.min(right, (aspect.width() - width) / 2));
  return [...new Set([centred, right, left])].filter((x) => x <= right);
}

/** Where the day card goes: below the HUD (9:16 with one) or at the safe top, aside from the heads, shrunk above them when it must. */
export function cardPlace(aspect: AspectRatio, card: GaugeMeasures['card'], around: GaugeSurroundings): CardPlace {
  const safe = SafeArea.for(aspect);
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  const top = aspect.vertical() && around.hud ? hud.y + hud.height + CARD_GAP : safe.y;
  const options = xsOf(aspect, around.hud, card.width).map((x) => {
    const height = Math.min(card.height, heightUnder(top, { x, width: card.width }, around.heads ?? []));
    return { rectangle: { x, y: top, width: card.width, height: Math.max(height, CARD_MIN_HEIGHT) }, clear: height >= CARD_MIN_HEIGHT };
  });
  return options.find((option) => option.clear) ?? options[0]!;
}
