import { access, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RenderEntry, RenderLedger } from '../../application/ports/RenderLedger.ts';
import { outputFilesOf } from '../../application/use-cases/RenderVideo.ts';
import { writeInside } from './atomicWrite.ts';

const FILE = 'output/episode-renders.json';
type Hashes = Readonly<Record<string, string>>;

const isHashes = (value: unknown): value is Hashes =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((hash) => typeof hash === 'string');

// A missing or broken file counts as nothing rendered yet (the next render rewrites it).
async function hashesIn(folder: string): Promise<Hashes> {
  const text = await readFile(join(folder, FILE), 'utf8').catch(() => '{}');
  const parsed: unknown = await Promise.resolve().then(() => JSON.parse(text)).catch(() => ({}));
  return isHashes(parsed) ? parsed : {};
}

const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);

/** The hash each output of an episode was rendered from, in `output/episode-renders.json` (written atomically). */
export class DiskRenderLedger implements RenderLedger {
  async current(folder: string, entry: RenderEntry): Promise<boolean> {
    const hashes = await hashesIn(folder);
    const { video, captions } = outputFilesOf(entry.variant);
    return hashes[entry.variant] === entry.hash && (await exists(join(folder, video))) && exists(join(folder, captions));
  }

  async record(folder: string, entry: RenderEntry): Promise<void> {
    const hashes = { ...(await hashesIn(folder)), [entry.variant]: entry.hash };
    await mkdir(join(folder, 'output'), { recursive: true });
    await writeInside(folder, FILE, `${JSON.stringify(hashes, null, 2)}\n`);
  }
}
