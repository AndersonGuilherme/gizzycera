import { z } from 'zod';
import { KEY_PROVIDERS, type KeyProvider } from '../../shared/accounts.ts';
import type { ChannelName, RequestOf } from '../../shared/contract.ts';
import type { UpdateService } from '../services/UpdateService.ts';
import type { Handlers } from './registry.ts';

type AppChannel = Extract<ChannelName, `app.${string}`>;
const nothing = z.object({}).strict();

/** The window never names an address to open: at most a service, whose official key page main looks up. */
export const APP_SCHEMAS = {
  'app.version': nothing,
  'app.update': nothing,
  'app.openUpdate': nothing,
  'app.openKeyPage': z.object({ provider: z.enum(KEY_PROVIDERS) }).strict(),
} as unknown as { readonly [Name in AppChannel]: z.ZodType<RequestOf<Name>> };

/** `openKeyPage`: opens a service's allowlisted key page (see keyPages.ts). */
export type AppInfo = Readonly<{ version: string; updates: UpdateService; openKeyPage: (provider: KeyProvider) => Promise<true> }>;

/** The running version, the update notice (asked once per run), "Baixar atualização" and the key pages. */
export function appHandlers({ version, updates, openKeyPage }: AppInfo): Pick<Handlers, AppChannel> {
  return {
    'app.openKeyPage': ({ provider }) => openKeyPage(provider),
    'app.version': async () => version,
    'app.update': () => updates.check(),
    'app.openUpdate': async () => {
      await updates.download();
      return true as const;
    },
  };
}
