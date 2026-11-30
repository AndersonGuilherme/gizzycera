import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import type { ScenarioScene } from '../script/Scene.ts';
import { SCREEN_KINDS, type StoryScreen } from '../script/StoryScreens.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { cardItemsFor } from './screenKinds.ts';
import { fitsAll, HORIZONTAL, moved, VERTICAL, type ScreenItem } from './screenItems.ts';
import { HudLayout, TALLEST_HUD } from './HudLayout.ts';

/** Everything a screen draws, in video pixels; `boxes()` is what the `check` sees (the device frame, which holds the texts). */
export type ScreenDrawing = Readonly<{ kind: (typeof SCREEN_KINDS)[number]; panel: Rectangle; inset: number; items: readonly ScreenItem[]; boxes: () => Boxes }>;
export type ScreenOptions = Readonly<{ hud?: boolean }>;

type Zone = Readonly<{ top: number; bottom: number }>;

// The caption starts at y 898 (16:9) and 1330 (9:16): the panel stops a little above it.
const CAPTION_TOP = { horizontal: 880, vertical: 1300 } as const;
const BELOW_HUD = 24;
const KIND_NAMES: Readonly<Record<(typeof SCREEN_KINDS)[number], string>> = { phone: 'telefone', message: 'mensagem', news: 'notícia' };

// 16:9: centred between the top of the safe area and the caption. 9:16: from the top of the safe area, or under the tallest HUD.
function zoneOf(aspect: AspectRatio, options: ScreenOptions): Zone {
  const safe = SafeArea.for(aspect);
  if (!aspect.vertical()) return { top: safe.y, bottom: CAPTION_TOP.horizontal };
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  return { top: options.hud ? hud.y + hud.height + BELOW_HUD : safe.y, bottom: CAPTION_TOP.vertical };
}

function panelOf(screen: StoryScreen, height: number, where: Readonly<{ aspect: AspectRatio; zone: Zone }>): Rectangle {
  const { aspect, zone } = where;
  const safe = SafeArea.for(aspect);
  const { width } = aspect.vertical() ? VERTICAL : HORIZONTAL;
  if (aspect.vertical()) return { x: (aspect.width() - width) / 2, y: zone.top, width, height };
  const x = screen.side === 'left' ? safe.x : safe.x + safe.width - width;
  return { x, y: zone.top + Math.max(0, (zone.bottom - zone.top - height) / 2), width, height };
}

export class ScreenLayout {
  static for(screen: StoryScreen, aspect: AspectRatio, options: ScreenOptions = {}): ScreenDrawing {
    const content = cardItemsFor(screen, aspect.vertical() ? VERTICAL : HORIZONTAL);
    const panel = panelOf(screen, content.height, { aspect, zone: zoneOf(aspect, options) });
    const items = moved(content.items, panel.x, panel.y);
    const frame = Box.fitted(`tela (${KIND_NAMES[screen.kind]})`, panel, { fits: fitsAll(items) });
    return { kind: screen.kind, panel, inset: content.inset, items, boxes: () => Boxes.of([frame]) };
  }
}

/** The boxes of the scene's screen (none without one). */
export function screenBoxes(scene: ScenarioScene, aspect: AspectRatio): Boxes {
  if (!scene.screen) return Boxes.empty();
  return ScreenLayout.for(scene.screen, aspect, { hud: scene.hud !== undefined }).boxes();
}
