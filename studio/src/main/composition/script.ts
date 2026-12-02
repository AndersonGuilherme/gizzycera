// Part of the Studio's composition point (see composition.ts): the home screen, the Idea and the Script stages.
import { join } from 'node:path';
import { app, type BrowserWindow } from 'electron';
import { SCRIPT_PROGRESS_EVENT } from '../../shared/projects.ts';
import { DiskProjects } from '../adapters/DiskProjects.ts';
import { ElectronShell } from '../adapters/ElectronShell.ts';
import { GizzyScriptCore } from '../adapters/GizzyScriptCore.ts';
import { JsonOpenedFolders } from '../adapters/JsonOpenedFolders.ts';
import { RehearsalShell } from '../adapters/rehearsal/RehearsalShell.ts';
import { RehearsalTrash } from '../adapters/rehearsal/RehearsalTrash.ts';
import { ShellTrash } from '../adapters/ShellTrash.ts';
import type { Services } from '../ipc/handlers.ts';
import { DraftsService } from '../services/DraftsService.ts';
import type { FolderGrants } from '../services/FolderGrants.ts';
import type { FolderQueue } from '../services/FolderQueue.ts';
import { IdeaService } from '../services/IdeaService.ts';
import type { KeyService } from '../services/KeyService.ts';
import { ProjectsService } from '../services/ProjectsService.ts';
import { RevisionService } from '../services/RevisionService.ts';
import { ScriptService } from '../services/ScriptService.ts';
import { SeriesService } from '../services/SeriesService.ts';
import type { SettingsService } from '../services/SettingsService.ts';
import type { StandInNow } from '../ports/MediaCore.ts';
import { OneRun } from '../services/textAiRuns.ts';
import { requireAi } from '../services/aiSwitch.ts';
import type { WindowSlot } from '../WindowSlot.ts';

/** `freeVoice`: which paid voices the free local voice stands in for now (the home screen counts their lines as made). */
type Parts = Readonly<{ grants: FolderGrants; settings: SettingsService; keys: KeyService; slot: WindowSlot<BrowserWindow>; saves: FolderQueue; rehearsal: boolean; home: string; freeVoice: StandInNow }>;
type Desktop = Pick<Parts, 'slot' | 'rehearsal' | 'home'>;

// Rehearsal mode moves a deleted project into the isolated home, never into the system trash; an AI draft "shown in the
// file manager" is a line in the home's desktop.log.
const trashOf = ({ rehearsal, home }: Desktop) => (rehearsal ? new RehearsalTrash(join(home, '.trash')) : new ShellTrash());
const shellOf = ({ rehearsal, home, slot }: Desktop) => (rehearsal ? new RehearsalShell(home) : new ElectronShell(() => slot.current()));

function sendTo<Payload>(slot: WindowSlot<BrowserWindow>, event: string): (payload: Payload) => void {
  return (payload) => {
    const window = slot.current();
    if (!window || window.isDestroyed()) return;
    window.webContents.send(event, payload);
  };
}

/** The home screen, the Idea and the Script stages (and the Script tab's AI), on core's script use cases. */
export function scriptServicesOf(parts: Parts): Pick<Services, 'listing' | 'ideas' | 'script' | 'scriptAi' | 'drafts' | 'series'> {
  const { grants, settings, keys, slot, saves, rehearsal, freeVoice } = parts;
  const [core, disk, userData] = [new GizzyScriptCore({ rehearsal, freeVoice }), new DiskProjects(), app.getPath('userData')];
  const projectsFolder = async () => (await settings.get()).projectsFolder;
  const opened = new JsonOpenedFolders(join(userData, 'projects.json'));
  const listing = new ProjectsService({ core, disk, trash: trashOf(parts), grants, opened, projectsFolder });
  // The AI for text off (Settings): its cost and its run are refused before any call; the script is written by hand.
  const textAi = requireAi(() => settings.get(), 'text');
  const provider = async () => textAi().then(async () => (await settings.get()).providers.text);
  const folders = { newFolder: (theme: string) => listing.newFolder(theme), release: (folder: string) => listing.release(folder) };
  const ai = { core, provider, keyOf: (name: Parameters<KeyService['keyOf']>[0]) => keys.keyOf(name), needsKey: !rehearsal, progress: sendTo(slot, SCRIPT_PROGRESS_EVENT) };
  const drafts = new DraftsService({ disk, shell: shellOf(parts), trash: trashOf(parts), projectsFolder });
  const runs = new OneRun((path) => drafts.remember(path)); // one text AI run at a time: the wizard's or the Script tab's
  const ideas = new IdeaService({ ...ai, ...folders, portraitsFolder: join(userData, 'portraits') }, runs);
  const scriptAi = new RevisionService({ ...ai, grants, projectsFolder }, runs);
  return { listing, ideas, script: new ScriptService({ core, disk, grants, saves }), scriptAi, drafts, series: new SeriesService({ disk, projectsFolder }) };
}
