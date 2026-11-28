import type { TextProviderName } from '../ports/ScriptCore.ts';
import { translate } from '../text.ts';

/** A key store with only the one key of this call: nothing from the CLI's environment or key files. */
export const singleKey = (provider: TextProviderName, key: string | undefined) => ({
  get: (service: string) => (service === provider ? key : undefined),
  hint: () => translate('keys.hint'),
});
