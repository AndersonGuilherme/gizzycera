import { IDEA_LIMITS } from '../../../shared/projects.ts';
import { durationText } from '../../format.ts';
import { useTranslate } from '../../i18n.ts';
import { minutesOf, secondsOfMinutes } from '../../idea/duration.ts';

// The usual lengths, one click each: a short, a minute, a short lesson, and longer episodes.
const PRESETS = [30, 60, 120, 300, 600, 1200] as const;

type Props = Readonly<{ seconds: number; onChange: (seconds: number) => void; invalid: boolean }>;

/** The target duration, typed freely in minutes (decimals allowed), with a few common lengths. */
export function DurationField({ seconds, onChange, invalid }: Props) {
  const translate = useTranslate();
  return (
    <div className="field">
      <span className="field-label">{translate('idea.duration')}</span>
      <div className="row">
        <input type="number" className={`chalk-input seconds${invalid ? ' invalid' : ''}`} min={0.5} step={0.5} value={Number.isNaN(seconds) ? '' : minutesOf(seconds)} data-testid="idea-minutes" onChange={(event) => onChange(secondsOfMinutes(event.target.valueAsNumber))} aria-invalid={invalid || undefined} />
        <span className="muted">{translate('ux.minutes')}</span>
        {PRESETS.map((preset) => <button key={preset} type="button" className={`chip-button${seconds === preset ? ' on' : ''}`} onClick={() => onChange(preset)}>{durationText(preset, translate)}</button>)}
      </div>
      <span className={invalid ? 'field-hint warning-text' : 'field-hint'}>{translate('ux.durationHint', { max: IDEA_LIMITS.seconds.max / 3600 })}</span>
    </div>
  );
}
