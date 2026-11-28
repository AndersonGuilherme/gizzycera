import type { AspectRatio } from '../values/AspectRatio.ts';
import { BackdropLayout } from './BackdropLayout.ts';
import { HudLayout, TALLEST_HUD } from './HudLayout.ts';
import { Placement } from './Placement.ts';

export type Disc = Readonly<{ x: number; y: number; radius: number }>;

// At the right edge, beside the characters' stage and the HUD (top left), high in the sky; `x` of the width in 9:16 and 16:9.
const MOON = { x: { vertical: 0.9, horizontal: 0.94 }, groundShare: 0.3, radius: 80 } as const;
// Room between the panel (or the characters' heads) and the moon, in units (1/1000 of the shorter side).
const CLEARANCE = 40;
const HEAD_CLEARANCE = 20;

/** Where the sky bodies of a vector background go, in video pixels. */
export class SkyLayout {
  /**
   * The moon: at the right edge, high in the sky; pushed below the HUD panel when the panel would cover it and raised
   * above the characters' stage when it would sit behind a head (night scenes: graveyard, night-sky, city-night).
   */
  static moon(aspect: AspectRatio): Disc {
    const unit = Math.min(aspect.width(), aspect.height()) / 1000;
    const [x, radius] = [aspect.width() * (aspect.vertical() ? MOON.x.vertical : MOON.x.horizontal), MOON.radius * unit];
    const { panel } = HudLayout.for(TALLEST_HUD, aspect);
    const below = panel.y + panel.height + (CLEARANCE * unit) + radius;
    const preferred = Placement.groundOf(aspect) * MOON.groundShare;
    const y = x - radius < panel.x + panel.width ? Math.max(preferred, below) : preferred;
    const { stage } = BackdropLayout.for(aspect);
    if (x - radius >= stage.x + stage.width) return { x, y, radius };
    return { x, y: Math.min(y, stage.y - HEAD_CLEARANCE * unit - radius), radius };
  }
}
