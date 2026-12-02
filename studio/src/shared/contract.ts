// The contract between the main process and the window: channel names and the data each one carries.
// Plain types and constants only (no zod, no electron): the preload and the renderer import it too.
import type { KeyCheck, KeyProvider, KeysStatus, KeyStorage } from './accounts.ts';
import type { FolderSource, Settings, SettingsPatch, TourId } from './settings.ts';
import type { GpuStatus, ModelsStatus, SetupTask } from './setup.ts';
import type { GeneratedScript, IdeaFields, Portraits, Presets, ProjectListing, ScriptEstimate } from './projects.ts';
import type { EditorReport, SceneProblem, ScriptDocument, ScriptJson, Vocabulary } from './script.ts';

import type { CastChannels } from './cast.ts';
import type { ScenarioChannels } from './scenarios.ts';
import type { VoiceChannels } from './voices.ts';
import type { VideoChannels } from './video.ts';
import type { MusicChannels } from './music.ts';
import type { ScriptAiChannels } from './scriptAi.ts';
import type { EpisodeChannels } from './episode.ts';
import type { SeriesChannels } from './series.ts';
import type { AppChannels } from './updates.ts';

export { KEY_PROVIDERS, type KeyProvider } from './accounts.ts';

export const ASPECTS = ['9:16', '16:9'] as const;
export type Aspect = (typeof ASPECTS)[number];


/**
 * `details`: one readable line per problem (for example, each invalid field of a project); `path`: a file or folder
 * the failure left for the person (the draft of a script generation that never became valid). `needs-setup`: something
 * is missing that only Settings installs (the window offers a button to it).
 */
export type FailureCode = 'invalid-request' | 'invalid-project' | 'needs-setup' | 'busy' | 'cancelled' | 'unavailable' | 'failed';
export type Failure = Readonly<{ code: FailureCode; message: string; details: readonly string[]; path?: string }>;
export type Result<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; failure: Failure }>;

/** A problem of the check: `line` is the line id (empty for the whole project). */
export type CheckProblem = Readonly<{ line: string; message: string }>;
export type CheckReport = Readonly<{ errors: readonly CheckProblem[]; warnings: readonly CheckProblem[] }>;

/** `skipped`: an episode's cut core found current (its props, media and renderer unchanged), so nothing was rendered. */
export type RenderedFiles = Readonly<{ video: string; captions: string; skipped?: true }>;
/** What of an episode to render: one part (a 9:16 cut of its timeline) or the full episode (16:9); none: the video as it is. */
export type RenderCut = Readonly<{ part: number }> | Readonly<{ full: true }>;
/** One progress step of the running render, naming it (its folder, aspect and, for an episode, its cut). */
export type RenderProgress = Readonly<{ folder: string; aspect: Aspect; cut?: RenderCut; fraction: number }>;
/** The render running in the main process: its folder, aspect, cut and progress (null while it prepares, before a frame). */
export type RenderJobStatus = Readonly<{ folder: string; aspect: Aspect; cut?: RenderCut; fraction: number | null }>;

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;
type Nothing = Readonly<Record<string, never>>;
type FolderRequest = Readonly<{ folder: string }>;
type ProviderRequest = Readonly<{ provider: KeyProvider }>;
type SourceRequest = Readonly<{ source: FolderSource }>;
type TaskRequest = Readonly<{ task: SetupTask }>;
type IdeaRequest = Readonly<{ idea: IdeaFields }>;

