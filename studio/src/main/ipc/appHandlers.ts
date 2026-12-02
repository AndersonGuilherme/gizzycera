import { z } from 'zod';
import type { ChannelName, RequestOf } from '../../shared/contract.ts';
import type { UpdateService } from '../services/UpdateService.ts';
import type { Handlers } from './registry.ts';

type AppChannel = Extract<ChannelName, `app.${string}`>;
const nothing = z.object({}).strict();

/** The app channels carry nothing: the window never names an address to open. */
export const APP_SCHEMAS = {
  'app.version': nothing,
  'app.update': nothing,
  'app.openUpdate': nothing,
} as unknown as { readonly [Name in AppChannel]: z.ZodType<RequestOf<Name>> };

/** The running version, the update notice (asked once per run) and "Baixar atualização". */
export function appHandlers(version: string, updates: UpdateService): Pick<Handlers, AppChannel> {
  return {
    'app.version': async () => version,
    'app.update': () => updates.check(),
    'app.openUpdate': async () => {
      await updates.download();
      return true as const;
    },
  };
}
