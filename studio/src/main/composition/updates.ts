// Part of the Studio's composition point (see composition.ts): the running version and the update notice.
import { app, shell } from 'electron';
import { GitHubReleaseFeed } from '../adapters/GitHubReleaseFeed.ts';
import type { ReleaseFeed } from '../ports/ReleaseFeed.ts';
import { UpdateService } from '../services/UpdateService.ts';

// The rehearsal (smoke tests, no network) and GIZZY_NO_UPDATE_CHECK=1 never ask GitHub.
const SILENT: ReleaseFeed = { latest: async () => null };

/** The version (package.json's, through Electron) and the update check against GitHub Releases. */
export function appInfoOf(rehearsal: boolean) {
  const quiet = rehearsal || process.env.GIZZY_NO_UPDATE_CHECK === '1';
  const feed = quiet ? SILENT : new GitHubReleaseFeed();
  const updates = new UpdateService({ feed, current: app.getVersion(), platform: process.platform, open: (url) => shell.openExternal(url) });
  return { version: app.getVersion(), updates };
}
