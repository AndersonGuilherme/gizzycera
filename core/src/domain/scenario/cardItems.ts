import type { MessageScreen, NewsScreen } from '../script/StoryScreens.ts';
import { bottomOf, lowest, shapeItem, textItem, type Measures, type ScreenContent, type ScreenItem } from './screenItems.ts';

const CARD_PADDING = 28;
// The round badge is this many sender-font sizes wide; the sender's name starts this many after the card's padding.
const BADGE_SIZE = 1.2;
const NAME_INDENT = 1.6;

/** The message card: the sender's name over a round badge's line, then the text. */
export function messageContent(screen: MessageScreen, measures: Measures): ScreenContent {
  const width = measures.width - 2 * CARD_PADDING;
  const at = { x: CARD_PADDING, width, padding: 0 };
  const sender = textItem('sender', screen.from, { ...at, y: CARD_PADDING, font: measures.small, x: CARD_PADDING + measures.small.baseSize() * NAME_INDENT, width: width - measures.small.baseSize() * NAME_INDENT });
  const badge = shapeItem('badge', { x: CARD_PADDING, y: CARD_PADDING, width: measures.small.baseSize() * BADGE_SIZE, height: measures.small.baseSize() * BADGE_SIZE });
  const text = textItem('message', screen.text, { ...at, y: bottomOf(sender.rectangle) + measures.gap * 2, font: measures.body });
  return { items: [badge, sender, text], height: lowest([text]) + CARD_PADDING, inset: 0 };
}

/** The news card: a strip with the source, then the headline. */
export function newsContent(screen: NewsScreen, measures: Measures): ScreenContent {
  const strip = textItem('source', screen.source, { x: 0, y: 0, width: measures.width, font: measures.small, padding: measures.padding });
  const headline = textItem('headline', screen.headline, { x: 0, y: bottomOf(strip.rectangle), width: measures.width, font: measures.headline, padding: CARD_PADDING });
  const items: ScreenItem[] = [strip, headline];
  return { items, height: lowest(items), inset: 0 };
}
