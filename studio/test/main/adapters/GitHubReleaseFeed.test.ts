import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GitHubReleaseFeed, RELEASES_API } from '../../../src/main/adapters/GitHubReleaseFeed.ts';

const PAGE = 'https://github.com/AndersonGuilherme/gizzycera/releases/tag/v0.2.0';
const asset = (name: string) => ({ name, browser_download_url: `https://github.com/AndersonGuilherme/gizzycera/releases/download/v0.2.0/${name}` });
const RELEASE = {
  tag_name: 'v0.2.0', html_url: PAGE, draft: false, prerelease: false,
  body: '**Novidades**\n- Visual de giz de cera.\n- Texto nos objetos.\n',
  assets: [asset('gizzycera-windows-x64-setup.exe'), asset('gizzycera-macos-arm64.dmg'), asset('RELEASES')],
};

type Call = Readonly<{ url: string; init: RequestInit | undefined }>;
function feedAnswering(answer: () => Promise<Response>) {
  const calls: Call[] = [];
  const fetcher = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return answer();
  };
  return { calls, feed: new GitHubReleaseFeed(fetcher as typeof fetch) };
}

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });

test('asks the latest release of the public repository, with a generic User-Agent, no credentials and a timeout', async () => {
  const { calls, feed } = feedAnswering(json(RELEASE));
  await feed.latest();
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, RELEASES_API);
  const headers = new Headers(calls[0]!.init?.headers);
  assert.equal(headers.get('user-agent'), 'Gizzycera-App');
  assert.equal(headers.get('authorization'), null);
  assert.ok(calls[0]!.init?.signal instanceof AbortSignal);
});

test('a release reads as its tag, notes, page and downloads', async () => {
  const { feed } = feedAnswering(json(RELEASE));
  assert.deepEqual(await feed.latest(), {
    tag: 'v0.2.0', page: PAGE, body: RELEASE.body,
    assets: RELEASE.assets.map(({ name, browser_download_url }) => ({ name, url: browser_download_url })),
  });
});

test('offline, refused, rate-limited, malformed, a draft or a prerelease: no release (the app stays silent)', async () => {
  const answers = [
    async () => { throw new TypeError('fetch failed'); },
    json({ message: 'API rate limit exceeded' }, 403),
    json({ message: 'Not Found' }, 404),
    async () => new Response('<html>', { status: 200 }),
    json({ ...RELEASE, html_url: 42 }),
    json({ ...RELEASE, draft: true }),
    json({ ...RELEASE, prerelease: true }),
  ];
  for (const answer of answers) assert.equal(await feedAnswering(answer).feed.latest(), null);
});
