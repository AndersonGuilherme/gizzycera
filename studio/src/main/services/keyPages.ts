import type { KeyProvider } from '../../shared/accounts.ts';

/**
 * Each service's official page where an API key is made, checked on 2026-12-01 against the services' own docs:
 * Google AI Studio (aistudio.google.com/docs/billing), OpenAI (API quickstart), Anthropic (console.anthropic.com
 * redirects here), fal (docs), ElevenLabs (quickstart), Fish Audio (its API keys page). The window only names the service.
 */
export const KEY_PAGES: Readonly<Record<KeyProvider, string>> = {
  gemini: 'https://aistudio.google.com/api-keys',
  openai: 'https://platform.openai.com/api-keys',
  anthropic: 'https://platform.claude.com/settings/keys',
  fal: 'https://fal.ai/dashboard/keys',
  elevenlabs: 'https://elevenlabs.io/app/api/api-keys',
  fish: 'https://fish.audio/app/api-keys/',
};

const OFFICIAL_HOSTS: ReadonlySet<string> = new Set(['aistudio.google.com', 'platform.openai.com', 'platform.claude.com', 'fal.ai', 'elevenlabs.io', 'fish.audio']);

/** The page of that service, only when it is an https address on the service's own host; otherwise nothing opens. */
export function keyPageOf(provider: KeyProvider): string | undefined {
  const page = Object.hasOwn(KEY_PAGES, provider) ? KEY_PAGES[provider] : undefined;
  if (page === undefined) return undefined;
  const url = new URL(page);
  return url.protocol === 'https:' && OFFICIAL_HOSTS.has(url.hostname) ? page : undefined;
}

/** "Abrir a página da chave": opens the service's official key page in the system browser. */
export function openKeyPage(open: (url: string) => Promise<void>): (provider: KeyProvider) => Promise<true> {
  return async (provider) => {
    const page = keyPageOf(provider);
    if (page === undefined) throw new Error(`no key page for ${provider}`);
    await open(page);
    return true;
  };
}
