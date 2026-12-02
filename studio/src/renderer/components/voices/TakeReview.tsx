import type { TakeUnderReview } from '../../media/takeReview.ts';
import { useTranslate } from '../../i18n.ts';

/** What the review of a take does: keep it as the line's voice, record again, or throw it away. */
export type ReviewActions = Readonly<{ approve: (review: TakeUnderReview) => void; again: (lineId: string) => void; drop: () => void }>;

/** The take just recorded: listen to it, then "Aprovar" (it becomes the line's voice) or "Gravar de novo". */
export function TakeReview({ review, actions, busy }: Readonly<{ review: TakeUnderReview; actions: ReviewActions; busy: boolean }>) {
  const translate = useTranslate();
  const { lineId } = review;
  return (
    <div className="voice-buttons take-review" data-testid={`take-review-${lineId}`}>
      <span className="small">{translate('ux.take.listen')}</span>
      <audio controls autoPlay src={review.url} data-testid={`take-audio-${lineId}`} />
      <button type="button" className="chalk-button small primary" data-testid={`voice-approve-${lineId}`} disabled={busy} onClick={() => actions.approve(review)}>{translate('ux.take.approve')}</button>
      <button type="button" className="chalk-button small" data-testid={`voice-again-${lineId}`} disabled={busy} onClick={() => actions.again(lineId)}>{translate('voices.recordAgain')}</button>
      <button type="button" className="chalk-button small quiet" data-testid={`voice-drop-${lineId}`} disabled={busy} onClick={actions.drop}>{translate('ux.take.drop')}</button>
    </div>
  );
}
