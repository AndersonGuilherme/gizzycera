import type { Project } from '../../../domain/project/Project.ts';
import type { VideoProps } from '../../../domain/timeline/VideoProps.ts';
import type { AssetFingerprint } from '../../ports/AssetFingerprint.ts';
import type { CaptionWriter } from '../../ports/CaptionWriter.ts';
import type { MusicLibrary } from '../../ports/MusicLibrary.ts';
import type { RenderLedger } from '../../ports/RenderLedger.ts';
import type { Renderer } from '../../ports/Renderer.ts';
import { hexDigest } from '../hexDigest.ts';
import { CheckFailed } from '../ProduceVideo.ts';
import { filesOf, type Checker, type Timelines, type VideoFiles } from '../RenderVideo.ts';
import { planOf, type EpisodeTarget } from './episodeTargets.ts';
import { episodeOf } from './PublishPart.ts';

export type { EpisodeTarget } from './episodeTargets.ts';

/**
 * `music`: the pack the build plays from (each part cut replays its track from its own start, so a part never renders
 * without it); `fingerprint` and `version`: what else an output depends on (its media files' content, the renderer);
 * `check` checks the project in the target's aspect first.
 */
export type RenderEpisodeDependencies = Readonly<{
  build: Timelines; renderer: Renderer; captions: CaptionWriter; ledger: RenderLedger; music: MusicLibrary;
  fingerprint: AssetFingerprint; version: string; check?: Checker;
}>;

/** `force` renders even an output that is current. */
export type EpisodeJob = Readonly<{ target: EpisodeTarget; onProgress?: (fraction: number) => void; force?: boolean }>;

/** The files of the target and whether its render was skipped (its props, media and renderer are the ones it was last rendered from). */
export type EpisodeRender = VideoFiles & Readonly<{ skipped: boolean }>;

// One output of the episode: the folder, its variant, the props it renders and whether it renders even when current.
type Output = Readonly<{ folder: string; variant: string; props: VideoProps; force: boolean }>;

const nothingToDo = () => undefined;

/** Renders one part of an episode (a 9:16 cut of its timeline) or the full episode (16:9), skipping an output whose props, media and renderer did not change. */
export class RenderEpisode {
  readonly #dependencies: RenderEpisodeDependencies;

  constructor(dependencies: RenderEpisodeDependencies) {
    this.#dependencies = dependencies;
  }

  async run(folder: string, project: Project, job: EpisodeJob): Promise<EpisodeRender> {
    const { build, music } = this.#dependencies;
    const episode = episodeOf(project.episode());
    const plan = planOf(job.target, episode);
    const seen = project.inAspect(plan.aspect);
    this.#check(seen);
    const props = plan.shape(await build.run(seen), { project: seen, episode, library: music });
    return this.#render({ folder, variant: plan.variant, props, force: job.force === true }, job.onProgress ?? nothingToDo);
  }

  #check(project: Project): void {
    const errors = this.#dependencies.check?.run(project).errors ?? [];
    if (errors.length > 0) throw new CheckFailed(errors);
  }

  async #render(output: Output, onProgress: (fraction: number) => void): Promise<EpisodeRender> {
    const { renderer, captions, ledger } = this.#dependencies;
    const { folder, variant, props } = output;
    const files = filesOf(folder, variant);
    const entry = { variant, hash: await this.#hashOf(folder, props) };
    if (!output.force && (await ledger.current(folder, entry))) return { ...files, skipped: true };
    await renderer.render(props, files.video, onProgress);
    // Recorded as soon as the video is there: the ledger counts an output current only with its captions file too.
    await ledger.record(folder, entry);
    await captions.write(props, files.captions);
    return { ...files, skipped: false };
  }

  async #hashOf(folder: string, props: VideoProps): Promise<string> {
    const { fingerprint, version } = this.#dependencies;
    return hexDigest('SHA-1', `${version}\n${await fingerprint.of(folder, props)}\n${JSON.stringify(props)}`);
  }
}
