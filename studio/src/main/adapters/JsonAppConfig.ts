import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';
import { ALL_AI_ON, IMAGE_PROVIDERS, INTERFACE_LANGUAGES, MAX_SETUP_STEP, TEXT_PROVIDERS, TOURS, VOICE_PROVIDERS } from '../../shared/settings.ts';
import type { AppConfig, AppConfigStore } from '../ports/SettingsStores.ts';

const SCHEMA = z.object({
  language: z.enum(INTERFACE_LANGUAGES),
  projectsFolder: z.string().min(1).nullable(),
  providers: z.object({ text: z.enum(TEXT_PROVIDERS), image: z.enum(IMAGE_PROVIDERS), voice: z.enum(VOICE_PROVIDERS) }),
  // A file from before the switches reads with every AI on (as the Studio then behaved), never throwing the config away.
  aiUse: z.object({ text: z.boolean(), image: z.boolean(), voice: z.boolean() }).catch(ALL_AI_ON),
  firstRunDone: z.boolean(),
  // Older files have no tours, a broken field reads as none, and a tour this version does not know is dropped: the
  // tours never throw the whole config away.
  toursSeen: z.array(z.string()).catch([]).transform((tours) => TOURS.filter((tour) => tours.includes(tour))),
  // A v0.1.0 file has no step (the wizard then restarted from the beginning on every launch): it reads as 0, as does
  // a broken one, never throwing the config away.
  setupStep: z.number().int().min(0).max(MAX_SETUP_STEP).catch(0),
});

/** studio.json in the Studio's userData. A missing or broken file reads as none: the wizard runs again and rewrites it. */
export class JsonAppConfig implements AppConfigStore {
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
  }

  async read(): Promise<AppConfig | null> {
    const text = await readFile(this.#file, 'utf8').catch(() => '');
    const parsed = SCHEMA.safeParse(this.#json(text));
    return parsed.success ? parsed.data : null;
  }

  async write(config: AppConfig): Promise<void> {
    const draft = `${this.#file}.${randomUUID()}.tmp`;
    await mkdir(dirname(this.#file), { recursive: true });
    await writeFile(draft, `${JSON.stringify(config, null, 2)}\n`);
    await rename(draft, this.#file);
  }

  #json(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
}
