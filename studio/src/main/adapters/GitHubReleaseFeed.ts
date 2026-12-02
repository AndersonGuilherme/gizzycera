import { z } from 'zod';
import type { Release, ReleaseFeed } from '../ports/ReleaseFeed.ts';

/** The public repository's latest published release (drafts and prereleases are never "latest"). */
export const RELEASES_API = 'https://api.github.com/repos/AndersonGuilherme/gizzycera/releases/latest';
// No account, no token, nothing about the person: a generic name, as GitHub asks every client to send one.
const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'Gizzycera-App', 'X-GitHub-Api-Version': '2022-11-28' };
const TIMEOUT = 5000;

const SCHEMA = z.object({
  tag_name: z.string(),
  html_url: z.string(),
  body: z.string().nullable().catch(''),
  draft: z.literal(false),
  prerelease: z.literal(false),
  assets: z.array(z.object({ name: z.string(), browser_download_url: z.string() })).catch([]),
});

const releaseOf = (release: z.infer<typeof SCHEMA>): Release => ({
  tag: release.tag_name, page: release.html_url, body: release.body ?? '',
  assets: release.assets.map(({ name, browser_download_url }) => ({ name, url: browser_download_url })),
});

/** GitHub Releases through its public API: one unauthenticated request, 5 s at most; any failure is no release. */
export class GitHubReleaseFeed implements ReleaseFeed {
  readonly #fetch: typeof fetch;

  constructor(fetcher: typeof fetch = fetch) {
    this.#fetch = fetcher;
  }

  async latest(): Promise<Release | null> {
    try {
      const response = await this.#fetch(RELEASES_API, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
      const parsed = response.ok ? SCHEMA.safeParse(await response.json()) : undefined;
      return parsed?.success ? releaseOf(parsed.data) : null;
    } catch {
      return null;
    }
  }
}
