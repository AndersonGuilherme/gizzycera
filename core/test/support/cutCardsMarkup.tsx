import { renderToStaticMarkup } from 'react-dom/server';
import { CutCardAt } from '../../src/presentation/remotion/CutCards.tsx';
import { videoPlan } from '../../src/presentation/remotion/videoPlan.ts';
import type { VideoProps } from '../../src/domain/timeline/VideoProps.ts';

/** The cut cards drawn at a video frame (the component's body: Remotion's frame hook has no composition in node), as static markup. */
export const cutCardsMarkup = (props: VideoProps, videoFrame: number): string =>
  renderToStaticMarkup(<CutCardAt plan={videoPlan(props)} frame={videoFrame} />);
