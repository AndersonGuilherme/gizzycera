import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { Font } from '../layout/Font.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { LessonStage } from '../lesson/LessonStage.ts';
import { TextBlock } from '../lesson/TextBlock.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { SeriesCastLayout } from './SeriesCastLayout.ts';
import type { SeriesTitleScene } from './SeriesTitleScene.ts';
import type { Spot } from '../scenario/Placement.ts';

type Fonts = Readonly<{ name: Font; question: Font }>;
/** `panel` and `spots` only come with a background (the card with the cast). */
export type SeriesTitleDrawing = Readonly<{ name: TextBlock; question: TextBlock; emblem: Rectangle; boxes: () => Boxes; panel?: Rectangle; spots?: readonly Spot[] }>;

const HORIZONTAL: Fonts = {
  name: Font.of({ family: 'display', size: 120, lineHeight: 1.05, maximumLines: 2 }),
  question: Font.of({ family: 'text', size: 52, lineHeight: 1.25, maximumLines: 3 }),
};
const VERTICAL: Fonts = {
  name: Font.of({ family: 'display', size: 104, lineHeight: 1.05, maximumLines: 2 }),
  question: Font.of({ family: 'text', size: 48, lineHeight: 1.25, maximumLines: 3 }),
};
const EMBLEM = 160;
const GAP = 44;
const WIDEST_TEXT = 1400;

// Centred in the safe area; in 9:16 only down to where the lesson captions start, so the card is clear of them in any format.
function areaOf(aspect: AspectRatio): Readonly<{ y: number; height: number }> {
  const safe = SafeArea.for(aspect);
  if (!aspect.vertical()) return safe;
  const content = LessonStage.for(aspect).content();
  return { y: safe.y, height: content.y + content.height - safe.y };
}

/** The title card: the emblem, the series name and the question, stacked and centred inside the safe area. */
export class SeriesTitleLayout {
  static for(scene: SeriesTitleScene, aspect: AspectRatio): SeriesTitleDrawing {
    if (scene.background) return SeriesCastLayout.for(scene, aspect);
    const safe = SafeArea.for(aspect);
    const fonts = aspect.vertical() ? VERTICAL : HORIZONTAL;
    const width = Math.min(safe.width, WIDEST_TEXT);
    const x = safe.x + (safe.width - width) / 2;
    const at = (y: number) => ({ x, y, width });
    const name = TextBlock.at('nome da série', at(EMBLEM + GAP), { text: scene.name ?? '', font: fonts.name });
    const question = TextBlock.at('pergunta', at(name.bottom() + GAP), { text: scene.question, font: fonts.question });
    const area = areaOf(aspect);
    const offset = area.y + Math.max(0, (area.height - question.bottom()) / 2);
    const emblem = { x: safe.x + (safe.width - EMBLEM) / 2, y: offset, width: EMBLEM, height: EMBLEM };
    const placed = [name.movedDown(offset), question.movedDown(offset)] as const;
    const boxes = () => Boxes.of([Box.of('emblema', emblem), ...placed.map((block) => block.box())]);
    return { name: placed[0], question: placed[1], emblem, boxes };
  }
}
