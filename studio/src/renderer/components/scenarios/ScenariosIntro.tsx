import { useTranslate } from '../../i18n.ts';

/** At the top of the Scenarios phase: what it is for, next to the background each line already chooses in the script. */
export function ScenariosIntro() {
  const translate = useTranslate();
  return (
    <details className="card explain scenarios-intro" open data-testid="scenarios-intro">
      <summary><b>{translate('ux.scenarios.title')}</b></summary>
      <ul>
        <li>{translate('ux.scenarios.overview')}</li>
        <li>{translate('ux.scenarios.more')}</li>
        <li>{translate('ux.scenarios.whole')}</li>
      </ul>
      <p className="muted small">{translate('ux.scenarios.skip')}</p>
    </details>
  );
}
