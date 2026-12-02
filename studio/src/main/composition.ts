// The Studio's single composition point: only here are the main-process adapters created with `new`.
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { app, safeStorage, type BrowserWindow } from 'electron';
import { migrateFormerSetup } from 'gizzycera-core/src/infrastructure/config/formerNames.ts';
import { SETUP_PROGRESS_EVENT } from '../shared/setup.ts';
import { ConfigFolderKeyFiles } from './adapters/ConfigFolderKeyFiles.ts';
import { CoreKeyChecker } from './adapters/CoreKeyChecker.ts';
import { CoreSetupTools } from './adapters/CoreSetupTools.ts';
import { DialogFolderPicker } from './adapters/DialogFolderPicker.ts';
import { FileMarker } from './adapters/FileMarker.ts';
import { formerUserDataIn, migrateFormerUserData } from './formerUserData.ts';
import { GizzyConfigStore } from './adapters/GizzyConfigStore.ts';
import { JsonAppConfig } from './adapters/JsonAppConfig.ts';
import { JsonKeyVault } from './adapters/JsonKeyVault.ts';
import { RehearsalKeyChecker } from './adapters/rehearsal/RehearsalKeyChecker.ts';
import { RehearsalSetupTools } from './adapters/rehearsal/RehearsalSetupTools.ts';
import { SafeStorageCipher } from './adapters/SafeStorageCipher.ts';
import type { Services } from './ipc/handlers.ts';
import { launchFolderOf } from './launchFolder.ts';
import { FolderGrants } from './services/FolderGrants.ts';
import { KeyService } from './services/KeyService.ts';
import { ProjectService } from './services/ProjectService.ts';
import { FolderQueue } from './services/FolderQueue.ts';
import { SettingsService } from './services/SettingsService.ts';
import { SetupService } from './services/SetupService.ts';
import { defaultProjectsFolderIn, keyFolderIn, studioPathsOf, systemLanguageOf, userDataIn } from './studioPaths.ts';
import { setInterfaceLanguage } from './text.ts';
import type { WindowSlot } from './WindowSlot.ts';
import type { SharedConfigStore } from './ports/SettingsStores.ts';
import type { VoiceModel } from '../shared/settings.ts';
import { mediaServicesOf, voiceWorkOf } from './composition/media.ts';
import { restartingAfterConfig, restartingAfterSetup } from './adapters/media/voiceRestarts.ts';
import { videoServicesOf } from './composition/video.ts';
import { scriptServicesOf } from './composition/script.ts';
import { appInfoOf } from './composition/updates.ts';

export const STUDIO_PATHS = studioPathsOf(process.env, homedir());

/** giz Estúdio's userData (before the rename), when there is one; an isolated home has none. */
export const formerUserData = (): string | undefined => (STUDIO_PATHS.userData === undefined ? formerUserDataIn(app.getPath('appData')) : undefined);

/**
 * Before the app is ready and before anything reads it: userData is gizzycera, or an isolated home's own. The first
 * run after the rename copies giz Estúdio's settings and the CLI's ~/.config/giz (and, in a checkout, the repository's
 * giz.config.json) to the new names; the old ones stay. A copy that fails only logs: the first-run wizard still works.
 */
export function preparePaths(): void {
  const userData = userDataIn(STUDIO_PATHS, app.getPath('appData'));
  app.setPath('userData', userData);
  if (STUDIO_PATHS.userData !== undefined) return;
  try {
    const copied = [...migrateFormerUserData({ former: formerUserData(), now: userData }), ...migrateFormerSetup({ home: STUDIO_PATHS.home, repository: dirname(app.getAppPath()) })];
    copied.forEach((copy) => console.log(`Gizzycera: copied from before the rename: ${copy}`));
  } catch (error) {
    console.error('Gizzycera: what was set up before the rename could not be copied:', error);
  }
}

/** Once, at the first start with a keychain: the CLI's file keys are sealed into the vault too (see KeyService). */
export async function adoptFileKeys(keys: KeyService): Promise<void> {
  const adopted = await keys.adoptFileKeys(new FileMarker(join(app.getPath('userData'), 'keys-adopted')));
  // Only the services' names, never a key.
  if (adopted.length > 0) console.log(`Gizzycera: keys sealed from the CLI files: ${adopted.join(', ')}`);
}

