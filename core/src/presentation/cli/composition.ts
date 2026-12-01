// Single composition point: only here (and in composition/, its parts) are the adapters created with `new`.
import { fileURLToPath } from 'node:url';
import { BuildTimeline } from '../../application/use-cases/BuildTimeline.ts';
import { voiceSecondsOf, type VoiceSeconds } from '../../application/use-cases/episode/voiceSeconds.ts';
import { ProduceVideo } from '../../application/use-cases/ProduceVideo.ts';
import { RenderVideo } from '../../application/use-cases/RenderVideo.ts';
import { GenerateVoices } from '../../application/use-cases/GenerateVoices.ts';
import { CheckProject } from '../../application/use-cases/CheckProject.ts';
import type { ProjectRepository } from '../../application/ports/ProjectRepository.ts';
import { CAPTION_LAYOUTS } from '../../domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../domain/project/Project.ts';
import { EnvelopeAligner } from '../../infrastructure/alignment/EnvelopeAligner.ts';
import { WhisperAligner, type Listener } from '../../infrastructure/alignment/WhisperAligner.ts';
import { WhisperListener } from '../../infrastructure/alignment/WhisperListener.ts';
import { DiskVoiceStore } from '../../infrastructure/disk/DiskVoiceStore.ts';
import { DiskProjectRepository } from '../../infrastructure/disk/DiskProjectRepository.ts';
import { SrtCaptionWriter } from '../../infrastructure/disk/SrtCaptionWriter.ts';
import { RemotionRenderer } from '../../infrastructure/render/RemotionRenderer.ts';
import { RemotionPortraits } from '../../infrastructure/render/RemotionPortraits.ts';
import { RemotionSheet } from '../../infrastructure/render/RemotionSheet.ts';
import { headlessShellIn } from '../../infrastructure/render/browserLocation.ts';
import { prebuiltBundleIn } from '../../infrastructure/render/stagedBundle.ts';
import { EspeakPhonemizer } from '../../infrastructure/phonetics/EspeakPhonemizer.ts';
import { RigCatalogFromRegistry } from '../rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../rigs/rigRegistry.ts';
import { SCENE_LIBRARY } from '../props/SceneLibraryFromCatalog.ts';
import { voiceOf, type VoiceKeys } from './composition/voices.ts';
import type { VoiceProvider } from '../../application/ports/VoiceProvider.ts';
import { OwnRecordingFirst } from '../../infrastructure/voice/OwnRecordingFirst.ts';
import type { MusicLibrary } from '../../application/ports/MusicLibrary.ts';
import { DiskMusicLibrary } from '../../infrastructure/music/DiskMusicLibrary.ts';

export function projectRepository(): ProjectRepository {
  return new DiskProjectRepository({ catalog: new RigCatalogFromRegistry(rigRegistry) });
}

const warn = (message: string) => console.log(`AVISO: ${message}`);

export function generateVoices(folder: string, project: Project): GenerateVoices {
  const listener = new WhisperListener();
  const voice = voiceOf(folder, project, { listener });
  const aligner = new WhisperAligner(new EnvelopeAligner(), listener, warn);
  return new GenerateVoices({ voice, phonemizer: new EspeakPhonemizer(), store: new DiskVoiceStore(folder), aligner });
}

/**
 * The Studio's voices: the project voice with the Studio's keys, or another voice (its rehearsal voice); a line the
 * person recorded comes from that take either way. `whisper` false aligns the words by the envelope only (no model);
 * `listener`: a Whisper already loaded (the Studio's voice worker keeps one).
 */
export type StudioVoices = Readonly<{ keys?: VoiceKeys; voice?: VoiceProvider; whisper?: boolean; listener?: Listener }>;

export function generateVoicesWith(folder: string, project: Project, options: StudioVoices): GenerateVoices {
  const listener = options.whisper === false ? undefined : (options.listener ?? new WhisperListener());
  const voice = options.voice ? new OwnRecordingFirst(options.voice, folder) : voiceOf(folder, project, { keys: options.keys, listener });
  const envelope = new EnvelopeAligner();
  const aligner = listener ? new WhisperAligner(envelope, listener, warn) : envelope;
  return new GenerateVoices({ voice, phonemizer: new EspeakPhonemizer(), store: new DiskVoiceStore(folder), aligner });
}

