import type { Cipher } from '../ports/KeyVault.ts';

/** The part of Electron's safeStorage the Studio uses (tests pass a stand-in). */
export type SystemStorage = Readonly<{
  isEncryptionAvailable(): boolean;
  getSelectedStorageBackend(): string;
  encryptString(text: string): Buffer;
  decryptString(sealed: Buffer): string;
}>;

// Linux with no secret store: Electron "encrypts" with a hard-coded password, which protects nothing.
const UNPROTECTED_BACKEND = 'basic_text';

/**
 * Electron safeStorage: the system keychain (Keychain on macOS, DPAPI on Windows, libsecret/kwallet on Linux) encrypts
 * the keys. Without a real one (none at all, or Linux's basic_text) it is not available: the keys then go to the CLI's
 * 600-mode files and the Accounts panel says so (ruling S2), never silently.
 */
export class SafeStorageCipher implements Cipher {
  readonly #storage: SystemStorage;
  readonly #platform: NodeJS.Platform;

  constructor(storage: SystemStorage, platform: NodeJS.Platform = process.platform) {
    this.#storage = storage;
    this.#platform = platform;
  }

  available(): boolean {
    if (!this.#storage.isEncryptionAvailable()) return false;
    return this.#platform !== 'linux' || this.#storage.getSelectedStorageBackend() !== UNPROTECTED_BACKEND;
  }

  encrypt(text: string): string {
    return this.#storage.encryptString(text).toString('base64');
  }

  decrypt(sealed: string): string {
    return this.#storage.decryptString(Buffer.from(sealed, 'base64'));
  }
}
