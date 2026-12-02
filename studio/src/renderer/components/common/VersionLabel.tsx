import { useTranslate } from '../../i18n.ts';
import { useVersion } from '../../state/useAppInfo.ts';

/** "Gizzycera 0.2.0": which version is running (what to compare with a release, or to tell in a bug report). */
export function VersionLabel() {
  const translate = useTranslate();
  const version = useVersion();
  if (!version) return null;
  return <p className="muted small app-version" data-testid="app-version">{translate('app.version', { version })}</p>;
}
