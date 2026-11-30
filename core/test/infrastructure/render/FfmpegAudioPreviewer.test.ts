import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HeardItem, PreviewJob } from '../../../src/application/ports/Catalog.ts';
import { ffprobe } from '../../../src/infrastructure/qa/ffmpeg.ts';
import { FfmpegAudioPreviewer } from '../../../src/infrastructure/render/FfmpegAudioPreviewer.ts';

const GONG = fileURLToPath(new URL('../../../public/sounds/gong.wav', import.meta.url));
const item = (seconds?: number): HeardItem => ({
  kind: 'sound', id: 'gong', names: { 'pt-BR': 'gongo', en: 'gong' }, group: 'comedy', groupNames: { 'pt-BR': 'c', en: 'c' },
  tags: { 'pt-BR': [], en: [] }, colors: [], listen: { file: GONG, ...(seconds === undefined ? {} : { seconds }) },
});

const probe = (file: string) => ffprobe(['-v', 'error', '-show_entries', 'stream=codec_name,channels,bit_rate:format=duration', '-of', 'json', file]);

test('a preview is a 64 kb/s mono mp3, cut to its seconds, the same bytes on every run', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'previews-'));
  try {
    const done: PreviewJob[] = [];
    const jobs: PreviewJob[] = [{ item: item(1), path: 'audio/cut.mp3' }, { item: item(), path: 'audio/whole.mp3' }];
    await new FfmpegAudioPreviewer().render(jobs, folder, (job) => done.push(job));
    const cut = JSON.parse(await probe(join(folder, 'audio/cut.mp3')));
    assert.deepEqual([cut.streams[0].codec_name, cut.streams[0].channels, cut.streams[0].bit_rate], ['mp3', 1, '64000']);
    assert.ok(Math.abs(Number(cut.format.duration) - 1) < 0.1, cut.format.duration);
    assert.ok(Math.abs(Number(JSON.parse(await probe(join(folder, 'audio/whole.mp3'))).format.duration) - 2) < 0.1);
    assert.deepEqual(done.map(({ path }) => path), ['audio/cut.mp3', 'audio/whole.mp3']);
    const first = await readFile(join(folder, 'audio/cut.mp3'));
    await new FfmpegAudioPreviewer().render(jobs.slice(0, 1), folder);
    assert.ok(first.equals(await readFile(join(folder, 'audio/cut.mp3'))));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
