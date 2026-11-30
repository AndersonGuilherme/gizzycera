import type { FC } from 'react';
import { Motion } from '../../../domain/lesson/Motion.ts';
import { ScreenLayout, type ScreenOptions } from '../../../domain/scenario/ScreenLayout.ts';
import type { StoryScreen } from '../../../domain/script/StoryScreens.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { MessageCard } from './screens/MessageCard.tsx';
import { NewsCard } from './screens/NewsCard.tsx';
import { PhoneScreen } from './screens/PhoneScreen.tsx';
import type { ScreenProps } from './screens/ScreenParts.tsx';

const SLIDE_PIXELS = 30;
const SLIDE_FRAMES = 9;

// One drawing per kind (a registry, not a switch).
const VIEWS: Readonly<Record<StoryScreen['kind'], FC<ScreenProps>>> = { phone: PhoneScreen, message: MessageCard, news: NewsCard };

type ScreenViewProps = Readonly<{ screen: StoryScreen; aspect: AspectRatio; frame: number; options?: ScreenOptions }>;

/** The screen of the scene, on the glass (the camera does not move it): it slides up 30 px over 9 frames, never fading. */
export const ScreenView: FC<ScreenViewProps> = ({ screen, aspect, frame, options }) => {
  const drawing = ScreenLayout.for(screen, aspect, options);
  const View = VIEWS[screen.kind];
  const slide = (1 - Motion.easeInOutCubic(Motion.ramp(frame, [0, SLIDE_FRAMES]))) * SLIDE_PIXELS;
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateY(${slide}px)` }}>
      <View drawing={drawing} />
    </div>
  );
};
