import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import type { ScenarioScene } from '../script/Scene.ts';
import type { SCREEN_KINDS, StoryScreen } from '../script/StoryScreens.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { HudLayout, TALLEST_HUD } from './HudLayout.ts';
import { Placement } from './Placement.ts';
import { measuresFor, shrinkingSteps, type Attempt } from './screenFit.ts';
import { cardItemsFor } from './screenKinds.ts';
import { fitsAll, HORIZONTAL, moved, VERTICAL, type Measures, type ScreenContent, type ScreenItem } from './screenItems.ts';
import { Stance } from './Stance.ts';

type Kind = (typeof SCREEN_KINDS)[number];
/** Everything a screen draws, in video pixels; `boxes()` is what the `check` sees (the device frame, which holds the texts). */
export type ScreenDrawing = Readonly<{ kind: Kind; panel: Rectangle; inset: number; items: readonly ScreenItem[]; boxes: () => Boxes }>;
/** `hud`: the scene has a HUD. `ceiling`: the top of the highest head (9:16 only), which the panel must stay above. */
export type ScreenOptions = Readonly<{ hud?: boolean; ceiling?: number }>;

// `bounded`: the zone's bottom is a limit the screen must keep to (above the heads); otherwise it only places the panel.
type Zone = Readonly<{ top: number; bottom: number; bounded: boolean }>;
type Drawn = Readonly<{ content: ScreenContent; items: readonly ScreenItem[]; panel: Rectangle }>;

// The caption starts at y 898 (16:9) and 1330 (9:16): the panel stops a little above it, and above the heads.
const CAPTION_TOP = { horizontal: 880, vertical: 1300 } as const;
const BELOW_HUD = 24;
// The standard head box leaves out what rises above a head (a bun, a hat): the panel keeps this far above it.
const ABOVE_HEADS = 80;
const KIND_NAMES: Readonly<Record<Kind, string>> = { phone: 'telefone', message: 'mensagem', news: 'notícia' };
const NAME_CHARACTERS = 20;

function zoneOf(aspect: AspectRatio, options: ScreenOptions): Zone {
  const safe = SafeArea.for(aspect);
  if (!aspect.vertical()) return { top: safe.y, bottom: CAPTION_TOP.horizontal, bounded: false };
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  const bottom = Math.min(CAPTION_TOP.vertical, (options.ceiling ?? Infinity) - ABOVE_HEADS);
  return { top: options.hud ? hud.y + hud.height + BELOW_HUD : safe.y, bottom, bounded: options.ceiling !== undefined };
}

function panelOf(screen: StoryScreen, height: number, where: Readonly<{ aspect: AspectRatio; zone: Zone }>): Rectangle {
  const { aspect, zone } = where;
  const safe = SafeArea.for(aspect);
  const { width } = aspect.vertical() ? VERTICAL : HORIZONTAL;
  if (aspect.vertical()) return { x: (aspect.width() - width) / 2, y: zone.top, width, height };
  const x = screen.side === 'left' ? safe.x : safe.x + safe.width - width;
  return { x, y: zone.top + Math.max(0, (zone.bottom - zone.top - height) / 2), width, height };
}

function drawn(attempt: Attempt, aspect: AspectRatio, zone: Zone): Drawn {
  const room = zone.bottom - zone.top;
  const measures: Measures = { ...attempt.measures, minimum: zone.bounded ? 0 : Math.max(0, Math.min(attempt.measures.minimum, room)) };
  const content = cardItemsFor(attempt.screen, measures);
  const panel = panelOf(attempt.screen, content.height, { aspect, zone });
  return { content, panel, items: moved(content.items, panel.x, panel.y) };
}

const clear = (each: Drawn, zone: Zone): boolean => fitsAll(each.items) && !(zone.bounded && each.content.height > zone.bottom - zone.top);

// The first way to draw it that fits and clears the heads (9:16 with characters); the smallest one when none does.
function chosen(screen: StoryScreen, aspect: AspectRatio, options: ScreenOptions): Readonly<{ each: Drawn; zone: Zone }> {
  const zone = zoneOf(aspect, options);
  const measures = measuresFor(screen, aspect.vertical() ? VERTICAL : HORIZONTAL);
  const steps = zone.bounded ? shrinkingSteps(screen, measures) : shrinkingSteps(screen, measures).slice(0, 1);
  const all = steps.map((step) => drawn(step, aspect, zone));
  return { each: all.find((each) => clear(each, zone)) ?? all.at(-1)!, zone };
}

// What the message says when the screen does not fit: which text overflows, or that there is no room above the heads.
function problemOf(each: Drawn, zone: Zone): string {
  const overflowing = each.items.find((item) => item.text && !item.text.fit.fits);
  if (overflowing?.text) return `: texto "${overflowing.text.fit.lines.join(' ').slice(0, NAME_CHARACTERS)}"`;
  return zone.bounded && each.content.height > zone.bottom - zone.top ? ': sem espaço acima das cabeças' : '';
}

export class ScreenLayout {
  static for(screen: StoryScreen, aspect: AspectRatio, options: ScreenOptions = {}): ScreenDrawing {
    const { each, zone } = chosen(screen, aspect, options);
    const label = `tela (${KIND_NAMES[screen.kind]}${problemOf(each, zone)})`;
    const frame = Box.fitted(label, each.panel, { fits: clear(each, zone) });
    return { kind: screen.kind, panel: each.panel, inset: each.content.inset, items: each.items, boxes: () => Boxes.of([frame]) };
  }
}

/** What a scene's screen keeps clear of: its HUD and, in 9:16, the heads of its characters. */
export function screenOptionsOf(scene: ScenarioScene, aspect: AspectRatio): ScreenOptions {
  const hud = scene.hud !== undefined;
  if (!aspect.vertical() || scene.characters.length === 0) return { hud };
  const heads = Placement.for(scene.characters, aspect, scene.together).map((spot) => Stance.standard().headBoxFor(spot).y);
  return { hud, ceiling: Math.min(...heads) };
}

/** The boxes of the scene's screen (none without one). */
export function screenBoxes(scene: ScenarioScene, aspect: AspectRatio): Boxes {
  if (!scene.screen) return Boxes.empty();
  return ScreenLayout.for(scene.screen, aspect, screenOptionsOf(scene, aspect)).boxes();
}
