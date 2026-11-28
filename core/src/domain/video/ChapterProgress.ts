import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextBlock } from '../lesson/TextBlock.ts';

export type ProgressState = 'done' | 'current' | 'next';
/** One chapter in the progress: its bar and, when every name fits its bar, its name under it. */
export type ProgressPart = Readonly<{ bar: Rectangle; state: ProgressState; label?: TextBlock }>;

// The motor's chapter bar: 8 px bars 10 px apart, each chapter name in small capitals 6 px under its bar.
const BAR_HEIGHT = 8;
const GAP = 10;
const LABEL_GAP = 6;
const LABEL_FONT = Font.of({ family: 'display', size: 18, lineHeight: 1.2, maximumLines: 1 });
// A name shrunk below this share of its size no longer reads: then no name shows, only the bars.
const SMALLEST_LABEL = 0.8;
const STATES: Readonly<Record<string, ProgressState>> = { '-1': 'done', '0': 'current', '1': 'next' };

const readable = (label: TextBlock): boolean => label.fit.fits && label.fit.size >= LABEL_FONT.baseSize() * SMALLEST_LABEL;

/** The chapters of a lesson as a row of bars: the ones done, the current one and the ones to come. */
export class ChapterProgress {
  /** Everything the progress takes in height: the bar and its name under it. */
  static height(): number {
    return BAR_HEIGHT + LABEL_GAP + LABEL_FONT.maximumHeight();
  }

  /** `current` counts from 1; `area` is where the row goes (its top and width). */
  static for(chapters: readonly string[], current: number, area: Omit<Rectangle, 'height'>): ProgressPart[] {
    const width = (area.width - GAP * (chapters.length - 1)) / chapters.length;
    const bars = chapters.map((_name, index) => ({ x: area.x + index * (width + GAP), y: area.y, width, height: BAR_HEIGHT }));
    const labels = chapters.map((name, index) =>
      TextBlock.at(`progresso (${name})`, { x: bars[index]!.x, y: area.y + BAR_HEIGHT + LABEL_GAP, width }, { text: name.toUpperCase(), font: LABEL_FONT }));
    const named = labels.every(readable);
    return bars.map((bar, index) => ({ bar, state: STATES[String(Math.sign(index + 1 - current))]!, ...(named ? { label: labels[index]! } : {}) }));
  }
}
