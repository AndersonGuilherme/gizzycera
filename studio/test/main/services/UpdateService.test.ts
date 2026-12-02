import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Release, ReleaseFeed } from '../../../src/main/ports/ReleaseFeed.ts';
import { UpdateService } from '../../../src/main/services/UpdateService.ts';

const REPO = 'https://github.com/AndersonGuilherme/gizzycera';
const download = (name: string) => ({ name, url: `${REPO}/releases/download/v0.3.0/${name}` });
const RELEASE: Release = {
  tag: 'v0.3.0', page: `${REPO}/releases/tag/v0.3.0`,
  body: 'Uma versão mais leve.\n\n**Novidades**\n- Visual de **giz de cera**.\n- [Texto](https://x) nos objetos.\n* Novos personagens.\n- Traduções.\n- Mais um.\n',
  assets: [download('gizzycera-windows-x64-setup.exe'), download('gizzycera-macos-arm64.dmg'), download('gizzycera-linux-amd64.deb')],
};

function updates(release: Release | null, options: { current?: string; platform?: NodeJS.Platform } = {}) {
  const asked = { count: 0 };
  const opened: string[] = [];
  const feed: ReleaseFeed = { latest: async () => (asked.count++, release) };
  const service = new UpdateService({ feed, current: options.current ?? '0.2.0', platform: options.platform ?? 'win32', open: async (url) => void opened.push(url) });
  return { service, asked, opened };
}

test('a newer release is a notice: its version and what changed (the list, plain text, four at most)', async () => {
  const { service } = updates(RELEASE);
  assert.deepEqual(await service.check(), { version: '0.3.0', notes: ['Visual de giz de cera.', 'Texto nos objetos.', 'Novos personagens.', 'Traduções.'] });
});

test('the same or an older version, or no release at all: no notice', async () => {
  assert.equal(await updates(RELEASE, { current: '0.3.0' }).service.check(), null);
  assert.equal(await updates(RELEASE, { current: '0.4.1' }).service.check(), null);
  assert.equal(await updates(null).service.check(), null);
});

test('the feed is asked once per run, however often the window asks', async () => {
  const { service, asked } = updates(RELEASE);
  await Promise.all([service.check(), service.check()]);
  await service.check();
  assert.equal(asked.count, 1);
});

test('"Baixar atualização" opens the installer of this system, or the release page when there is none', async () => {
  const windows = updates(RELEASE, { platform: 'win32' });
  await windows.service.check();
  await windows.service.download();
  assert.deepEqual(windows.opened, [`${REPO}/releases/download/v0.3.0/gizzycera-windows-x64-setup.exe`]);
  const linux = updates({ ...RELEASE, assets: [] }, { platform: 'linux' });
  await linux.service.check();
  await linux.service.download();
  assert.deepEqual(linux.opened, [RELEASE.page]);
});

test('only an address of the Gizzycera repository is ever opened; with no notice nothing is', async () => {
  const foreign = updates({ ...RELEASE, page: 'https://evil.example/x', assets: [{ name: 'gizzycera-windows-x64-setup.exe', url: 'https://evil.example/setup.exe' }] });
  await foreign.service.check();
  await assert.rejects(foreign.service.download(), { code: 'unavailable' });
  assert.deepEqual(foreign.opened, []);
  const none = updates(null);
  await assert.rejects(none.service.download(), { code: 'unavailable' });
});
