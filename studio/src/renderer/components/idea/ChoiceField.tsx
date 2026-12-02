import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import { OTHER, choiceOf, valueOf } from '../../idea/choiceField.ts';
import { TextField } from '../common/TextField.tsx';

type Props = Readonly<{
  label: string;
  value: string;
  /** Each option's text (the value the idea gets when it is chosen). */
  labels: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
  testId: string;
  invalid: boolean;
  placeholder: string;
}>;

/** A list to choose from, with "Outro…" that opens a box to write the person's own text. */
export function ChoiceField({ label, value, labels, onChange, testId, invalid, placeholder }: Props) {
  const translate = useTranslate();
  const [otherOpen, setOtherOpen] = useState(() => choiceOf(value, labels, false).choice === OTHER);
  const { choice, other } = choiceOf(value, labels, otherOpen);
  const pick = (next: string) => (setOtherOpen(next === OTHER), onChange(next === OTHER ? '' : valueOf(next, '', labels)));
  return (
    <div className="choice-field">
      <label className="field">
        <span className="field-label">{label}</span>
        <select className={`chalk-input${invalid && choice !== OTHER ? ' invalid' : ''}`} data-testid={testId} value={choice} onChange={(event) => pick(event.target.value)}>
          <option value="" disabled>{translate('ux.choose')}</option>
          {Object.entries(labels).map(([option, text]) => <option key={option} value={option}>{text}</option>)}
          <option value={OTHER}>{translate('ux.other')}</option>
        </select>
      </label>
      {choice === OTHER && <TextField label={translate('ux.otherText', { field: label.toLowerCase() })} value={other} onChange={onChange} testId={`${testId}-other`} invalid={invalid} placeholder={placeholder} />}
    </div>
  );
}
