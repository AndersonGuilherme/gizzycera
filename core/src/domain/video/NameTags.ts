import type { Box } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextBlock } from '../lesson/TextBlock.ts';
import type { Spot } from '../scenario/Placement.ts';

/** A presenter of the lesson: its cast id and the name its tag shows. */
export type Presenter = Readonly<{ id: string; name: string }>;
/** The name under a presenter; `speaking` marks the one whose line is on screen. */
export type NameTag = Readonly<{ id: string; block: TextBlock; speaking: boolean }>;

// The motor's name tag: the name in small bold letters right under the feet, centered on the presenter.
const TAG_FONT = Font.of({ family: 'text', size: 20, lineHeight: 1.2, maximumLines: 1 });
const TAG_WIDTH = 160;
const BELOW_FEET = 2;

const clamped = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** The name tags of the presenters on their spots, kept inside `area` (the safe area). */
export class NameTags {
  static for(presenters: readonly Presenter[], spots: readonly Spot[], context: Readonly<{ area: Box; speaker?: string }>): NameTag[] {
    const { area, speaker } = context;
    return spots.flatMap((spot) => {
      const presenter = presenters.find((candidate) => candidate.id === spot.character);
      if (!presenter) return [];
      const x = clamped(spot.x - TAG_WIDTH / 2, area.x, area.x + area.width - TAG_WIDTH);
      const block = TextBlock.at(`nome de ${presenter.id}`, { x, y: spot.y + BELOW_FEET, width: TAG_WIDTH }, { text: presenter.name, font: TAG_FONT });
      return [{ id: presenter.id, block, speaking: presenter.id === speaker }];
    });
  }
}
