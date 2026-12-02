import { useRef, type ReactNode } from 'react';
import { useTranslate } from '../../i18n.ts';

type Props = Readonly<{ label: string; testId: string; children: ReactNode }>;

/** A row of cards that scrolls sideways (3 or 4 in view), with buttons to the previous and next ones. */
export function Carousel({ label, testId, children }: Props) {
  const translate = useTranslate();
  const track = useRef<HTMLDivElement>(null);
  const move = (direction: 1 | -1) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.75, behavior: 'smooth' });
  return (
    <div className="carousel" data-testid={testId}>
      <button type="button" className="carousel-arrow" aria-label={translate('ux.carousel.previous')} onClick={() => move(-1)}>‹</button>
      <div ref={track} className="carousel-track" role="group" aria-label={label}>{children}</div>
      <button type="button" className="carousel-arrow" aria-label={translate('ux.carousel.next')} onClick={() => move(1)}>›</button>
    </div>
  );
}
