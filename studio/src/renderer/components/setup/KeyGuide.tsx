import type { KeyProvider } from '../../../shared/accounts.ts';
import { useTranslate } from '../../i18n.ts';
import { useSetup } from '../../state/SetupContext.ts';

const STEPS = [1, 2, 3] as const;
// The services with a free way in: the note says so next to the key.
const FREE: Readonly<Partial<Record<KeyProvider, 'keys.free.gemini' | 'keys.free.elevenlabs'>>> = { gemini: 'keys.free.gemini', elevenlabs: 'keys.free.elevenlabs' };

/**
 * "Como conseguir sua chave": three steps and the button that opens the service's official key page in the browser
 * (main opens only its allowlisted page); a free-tier note where the service has one. Open while there is no key.
 */
export function KeyGuide({ provider, open }: Readonly<{ provider: KeyProvider; open: boolean }>) {
  const translate = useTranslate();
  const { accounts } = useSetup();
  const free = FREE[provider];
  return (
    <details className="key-guide" open={open} data-testid={`key-guide-${provider}`}>
      <summary>{translate('keys.guideTitle')}</summary>
      <ol>{STEPS.map((step) => <li key={step}>{translate(`keys.guide.${provider}.${step}`)}</li>)}</ol>
      <button type="button" className="chalk-button small" data-testid={`key-page-${provider}`} onClick={() => accounts.openPage(provider)}>{translate('keys.openPage')} ↗</button>
      {free && <p className="notice ok small" data-testid={`key-free-${provider}`}>{translate(free)}</p>}
    </details>
  );
}
