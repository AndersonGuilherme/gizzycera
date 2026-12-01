import type { FC } from 'react';
import type { TextItem } from '../../../domain/insert/documentMeasures.ts';
import type { Arrow, PageDrawing } from '../../../domain/insert/documentPage.ts';
import type { Rule } from '../../../domain/insert/documentTable.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import { characterUnits } from '../../../domain/layout/TextFit.ts';
import { HandWriting, handOf, PRINT } from './DocumentHands.tsx';

/** How much of each item shows (1: all of it) and how far its strike is drawn (1: across), by the item's page key. */
export type Shown = Readonly<{ text: (key: string) => number; strike: (key: string) => number }>;

// Nunito's mixed case is about half an em a letter: the strike stops about where the words do.
const LETTER_EM = 0.52;
const RULE_INK = '#5b4a36';
const ARROW_HEAD = 12;

// How wide a written line's words are, about (never wider than the item's area).
const wordsWidth = (item: TextItem, line: string): number => Math.min(item.area.width, characterUnits(line, 'text') * item.fit.size * LETTER_EM);

// One stroke through each written line of the item, as long as its words (drawn `share` of the way across).
const strikesOf = (item: TextItem, share: number): Rule[] =>
  item.fit.lines.map((line, index) => {
    const y = item.area.y + (index + 0.58) * item.fit.size * item.font.lineHeight();
    const width = wordsWidth(item, line) * share;
    return { x1: item.area.x - 4, y1: y + 3, x2: item.area.x - 4 + width + 8, y2: y - 3 };
  });

// The leaning letters reach a little past their area: the clip leaves them that much room.
const LEAN_ROOM = 16;

// The words revealed from the left of their own area as they are written: a clip, never an opacity (no fade, no flash).
// Written whole, the words are not clipped at all (the estimate of their width never cuts a letter off).
const clipOf = (item: TextItem, share: number): string | undefined => {
  if (share >= 1) return undefined;
  const { x, y, height } = item.area;
  const words = Math.max(...item.fit.lines.map((line) => wordsWidth(item, line)));
  const [left, top, bottom] = [x, y - LEAN_ROOM, y + height + LEAN_ROOM];
  const right = left + (words + 2 * LEAN_ROOM) * share;
  return `polygon(${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px)`;
};

const Written: FC<Readonly<{ item: TextItem; share: number }>> = ({ item, share }) => (
  <div data-written={share} style={{ position: 'absolute', inset: 0, clipPath: clipOf(item, share) }}>
    <HandWriting item={item} />
  </div>
);

const Strikes: FC<Readonly<{ items: readonly TextItem[]; shown: Shown; page: string }>> = ({ items, shown, page }) => (
  <svg style={{ position: 'absolute', inset: 0, overflow: 'visible' }} width="100%" height="100%">
    {items.filter((item) => item.struck).flatMap((item) => strikesOf(item, shown.strike(`${page}/${item.key}`)).map((rule, index) => (
      <line key={`${item.key}/${index}`} {...rule} stroke={handOf(item).ink} strokeWidth={Math.max(3, item.fit.size / 9)} strokeLinecap="round" />
    )))}
  </svg>
);

const Arrows: FC<Readonly<{ arrows: readonly Arrow[]; ink: string }>> = ({ arrows, ink }) => (
  <>{arrows.map(({ from, to }, index) => {
    const way = Math.sign(to.x - from.x);
    const head = `M${to.x - way * ARROW_HEAD} ${to.y - ARROW_HEAD / 1.6} L${to.x} ${to.y} L${to.x - way * ARROW_HEAD} ${to.y + ARROW_HEAD / 1.6}`;
    return <path key={index} d={`M${from.x} ${from.y + 4} Q ${(from.x + to.x) / 2} ${from.y - 14} ${to.x} ${to.y} ${head}`} stroke={ink} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  })}</>
);

// A blank cell: an empty place with a dashed line where the words would go (left empty on purpose).
const Blanks: FC<Readonly<{ blanks: readonly Rectangle[] }>> = ({ blanks }) => (
  <>{blanks.map((blank, index) => (
    <line key={index} x1={blank.x + 4} x2={blank.x + blank.width - 4} y1={blank.y + blank.height * 0.8} y2={blank.y + blank.height * 0.8} stroke={RULE_INK} strokeWidth={2} strokeDasharray="10 8" opacity={0.7} />
  ))}</>
);

/** A page's table rules, blank cells, margin arrows, words (in their hands, written on) and strikes. */
export const DocumentCells: FC<Readonly<{ page: PageDrawing; name: string; shown: Shown }>> = ({ page, name, shown }) => (
  <>
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible' }} width="100%" height="100%">
      {page.rules.map((rule, index) => <line key={index} {...rule} stroke={RULE_INK} strokeWidth={2} opacity={0.55} />)}
      <Blanks blanks={page.blanks} />
      <Arrows arrows={page.arrows} ink={PRINT.ink} />
    </svg>
    {page.items.map((item) => <Written key={item.key} item={item} share={shown.text(`${name}/${item.key}`)} />)}
    <Strikes items={page.items} shown={shown} page={name} />
  </>
);
