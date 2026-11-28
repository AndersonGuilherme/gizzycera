import type { IdeaJson } from '../../domain/idea/Idea.ts';
import type { ProjectVoice } from '../../domain/project/Project.ts';

/** One character file, `cast/<id>.json`. */
export type CastFile = Readonly<{ id: string } & Record<string, unknown>>;

/** The files of a project folder, as JSON: `idea.json` (a project written by hand may have none), `project.json`, `script.json` and `cast/`. */
export type ProjectFiles = Readonly<{
  idea?: IdeaJson;
  project: Readonly<Record<string, unknown>>;
  script: unknown;
  cast: readonly CastFile[];
}>;

/** A project already on disk, as JSON: `idea.json` when there is one, `project.json` and the files of its cast. */
export type StoredProject = Readonly<{ idea?: unknown; project: Readonly<Record<string, unknown>>; cast: readonly CastFile[] }>;

/** The last answer of a generation that never became valid, and its problems. */
export type FailedDraft = Readonly<{ answer: string; problems: readonly string[] }>;

/** Reads and writes the project folders the AI creates. */
export interface ProjectFolder {
  /** The stored `idea.json`, as JSON (the Idea validates it); a readable error when it is missing or not JSON. */
  readIdea(folder: string): Promise<unknown>;
  /** The `voice` of the folder's `project.json`, to keep it when the script is regenerated; undefined without one. */
  storedVoice(folder: string): Promise<ProjectVoice | undefined>;
  /** The project as it is on disk (for a revision of its script); a readable error when project.json cannot be read. */
  storedProject(folder: string): Promise<StoredProject>;
  /** Writes the files to a scratch folder, runs `use` on it and removes it (the draft never touches the project). */
  staged<T>(files: ProjectFiles, use: (folder: string) => Promise<T>): Promise<T>;
  /** Writes the files into the project folder (creating it), replacing the ones with the same name. */
  save(folder: string, files: ProjectFiles): Promise<void>;
  /** Keeps a failed draft next to the project folder, never inside it, and returns where it went. */
  keepFailed(folder: string, draft: FailedDraft): Promise<string>;
}
