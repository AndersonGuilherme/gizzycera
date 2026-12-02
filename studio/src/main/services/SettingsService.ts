import type { InterfaceLanguage } from '../../shared/i18n/translate.ts';
import { ALL_AI_ON, type FolderSource, type Settings, type SettingsPatch, type TourId } from '../../shared/settings.ts';
import type { FolderPicker } from '../ports/FolderPicker.ts';
import type { AppConfig, AppConfigStore, SharedConfigStore, SharedSettings } from '../ports/SettingsStores.ts';
import type { FolderGrants } from './FolderGrants.ts';

/**
 * `makeFolder` creates a folder (and its parents); `defaultProjectsFolder` is the suggested one in an interface
 * language; `systemLanguage` is the first-run language (from the system's); `onLanguage` switches the main process texts.
 */
type Dependencies = Readonly<{
  app: AppConfigStore;
  shared: SharedConfigStore;
  picker: FolderPicker;
  grants: FolderGrants;
  makeFolder: (folder: string) => Promise<void>;
  defaultProjectsFolder: (language: InterfaceLanguage) => string;
  systemLanguage: InterfaceLanguage;
  onLanguage: (language: InterfaceLanguage) => void;
}>;

const firstRun = (language: InterfaceLanguage): AppConfig => ({
  language, projectsFolder: null, providers: { text: 'anthropic', image: 'openai', voice: 'qwen' }, aiUse: ALL_AI_ON, firstRunDone: false, toursSeen: [], setupStep: 0,
});

const sharedPatchOf = ({ device, model, remotionLicense }: SettingsPatch): Partial<SharedSettings> =>
  Object.fromEntries(Object.entries({ device, model, remotionLicense }).filter(([, value]) => value !== undefined));

/**
 * The first-run and Settings choices. The Studio's own ones go to its userData; the ones the CLI also reads (models
 * folder, device, model, Remotion license) go to gizzycera.config.json through core's config, so both always agree.
 * Folders are chosen only by the default or the system dialog, and the projects folder is granted to the window.
 */
export class SettingsService {
  readonly #dependencies: Dependencies;
  // The changes run one after the other: two made at once (a quick double click) must not overwrite each other.
  #queue: Promise<unknown> = Promise.resolve();

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  /** At start: the saved language and projects folder take effect. */
  async restore(): Promise<Settings> {
    const app = await this.#app();
    this.#dependencies.onLanguage(app.language);
    if (app.projectsFolder !== null) this.#dependencies.grants.grant(app.projectsFolder);
    return this.get();
  }

  async get(): Promise<Settings> {
    const app = await this.#app();
    const shared = await this.#dependencies.shared.read();
    const { firstRunDone, ...own } = app;
    return { ...own, ...shared, firstRun: !firstRunDone, defaultProjectsFolder: this.#dependencies.defaultProjectsFolder(own.language) };
  }

  update(patch: SettingsPatch): Promise<Settings> {
    return this.#exclusive(() => this.#update(patch));
  }

  projectsFolder(source: FolderSource): Promise<Settings> {
    return this.#exclusive(() => this.#projectsFolder(source));
  }

  modelsFolder(source: FolderSource): Promise<Settings> {
    return this.#exclusive(() => this.#modelsFolder(source));
  }

  finish(): Promise<Settings> {
    return this.#changeApp((app) => ({ ...app, firstRunDone: true }));
  }

  /** The wizard step the person moved to: saved at once, so closing the app anywhere resumes there. */
  setupStep(step: number): Promise<Settings> {
    return this.#changeApp((app) => ({ ...app, setupStep: step }));
  }

  /** A tour finished or skipped: it does not start by itself again. */
  tourSeen(tour: TourId): Promise<Settings> {
    return this.#changeApp((app) => ({ ...app, toursSeen: [...new Set([...app.toursSeen, tour])] }));
  }

  /** "Mostrar tutoriais de novo": every tour starts by itself again. */
  resetTours(): Promise<Settings> {
    return this.#changeApp((app) => ({ ...app, toursSeen: [] }));
  }

  #changeApp(change: (app: AppConfig) => AppConfig): Promise<Settings> {
    return this.#exclusive(async () => {
      await this.#saveApp(change(await this.#app()));
      return this.get();
    });
  }

  #exclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #update(patch: SettingsPatch): Promise<Settings> {
    const app = await this.#app();
    const [providers, aiUse] = [{ ...app.providers, ...patch.providers }, { ...app.aiUse, ...patch.aiUse }];
    await this.#saveApp({ ...app, language: patch.language ?? app.language, providers, aiUse });
    const shared = sharedPatchOf(patch);
    // gizzycera.config.json is written only when one of its own keys changes (the language is the Studio's alone).
    if (Object.keys(shared).length > 0) await this.#dependencies.shared.write(shared);
    if (patch.language) this.#dependencies.onLanguage(patch.language);
    return this.get();
  }

  async #projectsFolder(source: FolderSource): Promise<Settings> {
    const { defaultProjectsFolder, grants } = this.#dependencies;
    const { language } = await this.#app();
    const folder = source === 'pick' ? await this.#dependencies.picker.pickFolder() : defaultProjectsFolder(language);
    if (folder === null) return this.get();
    await this.#dependencies.makeFolder(folder);
    await this.#saveApp({ ...(await this.#app()), projectsFolder: grants.grant(folder) });
    return this.get();
  }

  async #modelsFolder(source: FolderSource): Promise<Settings> {
    const { shared, picker } = this.#dependencies;
    const folder = source === 'pick' ? await picker.pickFolder() : (await shared.defaults()).modelsDir;
    if (folder === null) return this.get();
    await this.#dependencies.makeFolder(folder);
    await shared.write({ modelsDir: folder });
    return this.get();
  }

  async #app(): Promise<AppConfig> {
    return (await this.#dependencies.app.read()) ?? firstRun(this.#dependencies.systemLanguage);
  }

  #saveApp(config: AppConfig): Promise<void> {
    return this.#dependencies.app.write(config);
  }
}
