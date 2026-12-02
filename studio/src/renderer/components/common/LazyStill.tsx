import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { DrawingBoundary } from '../cast/DrawingBoundary.tsx';

type Props = Readonly<{ width: number; height: number; look: string; children: ReactNode }>;

// Drawn once it scrolls into view (a carousel holds dozens of drawings); a drawing that breaks leaves the empty frame.
function useSeen(): [RefObject<HTMLDivElement>, boolean] {
  const frame = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !frame.current) return;
    const watcher = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true), { rootMargin: '200px' });
    watcher.observe(frame.current);
    return () => watcher.disconnect();
  }, [seen]);
  return [frame, seen];
}

/** A still drawing (a background, a face) of a fixed size, drawn only when it comes into view. */
export function LazyStill({ width, height, look, children }: Props) {
  const [frame, seen] = useSeen();
  return (
    <div ref={frame} className="lazy-still" style={{ width, height }}>
      {seen && <DrawingBoundary look={look} fallback={null}>{children}</DrawingBoundary>}
    </div>
  );
}
