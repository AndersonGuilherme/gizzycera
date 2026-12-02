// Part of the Studio's composition point (see composition.ts): the Video stage (montage, preview, render, output).
import type { BrowserWindow } from 'electron';
import { RENDER_PROGRESS_EVENT } from '../../shared/contract.ts';
import { DialogMusicPicker } from '../adapters/DialogMusicPicker.ts';
import { ElectronShell } from '../adapters/ElectronShell.ts';
import { DiskMediaFiles } from '../adapters/media/DiskMediaFiles.ts';
import { RehearsalShell } from '../adapters/rehearsal/RehearsalShell.ts';
import { GizzyMusicPack } from '../adapters/video/GizzyMusicPack.ts';
import { GizzyVideoCore } from '../adapters/video/GizzyVideoCore.ts';
import { GizzyEpisodeCore } from '../adapters/video/GizzyEpisodeCore.ts';
import { EpisodeService } from '../services/EpisodeService.ts';
import { DiskProjects } from '../adapters/DiskProjects.ts';
import type { FolderGrants } from '../services/FolderGrants.ts';
import type { FolderQueue } from '../services/FolderQueue.ts';
import type { ServedFolders } from '../services/media/ServedFolders.ts';
import { MusicService } from '../services/music/MusicService.ts';
import { RenderService } from '../services/RenderService.ts';
import { BuildService } from '../services/video/BuildService.ts';
import { VideoService } from '../services/video/VideoService.ts';
import type { StandInNow } from '../ports/MediaCore.ts';
import type { WindowSlot } from '../WindowSlot.ts';

type Parts = Readonly<{ grants: FolderGrants; served: ServedFolders; slot: WindowSlot<BrowserWindow>; saves: FolderQueue; rehearsal: boolean; home: string; freeVoice: StandInNow }>;

// Rehearsal mode renders for real, but only the first second, and the desktop requests go to a log in the home.
const REHEARSAL_FRAMES = 30;

type VideoServices = Readonly<{ video: RenderService; videoStage: VideoService; music: MusicService; episode: EpisodeService }>;

/** The render and the Video stage, sharing one montage service ("montar" before the preview and before the render), the music picker and the episode panel. */
export function videoServicesOf({ grants, served, slot, saves, rehearsal, home, freeVoice }: Parts): VideoServices {
  const core = new GizzyVideoCore(rehearsal ? { frames: REHEARSAL_FRAMES, freeVoice } : { freeVoice });
  const files = new DiskMediaFiles();
  // Core's sound effects and fonts folders are served to the preview, never granted (no channel may take them for a project).
  const build = new BuildService({ core, grants, serve: (folder) => void served.serve(folder) });
  const shell = rehearsal ? new RehearsalShell(home) : new ElectronShell(() => slot.current());
  const progress = (payload: unknown) => {
    const window = slot.current();
    if (window && !window.isDestroyed()) window.webContents.send(RENDER_PROGRESS_EVENT, payload);
  };
  const disk = new DiskProjects();
  const music = new MusicService({ pack: new GizzyMusicPack(), picker: new DialogMusicPicker(() => slot.current()), files, grants, disk, saves, serve: (folder) => void served.serve(folder) });
  const episode = new EpisodeService({ core: new GizzyEpisodeCore(), files, grants, saves });
  return { video: new RenderService({ core, build, files, grants, progress }), videoStage: new VideoService({ core, build, files, shell, grants, disk, saves }), music, episode };
}
