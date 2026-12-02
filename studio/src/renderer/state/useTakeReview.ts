import { useEffect, useRef, useState } from 'react';
import type { TakeUnderReview } from '../media/takeReview.ts';

/**
 * The take waiting for "Aprovar" or "Gravar de novo": kept in the window only (nothing is saved before it is
 * approved), its sound playable from a blob URL that is let go when the take is answered or the screen goes away.
 */
export function useTakeReview() {
  const [review, setReview] = useState<TakeUnderReview | null>(null);
  const shown = useRef<TakeUnderReview | null>(null);
  useEffect(() => void (shown.current = review), [review]);
  useEffect(() => () => void (shown.current && URL.revokeObjectURL(shown.current.url)), []);
  const keep = (lineId: string, wav: Uint8Array) => setReview({ lineId, wav, url: URL.createObjectURL(new Blob([wav.slice()], { type: 'audio/wav' })) });
  const clear = () => setReview((current) => (current && URL.revokeObjectURL(current.url), null));
  return { review, keep, clear };
}
