/** Turns a key into its encrypted form (base64) and back. `available` is false when the system offers no encryption. */
export interface Cipher {
  available(): boolean;
  encrypt(text: string): string;
  decrypt(sealed: string): string;
}

/** The encrypted keys at rest, by provider name. */
export type SealedKeys = Readonly<Record<string, string>>;

export interface KeyVault {
  read(): Promise<SealedKeys>;
  write(keys: SealedKeys): Promise<void>;
}

/** Whether a one-time step already ran (a marker file in userData). */
export interface OnceMarker {
  done(): Promise<boolean>;
  mark(): Promise<void>;
}
