import type { VoiceLine } from '../../../shared/voices.ts';
import { useTranslate } from '../../i18n.ts';
import type { TakeUnderReview } from '../../media/takeReview.ts';
import { ReadingCard, type LineHow } from './ReadingCard.tsx';
import { TakeReview, type ReviewActions } from './TakeReview.tsx';

/** What a line's buttons do; `stop` ends the take and keeps it for review (nothing is saved before "Aprovar"). */
export type LineActions = ReviewActions & Readonly<{
  regenerate: (lineId: string) => void;
  record: (lineId: string) => void;
  stop: (lineId: string) => Promise<void>;
  discard: () => void;
  unrecord: (lineId: string) => void;
}>;
type Props = Readonly<{ line: VoiceLine; busy: boolean; recording: string | null; review: TakeUnderReview | null; how: LineHow; actions: LineActions }>;

function Recording({ line, actions }: Readonly<{ line: VoiceLine; actions: LineActions }>) {
  const translate = useTranslate();
  return (
    <div className="voice-buttons recording" data-testid={`recording-${line.lineId}`}>
      <span className="rec-dot" aria-hidden="true" />{translate('voices.recordingNow')}
      <button type="button" className="chalk-button small primary" data-testid={`voice-stop-${line.lineId}`} onClick={() => void actions.stop(line.lineId)}>{translate('ux.take.stop')}</button>
      <button type="button" className="chalk-button small quiet" onClick={actions.discard}>{translate('common.cancel')}</button>
    </div>
  );
}

// The line's buttons when nothing of it is being recorded or reviewed (off while any job, take or review runs).
function Idle({ line, idle, actions }: Readonly<{ line: VoiceLine; idle: boolean; actions: LineActions }>) {
  const translate = useTranslate();
  return (
    <div className="voice-buttons">
      <button type="button" className="chalk-button small" data-testid={`voice-regenerate-${line.lineId}`} disabled={!idle} onClick={() => actions.regenerate(line.lineId)}>{translate(line.audio ? 'voices.regenerate' : 'voices.generate')}</button>
      <button type="button" className="chalk-button small" data-testid={`voice-record-${line.lineId}`} disabled={!idle} onClick={() => actions.record(line.lineId)}>{translate(line.recorded ? 'voices.recordAgain' : 'voices.record')}</button>
      {line.recorded && <button type="button" className="chalk-button small quiet" data-testid={`voice-unrecord-${line.lineId}`} disabled={!idle} onClick={() => actions.unrecord(line.lineId)}>{translate('voices.unrecord')}</button>}
    </div>
  );
}

function Buttons({ line, busy, recording, review, actions }: Omit<Props, 'how'>) {
  if (recording === line.lineId) return <Recording line={line} actions={actions} />;
  if (review?.lineId === line.lineId) return <TakeReview review={review} actions={actions} busy={busy} />;
  return <Idle line={line} idle={!busy && recording === null && review === null} actions={actions} />;
}

const readingOf = ({ line, recording, review }: Props) => recording === line.lineId || review?.lineId === line.lineId;

/** One line: who says it and what, its state, its audio, its buttons, and while it is recorded what to read and how. */
export function VoiceRow(props: Props) {
  const translate = useTranslate();
  const { line, how } = props;
  const reading = readingOf(props);
  return (
    <li className={`voice-row state-${line.state}${reading ? ' reading' : ''}`} data-testid={`voice-${line.lineId}`} data-state={line.state}>
      <span className="voice-number">{line.number}</span>
      <div className="voice-text">
        <p><b>{line.speakerName}</b> {line.text}</p>
        <div className="scene-badges">
          <span className={`badge state-${line.state}`} data-testid={`voice-state-${line.lineId}`}>{translate(`voices.state.${line.state}`)}</span>
          {line.recorded && <span className="badge ok" data-testid={`voice-own-${line.lineId}`}>{translate('voices.ownTake')}</span>}
        </div>
      </div>
      {line.audio ? <audio controls preload="none" src={line.audio} data-testid={`voice-audio-${line.lineId}`} /> : <span className="muted small">{translate('voices.noAudio')}</span>}
      <Buttons {...props} />
      {reading && <ReadingCard line={line} how={how} />}
    </li>
  );
}
