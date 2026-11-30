import type { RenderService } from '../services/RenderService.ts';
import type { MusicService } from '../services/music/MusicService.ts';
import type { VideoService } from '../services/video/VideoService.ts';
import type { Handlers } from './registry.ts';

type VideoChannel = Extract<keyof Handlers, `video.${string}` | `music.${string}`>;

/** The render, the Video stage's and the music picker's channels, each to its service call. */
export function videoHandlers(render: RenderService, video: VideoService, music: MusicService): Pick<Handlers, VideoChannel> {
  return {
    'video.render': (request) => render.render(request),
    'video.cancel': async ({ folder }) => render.cancel(folder),
    'video.status': async () => render.status(),
    'video.preview': ({ folder, aspect }) => video.preview(folder, aspect),
    'video.setMotion': ({ folder, motion }) => video.setMotion(folder, motion),
    'video.setAudience': ({ folder, audience }) => video.setAudience(folder, audience),
    'video.setPacing': ({ folder, pacing }) => video.setPacing(folder, pacing),
    'video.setMusic': ({ folder, music: choice }) => video.setMusic(folder, choice),
    'music.catalog': ({ folder }) => music.catalog(folder),
    'music.importFile': ({ folder }) => music.importFile(folder),
    'video.openFolder': ({ folder }) => video.openFolder(folder),
    'video.copyCaptions': ({ folder, aspect }) => video.copyCaptions(folder, aspect),
    'video.exportCaptions': ({ folder, aspect }) => video.exportCaptions(folder, aspect),
  };
}