// The bundled music pack (core/library/music), read once: its manifest does not change while gizzy runs.
const MUSIC_FOLDER = fileURLToPath(new URL('../../../library/music', import.meta.url));
let music: MusicLibrary | undefined;
export const musicLibrary = (): MusicLibrary => (music ??= new DiskMusicLibrary(MUSIC_FOLDER));
/** The folder of the music pack's tracks, which the Studio's preview plays from. */
export const musicFolder = (): string => MUSIC_FOLDER;

/** `measured`: the recorded seconds of the voiced lines (`voiceSecondsIn`), so the part length uses the real voices. */
export function checkProject(measured?: VoiceSeconds): CheckProject {
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  return new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: SCENE_LIBRARY, music: musicLibrary(), measured });
}

/** The recorded seconds of the project's voiced lines, from its folder's voices. */
export const voiceSecondsIn = (folder: string, project: Project): Promise<VoiceSeconds> => voiceSecondsOf(project, new DiskVoiceStore(folder));

export function buildTimeline(folder: string): BuildTimeline {
  const shots = { layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new RigCatalogFromRegistry(rigRegistry), library: SCENE_LIBRARY };
  return new BuildTimeline({ store: new DiskVoiceStore(folder), music: musicLibrary(), shots });
}

// The Remotion entry point (the compositions), the package public folder (the sound effects) and the package's Chrome
// Headless Shell: all resolved from the package, so `gizzy` works from any working directory (and from Electron). The
// installed Studio's package also has the compositions bundled at package time (no webpack at run time).
const PACKAGE_FOLDER = fileURLToPath(new URL('../../..', import.meta.url));
const REMOTION = {
  entryPoint: fileURLToPath(new URL('../remotion/index.ts', import.meta.url)),
  publicFolder: fileURLToPath(new URL('../../../public', import.meta.url)),
  browserExecutable: headlessShellIn(PACKAGE_FOLDER),
  prebuilt: prebuiltBundleIn(PACKAGE_FOLDER),
};

/** The package public folder: the sound effects the video plays (`sounds/<name>.wav`), also for the Studio's preview. */
export const publicFolder = (): string => REMOTION.publicFolder;

/** The Remotion renderer of a project folder: `signal` cancels it, `frames` renders only the first ones. */
export const remotionRenderer = (folder: string, signal?: AbortSignal, frames?: number): RemotionRenderer =>
  new RemotionRenderer(REMOTION, folder, { signal, frames, music: musicLibrary() });

/**
 * The Studio's render options: `variant` names other output files (the other aspect); `frames` renders only the first
 * ones; `checked` checks the project being rendered first (an error stops the render).
 */
export type VideoOutput = Readonly<{ variant?: string; frames?: number; checked?: boolean }>;

/** `signal` (optional): aborting it cancels the render, as the Studio's cancel button does. */
export function renderVideo(folder: string, signal?: AbortSignal, output: VideoOutput = {}): RenderVideo {
  const renderer = remotionRenderer(folder, signal, output.frames);
  const check = output.checked ? { check: checkProject() } : {};
  return new RenderVideo({ build: buildTimeline(folder), renderer, captions: new SrtCaptionWriter(), variant: output.variant, ...check });
}

export function produceVideo(folder: string): ProduceVideo {
  const voices = (project: Project) => generateVoices(folder, project);
  return new ProduceVideo({ repository: projectRepository(), check: checkProject(), voices, render: renderVideo(folder) });
}

export function characterSheet(): RemotionSheet {
  return new RemotionSheet(REMOTION);
}

/** The ready characters' portraits in one picture (the Studio's cast picker). */
export function castPortraits(): RemotionPortraits {
  return new RemotionPortraits(REMOTION);
}
