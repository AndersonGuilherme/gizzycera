import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkFlashes } from '../../../src/infrastructure/qa/flashCheck.ts';
import { strobeVideo } from '../../doubles/strobeVideo.ts';

const folders: string[] = [];
after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

async function project(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-flashes-'));
  folders.push(folder);
  await mkdir(join(folder, 'output'));
  return folder;
}

const BLACK = [0, 0, 0] as const;
const WHITE = [255, 255, 255] as const;

test('a video that flashes 5 times a second is reported second by second, with the limit', async () => {
  const folder = await project();
  const video = join(folder, 'output', 'video.mp4');
  await strobeVideo(video, 5, { seconds: 2, bright: WHITE, dark: BLACK });
  const lines = await checkFlashes(video);
  assert.match(lines.join('\n'), /video\.mp4 0:00: 5 flashes no segundo \(o limite é 3\)/);
  assert.match(lines.join('\n'), /video\.mp4 0:01: /);
  assert.match(lines.at(-1)!, /2 segundo\(s\) acima do limite/);
});

test('a project folder is checked through its output videos; a calm video passes', async () => {
  const folder = await project();
  await strobeVideo(join(folder, 'output', 'video.mp4'), 0, { seconds: 1, bright: WHITE, dark: [40, 60, 90] });
  await strobeVideo(join(folder, 'output', 'video-16x9.mp4'), 2, { seconds: 2, bright: [200, 200, 200], dark: [30, 30, 30] });
  const lines = await checkFlashes(folder);
  assert.deepEqual(lines.filter((line) => /video(-16x9)?\.mp4: sem flashes/.test(line)).length, 2);
});

test('a saturated red flash is reported even once a second', async () => {
  const folder = await project();
  const video = join(folder, 'output', 'video.mp4');
  await strobeVideo(video, 1, { seconds: 2, bright: [230, 0, 0], dark: [60, 60, 60] });
  assert.match((await checkFlashes(video)).join('\n'), /flash vermelho saturado/);
});

test('a folder without rendered videos says how to make one', async () => {
  const folder = await project();
  assert.deepEqual(await checkFlashes(folder), [`nenhum vídeo .mp4 ou .webm em ${join(folder, 'output')} (renderize antes com gizzy render)`]);
});

test('a webm (as the site serves) is checked as an mp4 is', async () => {
  const folder = await project();
  const video = join(folder, 'output', 'clip.webm');
  await strobeVideo(video, 5, { seconds: 2, bright: WHITE, dark: BLACK });
  assert.match((await checkFlashes(video)).join('\n'), /clip\.webm 0:00: 5 flashes no segundo/);
  assert.match((await checkFlashes(folder)).join('\n'), /clip\.webm 0:00: 5 flashes no segundo/);
});