/** Every channel the window may invoke: what it sends and what it gets back (always wrapped in a `Result`). */
export type Channels = CastChannels & ScenarioChannels & VoiceChannels & VideoChannels & MusicChannels & ScriptAiChannels & EpisodeChannels & SeriesChannels & AppChannels & Readonly<{
  'projects.pick': Channel<Nothing, string | null>;
  /** The folder given on the command line (`--project=<folder>`, of this launch or of a later one), or null. */
  'projects.launched': Channel<Nothing, string | null>;
  /** Renders in that aspect (the other one gets its own files), or an episode's cut in its own aspect, after "montar" and the check; progress on `video.progress`. */
  'video.render': Channel<FolderRequest & Readonly<{ aspect: Aspect; cut?: RenderCut }>, RenderedFiles>;
  /** Cancels the render of that folder (false when it is not rendering). */
  'video.cancel': Channel<FolderRequest, boolean>;
  /** The render running now, if any: a screen shown again (another tab, another project, Settings) re-attaches to it. */
  'video.status': Channel<Nothing, RenderJobStatus | null>;
  /** Where the key went: the system keychain, or the 600-mode file when there is none. */
  'keys.set': Channel<ProviderRequest & Readonly<{ key: string }>, KeyStorage>;
  'keys.remove': Channel<ProviderRequest, boolean>;
  'keys.status': Channel<Nothing, KeysStatus>;
  /** One tiny real call with the saved key (a single attempt); services without a check answer `unavailable`. */
  'keys.test': Channel<ProviderRequest, KeyCheck>;
  'settings.get': Channel<Nothing, Settings>;
  'settings.update': Channel<SettingsPatch, Settings>;
  'settings.projectsFolder': Channel<SourceRequest, Settings>;
  'settings.modelsFolder': Channel<SourceRequest, Settings>;
  /** Ends the first-run wizard: from then on the app opens on the Studio. */
  'settings.finish': Channel<Nothing, Settings>;
  /** A guided tour finished or skipped (kept in the Studio's userData, never in a project). */
  'settings.tourSeen': Channel<Readonly<{ tour: TourId }>, Settings>;
  /** The wizard step the person moved to (the next launch resumes there). */
  'settings.setupStep': Channel<Readonly<{ step: number }>, Settings>;
  /** "Mostrar tutoriais de novo" in Settings. */
  'settings.resetTours': Channel<Nothing, Settings>;
  'gpu.status': Channel<Nothing, GpuStatus>;
  'models.status': Channel<Nothing, ModelsStatus>;
  /** Runs a setup task to the end (progress on `setup.progress`); a stopped task answers `cancelled`. */
  'setup.run': Channel<TaskRequest, true>;
  'setup.stop': Channel<TaskRequest, boolean>;
  /** The projects of the projects folder plus the folders opened from elsewhere, newest first. */
  'projects.list': Channel<Nothing, readonly ProjectListing[]>;
  /** A new project to write by hand, in the projects folder: answers its folder. */
  'projects.create': Channel<IdeaRequest, string>;
  /** A copy next to the project (without its rendered output): answers the copy's folder. */
  'projects.duplicate': Channel<FolderRequest, string>;
  /** Moves a project of the projects folder to the system trash (never a folder opened from elsewhere). */
  'projects.trash': Channel<FolderRequest, true>;
  /** "Remover da lista": a folder opened from elsewhere leaves the list; nothing is deleted. */
  'projects.forget': Channel<FolderRequest, true>;
  'ideas.presets': Channel<Nothing, Presets>;
  /** The ready characters' portraits (drawn once, then kept); null when they cannot be drawn. */
  'ideas.portraits': Channel<Nothing, Portraits | null>;
  'script.estimate': Channel<IdeaRequest, ScriptEstimate>;
  /** Writes a new project with the text AI chosen in Settings (progress on `script.progress`); cancellable. */
  'script.generate': Channel<IdeaRequest, GeneratedScript>;
  'script.cancel': Channel<Nothing, boolean>;
  'script.read': Channel<FolderRequest, ScriptDocument>;
  /** Writes script.json (atomically) and answers the check and the stages. */
  'script.save': Channel<FolderRequest & Readonly<{ script: ScriptJson }>, EditorReport>;
  'script.check': Channel<FolderRequest, EditorReport>;
  'script.vocabulary': Channel<Nothing, Vocabulary>;
  'script.checkScene': Channel<Readonly<{ scene: unknown }>, readonly SceneProblem[]>;
}>;

export type ChannelName = keyof Channels;
export type RequestOf<Name extends ChannelName> = Channels[Name]['request'];
export type ResponseOf<Name extends ChannelName> = Channels[Name]['response'];

/** The one event the main process pushes to the window: how far the running render is. */
export const RENDER_PROGRESS_EVENT = 'video.progress';
