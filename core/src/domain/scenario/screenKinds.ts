import type { SCREEN_KINDS, StoryScreen } from '../script/StoryScreens.ts';
import { messageContent, newsContent } from './cardItems.ts';
import { phoneContent } from './phoneItems.ts';
import type { Measures, ScreenContent } from './screenItems.ts';

type Kind = (typeof SCREEN_KINDS)[number];
type ScreenOf<K extends Kind> = Extract<StoryScreen, Readonly<{ kind: K }>>;
type Builder<K extends Kind> = (screen: ScreenOf<K>, measures: Measures) => ScreenContent;

// One builder per kind (a registry, not a switch).
const BUILDERS: { readonly [K in Kind]: Builder<K> } = { phone: phoneContent, message: messageContent, news: newsContent };

function build<K extends Kind>(screen: ScreenOf<K>, measures: Measures): ScreenContent {
  const builder: Builder<K> = BUILDERS[screen.kind];
  return builder(screen, measures);
}

/** What the screen of `screen.kind` draws, with its origin at the top left of its panel. */
export const cardItemsFor = (screen: StoryScreen, measures: Measures): ScreenContent => build(screen, measures);
