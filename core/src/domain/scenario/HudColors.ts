import type { Hud } from '../script/SceneElements.ts';
import { HexColor } from '../values/HexColor.ts';

// The default look: a dark parchment panel with cream letters and a green bar, like a chronicle's status line.
const DEFAULT = { text: '#f6e7c8', label: '#d8c39b', fill: '#8fcf6a', fillStart: '#5fae4a' } as const;
// The bar label is the text color a little darker; the bar gradient starts from the accent darker.
const LABEL_SHADE = 0.12;
const FILL_SHADE = 0.25;

/** The colors of a HUD: `text` and `label` from its `color`, the bar `fillStart` → `fill` gradient from its `accent`. */
export type HudPalette = Readonly<{ text: string; label: string; fill: string; fillStart: string }>;

function textColors(color: string | undefined): Pick<HudPalette, 'text' | 'label'> {
  if (color === undefined) return DEFAULT;
  const hex = HexColor.of(color);
  return { text: hex.css(), label: hex.darkened(LABEL_SHADE).css() };
}

function barColors(accent: string | undefined): Pick<HudPalette, 'fill' | 'fillStart'> {
  if (accent === undefined) return DEFAULT;
  const hex = HexColor.of(accent);
  return { fill: hex.css(), fillStart: hex.darkened(FILL_SHADE).css() };
}

export class HudColors {
  static of(hud: Hud): HudPalette {
    return { ...textColors(hud.color), ...barColors(hud.accent) };
  }
}
