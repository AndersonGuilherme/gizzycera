import type { MessageScreen, NewsScreen, PhoneScreen, SCREEN_KINDS, StoryScreen } from '../script/StoryScreens.ts';
import { messageContent, newsContent } from './cardItems.ts';
import { phoneContent } from './phoneItems.ts';
import type { Measures, ScreenContent } from './screenItems.ts';

type Kind = (typeof SCREEN_KINDS)[number];
type Builders = Readonly<{ phone: (screen: PhoneScreen, m: Measures) => ScreenContent; message: (screen: MessageScreen, m: Measures) => ScreenContent; news: (screen: NewsScreen, m: Measures) => ScreenContent }>;

// One builder per kind (a registry, not a switch).
const BUILDERS: Builders = { phone: phoneContent, message: messageContent, news: newsContent };

/** What the screen of `screen.kind` draws, with its origin at the top left of its panel. */
export function cardItemsFor(screen: StoryScreen, measures: Measures): ScreenContent {
  const build = BUILDERS[screen.kind satisfies Kind] as (screen: StoryScreen, m: Measures) => ScreenContent;
  return build(screen, measures);
}
