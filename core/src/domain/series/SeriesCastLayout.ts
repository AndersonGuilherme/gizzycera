import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { Font } from '../layout/Font.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { TextBlock } from '../lesson/TextBlock.ts';
import { Placement, type Spot } from '../scenario/Placement.ts';
import { Stance } from '../scenario/Stance.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { SeriesTitleScene } from './SeriesTitleScene.ts';

export type SeriesCastDrawing = Readonly<{
  name: TextBlock; question: TextBlock; emblem: Rectangle; panel: Rectangle; spots: readonly Spot[]; boxes: () => Boxes;
}>;

type Look = Readonly<{ name: Font; question: Font; emblem: number; height: number; xs: Readonly<Record<number, readonly number[]>> }>;

// The stage's limits per row: three side by side in 16:9, two in 9:16. The figures are a little smaller than the
// stage's, so the panel with the texts fits above their heads.
const HORIZONTAL: Look = {
  name: Font.of({ family: 'display', size: 84, lineHeight: 1.05, maximumLines: 2 }),
  question: Font.of({ family: 'text', size: 40, lineHeight: 1.25, maximumLines: 2 }),
  emblem: 104, height: 0.42, xs: { 1: [0.5], 2: [0.4, 0.6], 3: [0.28, 0.5, 0.72] },
};
const VERTICAL: Look = {
  name: Font.of({ family: 'display', size: 88, lineHeight: 1.05, maximumLines: 2 }),
  question: Font.of({ family: 'text', size: 42, lineHeight: 1.25, maximumLines: 3 }),
  emblem: 120, height: 0.27, xs: { 1: [0.5], 2: [0.3, 0.7] },
};
const PADDING = 24;
const GAP = 16;
const CLEARANCE = 24;
const WIDEST_PANEL = 1400;

function spotsOf(scene: SeriesTitleScene, aspect: AspectRatio, look: Look): Spot[] {
  const limit = aspect.vertical() ? 2 : 3;
  const ids = (scene.cast ?? []).slice(0, limit);
  const [width, height] = [aspect.width(), aspect.height()];
  return ids.map((character, index) => {
    const x = look.xs[ids.length]![index]! * width;
    return { character, x, y: Placement.groundOf(aspect), height: look.height * height, side: x <= width / 2 ? 1 : -1 };
  });
}

const headsTop = (spots: readonly Spot[], ground: number): number =>
  Math.min(ground, ...spots.map((spot) => Stance.standard().headBoxFor(spot).y)) - CLEARANCE;

type Stack = Readonly<{ name: TextBlock; question: TextBlock; emblem: Rectangle; panel: Rectangle }>;

// 16:9: the emblem beside the texts; 9:16: above them. Built with the panel at y 0 (x is final), then moved down.
function stackOf(scene: SeriesTitleScene, aspect: AspectRatio, look: Look): Stack {
  const safe = SafeArea.for(aspect);
  const wide = !aspect.vertical();
  const width = Math.min(safe.width, WIDEST_PANEL);
  const left = safe.x + (safe.width - width) / 2;
  const textX = left + PADDING + (wide ? look.emblem + GAP : 0);
  const textWidth = left + width - PADDING - textX;
  const top = wide ? PADDING : PADDING + look.emblem + GAP;
  const name = TextBlock.at('nome da série', { x: textX, y: top, width: textWidth }, { text: scene.name ?? '', font: look.name });
  const question = TextBlock.at('pergunta', { x: textX, y: name.bottom() + GAP, width: textWidth }, { text: scene.question, font: look.question });
  const height = question.bottom() + PADDING;
  const emblem = { x: wide ? left + PADDING : left + (width - look.emblem) / 2, y: wide ? (height - look.emblem) / 2 : PADDING, width: look.emblem, height: look.emblem };
  return { name, question, emblem, panel: { x: left, y: 0, width, height } };
}

const lower = (rectangle: Rectangle, dy: number): Rectangle => ({ ...rectangle, y: rectangle.y + dy });

/** The title card with the series cast: a panel with the emblem, name and question above the characters' heads. */
export class SeriesCastLayout {
  static for(scene: SeriesTitleScene, aspect: AspectRatio): SeriesCastDrawing {
    const look = aspect.vertical() ? VERTICAL : HORIZONTAL;
    const safe = SafeArea.for(aspect);
    const spots = spotsOf(scene, aspect, look);
    const stack = stackOf(scene, aspect, look);
    const room = headsTop(spots, Placement.groundOf(aspect)) - safe.y;
    const dy = safe.y + Math.max(0, (room - stack.panel.height) / 2);
    const [name, question] = [stack.name.movedDown(dy), stack.question.movedDown(dy)];
    const emblem = lower(stack.emblem, dy);
    const boxes = () => Boxes.of([Box.of('emblema', emblem), name.box(), question.box()]);
    return { name, question, emblem, panel: lower(stack.panel, dy), spots, boxes };
  }
}
