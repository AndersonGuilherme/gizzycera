import type { Project } from '../../domain/project/Project.ts';
import type { VideoProps } from '../../domain/timeline/VideoProps.ts';
import type { CaptionWriter } from '../ports/CaptionWriter.ts';
import type { Renderer } from '../ports/Renderer.ts';
import type { CheckReport } from './CheckProject.ts';
import { CheckFailed } from './ProduceVideo.ts';

/** Where a project's video and captions go, inside its folder (`output/` is gitignored). */
export type VideoFiles = Readonly<{ video: string; captions: string }>;
/** What builds the video props of a project. */
export type Timelines = Readonly<{ run(project: Project): Promise<VideoProps> }>;
/** What checks a project before it is rendered. */
export type Checker = Readonly<{ run(project: Project): CheckReport }>;
/**
 * `variant` (optional) names other files for the same project, such as `9x16` for the other aspect; `check`
 * (optional) checks the very project being rendered first (the Studio: nothing changes between its check and render).
 */
type Dependencies = Readonly<{ build: Timelines; renderer: Renderer; captions: CaptionWriter; variant?: string; check?: Checker }>;

const nothingToDo = () => undefined;

/** The video and captions of a variant, relative to the project folder: the one naming rule (the Studio lists them too). */
export function outputFilesOf(variant: string | undefined): VideoFiles {
  const suffix = variant === undefined ? '' : `-${variant}`;
  return { video: `output/video${suffix}.mp4`, captions: `output/captions${suffix}.srt` };
}

// Plain text paths: the application does not import node:path; `/` works on every system Node runs on.
/** The video and captions of a variant inside the project folder. */
export function filesOf(folder: string, variant: string | undefined): VideoFiles {
  const project = folder.replace(/[/\\]+$/, '');
  const { video, captions } = outputFilesOf(variant);
  return { video: `${project}/${video}`, captions: `${project}/${captions}` };
}

/** Builds the timeline of a loaded project (its voices already saved), renders the video and writes the captions. */
export class RenderVideo {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async run(folder: string, project: Project, onProgress: (fraction: number) => void = nothingToDo): Promise<VideoFiles> {
    const { build, renderer, captions, variant, check } = this.#dependencies;
    const errors = check?.run(project).errors ?? [];
    if (errors.length > 0) throw new CheckFailed(errors);
    const files = filesOf(folder, variant);
    const props = await build.run(project);
    await renderer.render(props, files.video, onProgress);
    await captions.write(props, files.captions);
    return files;
  }
}
