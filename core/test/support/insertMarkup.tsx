import { renderToStaticMarkup } from 'react-dom/server';
import type { InsertOnScreen } from '../../src/domain/insert/insertTrack.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { InsertView } from '../../src/presentation/scenes/insert/InsertView.tsx';

/** An insert on screen drawn at a timeline frame, as static markup. */
export const insertMarkup = (onScreen: InsertOnScreen, aspect: string, frame: number): string =>
  renderToStaticMarkup(<InsertView onScreen={onScreen} aspect={AspectRatio.of(aspect)} frame={frame} />);
