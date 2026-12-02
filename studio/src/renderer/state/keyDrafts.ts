import type { KeyProvider } from '../../shared/accounts.ts';

/** What is typed in each key field and not saved yet (it lives in the Accounts state, not in the field). */
export type KeyDrafts = Readonly<Partial<Record<KeyProvider, string>>>;

/** The typed keys to save, trimmed; blank fields are left out. */
export function pendingKeys(drafts: KeyDrafts): Array<[KeyProvider, string]> {
  const entries = Object.entries(drafts) as Array<[KeyProvider, string | undefined]>;
  return entries.map(([provider, key]) => [provider, key?.trim() ?? ''] as [KeyProvider, string]).filter(([, key]) => key !== '');
}

/** Whether a key is typed and waiting: leaving the step saves it, so the step counts as done. */
export const hasPendingKey = (drafts: KeyDrafts): boolean => pendingKeys(drafts).length > 0;

/** A key pasted into an empty field is a whole key: it is saved at once (closing the app right after keeps it). */
export const savesOnPaste = (current: string, pasted: string): boolean => current.trim() === '' && pasted.trim() !== '';
