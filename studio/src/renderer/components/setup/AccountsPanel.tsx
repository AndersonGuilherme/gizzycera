import { KEY_PROVIDERS } from '../../../shared/accounts.ts';
import { useTranslate } from '../../i18n.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { AiSwitches } from './AiSwitches.tsx';
import { KeyRow } from './KeyRow.tsx';
import { Notice } from './Notice.tsx';
import { PriceNote } from './PriceNote.tsx';

function KeychainNotice() {
  const translate = useTranslate();
  const { status } = useSetup().accounts;
  if (!status || status.secure) return null;
  return <Notice tone="warning" testId="no-keychain">{translate('accounts.noKeychain', { folder: status.fileFolder })}</Notice>;
}

/**
 * The AI accounts: which tasks use AI (each can be off) and the service of each, the free options and what a
 * subscription does not cover, then the key of each service (how to get it, save, test, remove).
 */
export function AccountsPanel() {
  const translate = useTranslate();
  return (
    <>
      <p className="intro">{translate('accounts.intro')}</p>
      <h3>{translate('accounts.useFor')}</h3>
      <AiSwitches />
      <PriceNote />
      <h3>{translate('accounts.keys')}</h3>
      <KeychainNotice />
      <ul className="keys">{KEY_PROVIDERS.map((provider) => <KeyRow key={provider} provider={provider} />)}</ul>
      <p className="muted small">{translate('accounts.cost')}</p>
    </>
  );
}
