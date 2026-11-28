import { readdir } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { FLASH_LIMITS, FlashScan, type FlashProblem } from '../../domain/safety/FlashScan.ts';
import { readVideoGrid } from './videoGrid.ts';

// A rendered video, or a web copy of one (the site serves webm too).
const isVideo = (name: string): boolean => /\.(mp4|webm)$/i.test(name);

// A project folder: the videos its renders left in output/ (the hidden part files of a render in progress are left out).
async function videosOf(target: string): Promise<string[]> {
  if (isVideo(target)) return [resolve(target)];
  const output = join(resolve(target), 'output');
  const names = await readdir(output).catch(() => []);
  return names.filter((name) => isVideo(name) && !name.startsWith('.')).sort().map((name) => join(output, name));
}

const clock = (second: number): string => `${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')}`;

function problemLine(name: string, problem: FlashProblem): string {
  if (problem.kind === 'red') return `${name} ${clock(problem.second)}: flash vermelho saturado (não é permitido nenhum)`;
  return `${name} ${clock(problem.second)}: ${problem.flashes} flashes no segundo (o limite é ${FLASH_LIMITS.flashesPerSecond})`;
}

async function checkVideo(file: string): Promise<string[]> {
  const { frames, grid, fps } = await readVideoGrid(file);
  const problems = FlashScan.of(frames, grid, fps).problems();
  const name = basename(file);
  if (problems.length === 0) return [`${name}: sem flashes acima do limite (WCAG 2.3.1: até ${FLASH_LIMITS.flashesPerSecond} por segundo, nenhum vermelho saturado)`];
  const seconds = new Set(problems.map(({ second }) => second)).size;
  const summary = `${name}: ${seconds} segundo(s) acima do limite: flashes rápidos podem causar crises em quem tem epilepsia fotossensível`;
  return [...problems.map((problem) => problemLine(name, problem)), summary];
}

/** `gizzy qa flashes <folder|mp4|webm>`: the seconds of a rendered video that flash past the WCAG 2.3.1 limits. */
export async function checkFlashes(target: string): Promise<string[]> {
  const videos = await videosOf(target);
  if (videos.length === 0) return [`nenhum vídeo .mp4 ou .webm em ${join(resolve(target), 'output')} (renderize antes com gizzy render)`];
  const reports = await Promise.all(videos.map(checkVideo));
  return reports.flat();
}
