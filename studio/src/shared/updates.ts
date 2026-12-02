// The app's version and the update notice: plain types only (the preload and the renderer import them too).
import type { KeyProvider } from './accounts.ts';

/** A newer published version: its number and the first lines of what changed (plain text). */
export type UpdateNotice = Readonly<{ version: string; notes: readonly string[] }>;

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;
type Nothing = Readonly<Record<string, never>>;

export type AppChannels = Readonly<{
  /** The running version (semantic: 0.2.0). */
  'app.version': Channel<Nothing, string>;
  /** A newer published version, asked once per run (silent: null when offline or none). */
  'app.update': Channel<Nothing, UpdateNotice | null>;
  /** "Baixar atualização": the main process opens this system's installer or the release page (the window names no address). */
  'app.openUpdate': Channel<Nothing, true>;
  /** "Abrir a página da chave": the main process opens that service's official key page (the window names no address). */
  'app.openKeyPage': Channel<Readonly<{ provider: KeyProvider }>, true>;
}>;
