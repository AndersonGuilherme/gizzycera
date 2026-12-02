import type { MotionMode } from '../../domain/camera/MotionMode.ts';
import type { EpisodeJson } from '../../domain/episode/episodeTypes.ts';
import type { IdeaJson } from '../../domain/idea/Idea.ts';
import type { MusicChoice } from '../../domain/music/MusicSettings.ts';
import type { Audience } from '../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../domain/project/Project.ts';

/** One character file, `cast/<id>.json`. */
export type CastFile = Readonly<{ id: string } & Record<string, unknown>>;

/**
 * The files of a project folder, as JSON: `idea.json` (a project written by hand may have none), `project.json`,
 * `script.json`, `cast/` and, for a long episode, `episode.json`.
 */
export type ProjectFiles = Readonly<{
  idea?: IdeaJson;
  project: Readonly<Record<string, unknown>>;
  script: unknown;
  cast: readonly CastFile[];
  episode?: EpisodeJson;
  /** The series file project.json names, for a draft checked in a scratch folder (written there only, never into a project). */
  series?: unknown;
}>;

/** The person's settings of a project.json kept when its script is regenerated (only the ones it has). */
export type KeptSettings = Readonly<{ audience?: Audience; motion?: MotionMode; music?: MusicChoice }>;
/**
 * A project already on disk, as JSON: `idea.json` and `episode.json` when there are, `project.json`, the files of its
 * cast and the series file project.json names (when it can be read).
 */
export type StoredProject = Readonly<{ idea?: unknown; episode?: unknown; series?: unknown; project: Readonly<Record<string, unknown>>; cast: readonly CastFile[] }>;

/** The last answer of a generation that never became valid, and its problems. */
export type FailedDraft = Readonly<{ answer: string; problems: readonly string[] }>;

/** Reads and writes the project folders the AI creates. */
export interface ProjectFolder {
  /** The stored `idea.json`, as JSON (the Idea validates it); a readable error when it is missing or not JSON. */
  readIdea(folder: string): Promise<unknown>;
  /** The `voice` of the folder's `project.json`, to keep it when the script is regenerated; undefined without one. */
  storedVoice(folder: string): Promise<ProjectVoice | undefined>;
  /** The valid `audience` and `motion` of the folder's `project.json`, to keep them too; empty without them. */
  storedSettings(folder: string): Promise<KeptSettings>;
  /** The folder's `episode.json`, as JSON; undefined when it is missing or not JSON (a regeneration keeps its published parts). */
  storedEpisode(folder: string): Promise<unknown>;
  /** The project as it is on disk (for a revision of its script); a readable error when project.json cannot be read. */
  storedProject(folder: string): Promise<StoredProject>;
  /** Writes the files to a scratch folder, runs `use` on it and removes it (the draft never touches the project). */
  staged<T>(files: ProjectFiles, use: (folder: string) => Promise<T>): Promise<T>;
  /** Writes the files into the project folder (creating it), replacing the ones with the same name. */
  save(folder: string, files: ProjectFiles): Promise<void>;
  /** Keeps a failed draft next to the project folder, never inside it, and returns where it went. */
  keepFailed(folder: string, draft: FailedDraft): Promise<string>;
}
