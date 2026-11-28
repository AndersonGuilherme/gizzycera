import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { openBrowser, renderStill, selectComposition, type HeadlessBrowser } from '@remotion/renderer';
import type { ThumbnailJob, ThumbnailRenderer } from '../../application/ports/Catalog.ts';
import { withBundle, type RemotionSources } from './stagedBundle.ts';

const COMPOSITION = 'CatalogThumb';
// The frame the still is taken at: rain, snow and particles have filled the screen by then.
const FRAME = 45;

type Render = Readonly<{ serveUrl: string; browser: HeadlessBrowser; browserExecutable: string | null; onDone?: (job: ThumbnailJob) => void }>;

async function renderOne(job: ThumbnailJob, folder: string, render: Render): Promise<void> {
  const output = join(folder, job.path);
  await mkdir(dirname(output), { recursive: true });
  const inputProps = { kind: job.item.kind, look: job.item.look };
  const common = { serveUrl: render.serveUrl, inputProps, puppeteerInstance: render.browser, browserExecutable: render.browserExecutable };
  const composition = await selectComposition({ ...common, id: COMPOSITION });
  await renderStill({ ...common, composition, output, frame: Math.min(FRAME, composition.durationInFrames - 1), imageFormat: 'webp', overwrite: true });
}

// One after another in the same browser: each still is quick, and the order of the progress lines stays stable.
async function renderAll(jobs: readonly ThumbnailJob[], folder: string, render: Render): Promise<void> {
  for (const job of jobs) {
    await renderOne(job, folder, render);
    render.onDone?.(job);
  }
}

/**
 * Every catalog thumbnail as a webp (transparent around a figure), rendered with `@remotion/renderer` from one bundle
 * and one browser, one still per item.
 */
export class RemotionCatalog implements ThumbnailRenderer {
  readonly #sources: RemotionSources;

  constructor(sources: RemotionSources) {
    this.#sources = sources;
  }

  async render(jobs: readonly ThumbnailJob[], folder: string, onDone?: (job: ThumbnailJob) => void): Promise<void> {
    const browserExecutable = this.#sources.browserExecutable ?? null;
    await withBundle(this.#sources, [], async (serveUrl) => {
      const browser = await openBrowser('chrome', { browserExecutable });
      try {
        await renderAll(jobs, folder, { serveUrl, browser, browserExecutable, onDone });
      } finally {
        await browser.close({ silent: true });
      }
    });
  }
}
