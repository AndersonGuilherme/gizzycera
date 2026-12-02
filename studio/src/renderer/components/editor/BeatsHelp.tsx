import { useTranslate } from '../../i18n.ts';

/** Under a line's text: what the [brackets] do, and, folded, what a beat is with a small example. */
export function BeatsHelp({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  return (
    <div className="explain beats-help" data-testid={`beats-help-${index}`}>
      <p className="field-hint">{translate('ux.beats.short')}</p>
      <details className="fold">
        <summary>{translate('ux.learnMore')}</summary>
        <p><b>{translate('ux.beats.whatTitle')}</b> {translate('ux.beats.what')}</p>
        <ol>
          <li>{translate('ux.beats.step1')}</li>
          <li>{translate('ux.beats.step2')}</li>
          <li>{translate('ux.beats.step3')}</li>
        </ol>
        <p className="example"><b>{translate('ux.example')}</b> <span>{translate('ux.beats.exampleLine')}</span></p>
        <p className="example muted">{translate('ux.beats.exampleBeats')}</p>
      </details>
    </div>
  );
}