function sendTo<Payload>(slot: WindowSlot<BrowserWindow>, event: string): (payload: Payload) => void {
  return (payload) => {
    const window = slot.current();
    if (!window || window.isDestroyed()) return;
    window.webContents.send(event, payload);
  };
}

// The folder given on the command line is granted: the person chose it, as with the picker.
function launchFolderIn(grants: FolderGrants): string | null {
  const folder = launchFolderOf(process.argv);
  return folder === null ? null : grants.grant(folder);
}

const makeFolder = async (folder: string) => void (await mkdir(folder, { recursive: true }));

function settingsOf(grants: FolderGrants, picker: DialogFolderPicker, shared: SharedConfigStore): SettingsService {
  const { home } = STUDIO_PATHS;
  const appConfig = new JsonAppConfig(join(app.getPath('userData'), 'studio.json'));
  const base = { app: appConfig, shared, picker, grants, makeFolder, onLanguage: setInterfaceLanguage };
  return new SettingsService({ ...base, defaultProjectsFolder: (language) => defaultProjectsFolderIn(home, language), systemLanguage: systemLanguageOf(app.getLocale()) });
}

function keysOf(): KeyService {
  const vault = new JsonKeyVault(join(app.getPath('userData'), 'keys.json'));
  const files = new ConfigFolderKeyFiles(keyFolderIn(STUDIO_PATHS.home));
  const checker = STUDIO_PATHS.rehearsal ? new RehearsalKeyChecker() : new CoreKeyChecker();
  return new KeyService({ cipher: new SafeStorageCipher(safeStorage), vault, files, checker });
}

// gizzycera.config.json and the setup tools. The voice worker reads the install config and the models once, so a model setup
// or a voice setting closes it (the next voice job opens a new one).
function machineOf(restartVoices: () => void) {
  const shared = restartingAfterConfig(new GizzyConfigStore(STUDIO_PATHS.gizzyConfig), restartVoices);
  const tools = restartingAfterSetup(STUDIO_PATHS.rehearsal ? new RehearsalSetupTools() : new CoreSetupTools(), restartVoices);
  return { shared, tools };
}

// The rehearsal voice needs no model; the real one is never downloaded by a voice job (only from Settings).
const localVoiceOf = (setup: SetupService) => (STUDIO_PATHS.rehearsal ? async () => true : (model?: VoiceModel) => setup.localVoiceReady(model));

/** The services the IPC channels call, wired to core and to Electron; they reach the window through the slot. */
export function createServices(slot: WindowSlot<BrowserWindow>): Services {
  const [grants, voices] = [new FolderGrants(), voiceWorkOf(STUDIO_PATHS.rehearsal)];
  const { shared, tools } = machineOf(() => voices.restart());
  const [picker, keys] = [new DialogFolderPicker(() => slot.current()), keysOf()];
  const settings = settingsOf(grants, picker, shared);
  const saves = new FolderQueue(); // each folder's writes in turn: the script editor's and the media stages'
  const setup = new SetupService({ tools, shared, progress: sendTo(slot, SETUP_PROGRESS_EVENT) });
  const localVoiceReady = localVoiceOf(setup);
  const media = mediaServicesOf({ grants, settings, keys, slot, saves, voices, localVoiceReady, rehearsal: STUDIO_PATHS.rehearsal });
  return {
    projects: new ProjectService({ picker, grants, launchFolder: launchFolderIn(grants) }),
    ...scriptServicesOf({ grants, settings, keys, slot, saves, rehearsal: STUDIO_PATHS.rehearsal, home: STUDIO_PATHS.home, freeVoice: media.standInNow }),
    ...videoServicesOf({ grants, served: media.served, slot, saves, rehearsal: STUDIO_PATHS.rehearsal, home: STUDIO_PATHS.home, freeVoice: media.standInNow }),
    ...{ keys, settings, setup, grants, app: appInfoOf(STUDIO_PATHS.rehearsal) },
    ...media,
  };
}
