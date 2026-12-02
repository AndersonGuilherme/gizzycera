import type { KeyCheck, KeyProvider, KeysStatus, KeyStorage } from './accounts.ts';
import type { Aspect, RenderCut, RenderedFiles, RenderJobStatus, RenderProgress, Result } from './contract.ts';
import type { EpisodeDocument } from './episode.ts';
import type { SeriesEntry, SeriesJson } from './series.ts';
import type { FolderSource, Settings, SettingsPatch, TourId } from './settings.ts';
import type { GpuStatus, ModelsStatus, SetupTask, TaskProgress } from './setup.ts';
import type { GeneratedScript, IdeaFields, Portraits, Presets, ProjectListing, ScriptEstimate, ScriptProgress } from './projects.ts';
import type { EditorReport, SceneProblem, ScriptDocument, ScriptJson, Vocabulary } from './script.ts';

import type { MediaApi } from './mediaApi.ts';
import type { UpdateNotice } from './updates.ts';
import type { AiDraft, RevisedScript, RevisionRequest } from './scriptAi.ts';
import type { MusicCatalog, MusicChoice } from './music.ts';
import type { Audience, Motion, Pacing, VideoDocument } from './video.ts';

type Reply<T> = Promise<Result<T>>;

/** What the preload exposes as `window.gizzy`: every call goes to the main process, which validates it. */
export type GizzyApi = MediaApi & Readonly<{
  projects: Readonly<{
    pick(): Reply<string | null>;
    launched(): Reply<string | null>;
    /** Calls `listener` when a later launch of the app names a project (ask `launched` again); returns the stop function. */
    onLaunched(listener: () => void): () => void;
    list(): Reply<readonly ProjectListing[]>;
    create(idea: IdeaFields): Reply<string>;
    duplicate(folder: string): Reply<string>;
    trash(folder: string): Reply<true>;
    forget(folder: string): Reply<true>;
  }>;
  ideas: Readonly<{
    presets(): Reply<Presets>;
    portraits(): Reply<Portraits | null>;
  }>;
  script: Readonly<{
    estimate(idea: IdeaFields): Reply<ScriptEstimate>;
    generate(idea: IdeaFields): Reply<GeneratedScript>;
    cancel(): Reply<boolean>;
    /** Calls `listener` before each call of the running generation; returns the function that stops listening. */
    onProgress(listener: (progress: ScriptProgress) => void): () => void;
    read(folder: string): Reply<ScriptDocument>;
    save(folder: string, script: ScriptJson): Reply<EditorReport>;
    check(folder: string): Reply<EditorReport>;
    vocabulary(): Reply<Vocabulary>;
    checkScene(scene: unknown): Reply<readonly SceneProblem[]>;
  }>;
  /** "Gerar com IA" in the Script tab (progress on `script.onProgress`, one text AI run at a time). */
  scriptAi: Readonly<{
    estimate(request: RevisionRequest): Reply<ScriptEstimate>;
    run(request: RevisionRequest): Reply<RevisedScript>;
    cancel(): Reply<boolean>;
  }>;
  /** The drafts failed AI runs leave in the projects folder. */
  drafts: Readonly<{
    list(): Reply<readonly AiDraft[]>;
    open(folder: string): Reply<true>;
    trash(folder: string): Reply<true>;
  }>;
  video: Readonly<{
    /** `cut`: an episode's part (9:16) or full episode (16:9) instead of the video as it is. */
    render(folder: string, aspect: Aspect, cut?: RenderCut): Reply<RenderedFiles>;
    /** Cancels the render of that folder (false when that folder is not rendering). */
    cancel(folder: string): Reply<boolean>;
    /** The render running now (another screen or project may have started it), or null. */
    status(): Reply<RenderJobStatus | null>;
    /** Calls `listener` on each progress step of the running render; returns the function that stops listening. */
    onProgress(listener: (progress: RenderProgress) => void): () => void;
    /** "Montar" and everything the Video stage shows, in `aspect` (the project's own when absent). */
    preview(folder: string, aspect?: Aspect): Reply<VideoDocument>;
    /** Writes the motion to project.json (a project setting: how much the camera may move). */
    setMotion(folder: string, motion: Motion): Reply<true>;
    /** Writes the audience to project.json (undefined takes it out): who watches, and so the pace of the voices. */
    setAudience(folder: string, audience: Audience | undefined): Reply<true>;
    /** Writes the cut pace to project.json (undefined takes it out: the audience's default pace). */
    setPacing(folder: string, pacing: Pacing | undefined): Reply<true>;
    /** Writes the music bed to project.json (undefined takes it out: the audience's default track plays). */
    setMusic(folder: string, music: MusicChoice | undefined): Reply<true>;
    openFolder(folder: string): Reply<true>;
    copyCaptions(folder: string, aspect: Aspect): Reply<true>;
    exportCaptions(folder: string, aspect: Aspect): Reply<string | null>;
  }>;
  /** The parts of a long video (episode.json): read (null without one), a part marked published, the episode written. */
  episode: Readonly<{
    read(folder: string): Reply<EpisodeDocument | null>;
    publish(folder: string, part: number): Reply<EpisodeDocument>;
    save(folder: string, episode: unknown): Reply<true>;
  }>;
  /** The series of the projects folder: listed by name; a save without an id makes a new one (core checks it). */
  series: Readonly<{
    list(): Reply<readonly SeriesEntry[]>;
    save(series: SeriesJson, id?: string): Reply<SeriesEntry>;
  }>;
  /** The music pack for a project and the person's own file, copied into the project. */
  music: Readonly<{
    catalog(folder: string): Reply<MusicCatalog>;
    /** The system dialog, then a copy in the project's `music/`: its path in the project, or null when closed. */
    importFile(folder: string): Reply<string | null>;
  }>;
  /** The key goes in and never comes back out: there is no call that reads it. */
  keys: Readonly<{
    set(provider: KeyProvider, key: string): Reply<KeyStorage>;
    remove(provider: KeyProvider): Reply<boolean>;
    status(): Reply<KeysStatus>;
    test(provider: KeyProvider): Reply<KeyCheck>;
  }>;
  settings: Readonly<{
    get(): Reply<Settings>;
    update(patch: SettingsPatch): Reply<Settings>;
    projectsFolder(source: FolderSource): Reply<Settings>;
    modelsFolder(source: FolderSource): Reply<Settings>;
    finish(): Reply<Settings>;
    tourSeen(tour: TourId): Reply<Settings>;
    resetTours(): Reply<Settings>;
    /** The wizard step the person moved to: saved, so the next launch resumes there. */
    setupStep(step: number): Reply<Settings>;
  }>;
  /** The running version and a newer published one (asked once per run; null offline or when there is none). */
  app: Readonly<{
    version(): Reply<string>;
    update(): Reply<UpdateNotice | null>;
    /** Opens this system's installer or the release page in the browser. */
    openUpdate(): Reply<true>;
    /** Opens the service's official page where an API key is made, in the browser. */
    openKeyPage(provider: KeyProvider): Reply<true>;
  }>;
  setup: Readonly<{
    gpu(): Reply<GpuStatus>;
    models(): Reply<ModelsStatus>;
    run(task: SetupTask): Reply<true>;
    stop(task: SetupTask): Reply<boolean>;
    /** Calls `listener` on each progress step of any running setup task; returns the function that stops listening. */
    onProgress(listener: (progress: TaskProgress) => void): () => void;
  }>;
}>;
