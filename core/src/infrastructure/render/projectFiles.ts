import { statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { realPathInside } from '../disk/insideProject.ts';
import type { MusicLibrary } from '../../application/ports/MusicLibrary.ts';
import { inPackFolder, stagedMusicPath } from '../../application/use-cases/timelineMusic.ts';
import type { SegmentJson, VideoProps } from '../../domain/timeline/VideoProps.ts';
import { ProjectPath } from '../../domain/values/ProjectPath.ts';
import type { StagedFile } from './stagedBundle.ts';

type BackgroundChange = Readonly<{ background?: Readonly<{ image?: string }> }>;

/** An image the video shows and where it is declared (`fala 1, beats[0].background.image`), for the errors. */
type Image = Readonly<{ path: string; field: string }>;

// The image of the segment scene and the ones its beats switch to (a beat may change the background).
function imagesOf(segment: SegmentJson): Image[] {
  const scene = { path: segment.scene.type === 'scenario' ? segment.scene.background.image : undefined, field: 'scene' };
  const beats = segment.beats.map((beat, order) => ({ path: (beat.changes as BackgroundChange).background?.image, field: `beats[${order}]` }));
  const fieldOf = (where: string) => `fala ${segment.lineId}, ${where}.background.image`;
  return [scene, ...beats].flatMap(({ path, field }) => (path ? [{ path, field: fieldOf(field) }] : []));
}

const firstOfEachPath = (image: Image, index: number, all: readonly Image[]) => all.findIndex((other) => other.path === image.path) === index;

// The load already validated the paths; checked again here, since a path leaving the project would be copied from
// outside it. A missing image is left out (the render falls back to the vector background); a folder is an error.
function usable(folder: string, image: Image): boolean {
  const path = ProjectPath.of(image.path);
  const found = statSync(realPathInside(folder, path.text()), { throwIfNoEntry: false });
  if (found && !found.isFile()) throw new Error(`${image.path} não é um arquivo (${image.field})`);
  return found !== undefined;
}

// A cue in the pack folder is always a pack track (an own file is never played from there).
function packFile(file: string, library: MusicLibrary | undefined): StagedFile {
  const track = library?.tracks().find((candidate) => stagedMusicPath(candidate) === file);
  if (!library || !track) throw new Error(`${file} não é uma trilha do pacote de músicas`);
  return { from: library.pathOf(track), at: file };
}

// An own file comes from the project, refused when it is missing or outside it (the check says so first): the video
// would play a silence where the person expects their music.
function musicFile(folder: string, file: string, library: MusicLibrary | undefined): StagedFile {
  if (inPackFolder(file)) return packFile(file, library);
  const found = statSync(realPathInside(folder, ProjectPath.of(file).text()), { throwIfNoEntry: false });
  if (!found?.isFile()) throw new Error(`${file} não foi encontrado na pasta do projeto (music.file)`);
  return { from: join(folder, file), at: file, project: folder };
}

function musicFiles(props: VideoProps, folder: string, library: MusicLibrary | undefined): StagedFile[] {
  const files = [...new Set((props.music ?? []).map((cue) => cue.file))];
  return files.map((file) => musicFile(folder, file, library));
}

/**
 * The project files the video asks for, served at the same path relative to the project (as `staticFile` asks for
 * them): the voice of each segment (`voice/<id>.wav`), each scenario image, once, and each music file (a pack track
 * from `library`). Every project file must stay in `folder`.
 */
// Each series clip the video plays, once: from the series folder (the project's parent at most), served as `clips/<name>`.
function clipFiles(props: VideoProps, folder: string): StagedFile[] {
  const clips = new Map(props.segments.flatMap((segment) => (segment.clip ? [[segment.clip.file, segment.clip.source] as const] : [])));
  const parent = dirname(resolve(folder));
  return [...clips].map(([at, source]) => ({ from: resolve(folder, source), at, project: parent }));
}

export function projectFiles(props: VideoProps, folder: string, library?: MusicLibrary): StagedFile[] {
  const audios = props.segments.flatMap((segment) => (segment.audio ? [segment.audio] : []));
  const images = props.segments.flatMap(imagesOf).filter(firstOfEachPath).filter((image) => usable(folder, image));
  const staged = [...audios, ...images.map((image) => image.path)].map((path) => ({ from: join(folder, path), at: path, project: folder }));
  return [...staged, ...musicFiles(props, folder, library), ...clipFiles(props, folder)];
}
