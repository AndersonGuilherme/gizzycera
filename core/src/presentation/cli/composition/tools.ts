// Part of the composition point (see composition.ts): the install tools behind `gizzy setup`, `gizzy models`, `gizzy gpu`
// and `gizzy sounds`. The heavy modules (onnxruntime, transformers) are imported only by the tool that needs them.
import { fileURLToPath } from 'node:url';
import { Audio } from '../../../domain/speech/Audio.ts';
import { downloadWhisperModel, whisperDownloaded } from '../../../infrastructure/alignment/whisperDownload.ts';
import type { DownloadProgress } from '../../../infrastructure/download/resumableDownload.ts';
import { cudaLibrariesReady, installGpu } from '../../../infrastructure/gpu/cudaLibraries.ts';
import { detectGpu } from '../../../infrastructure/gpu/gpuDetection.ts';
import { gpuDeviceOf, gpuReadyOf, type GpuDevice } from '../../../infrastructure/gpu/gpuDevice.ts';
import type { GpuInfo } from '../../../infrastructure/gpu/nvidiaGpu.ts';
import { ortHasCuda, requiredCudaMajor } from '../../../infrastructure/gpu/onnxRuntimeCuda.ts';
import { writeSounds } from '../../../infrastructure/sound/writeSounds.ts';
import { downloadModel, ensureModel, modelReady } from '../../../infrastructure/voice/qwen/modelDownload.ts';
import { modelFolder } from '../../../infrastructure/voice/qwen/qwenModels.ts';
import { QWEN_MODELS, QWEN_RATE, repositoryOf } from '../../../infrastructure/voice/qwen/qwenModels.ts';
import { toWav } from '../../../infrastructure/voice/wav.ts';
import type { GizzyConfig } from './install.ts';

export type { GpuInfo } from '../../../infrastructure/gpu/nvidiaGpu.ts';
export type { GpuDevice } from '../../../infrastructure/gpu/gpuDevice.ts';
export type { DownloadProgress } from '../../../infrastructure/download/resumableDownload.ts';
export { QWEN_MODELS as VOICE_MODEL_SIZES, QWEN_VOICES } from '../../../infrastructure/voice/qwen/qwenModels.ts';

type Log = (message: string) => void;
type Progress = (progress: DownloadProgress) => void;
/** What the setup needs of the local voice: a test line and the voice samples. */
export type LocalVoice = Readonly<{
  generate(text: string, options: Readonly<{ speaker: string; language?: string; instruct?: string; seed?: number }>): Promise<Float32Array>;
  availableSpeakers(): string[];
}>;

export const SOUNDS_FOLDER = fileURLToPath(new URL('../../../../public/sounds', import.meta.url));

// The card does not change while the app runs: it is looked for once (PowerShell on Windows takes a moment).
let detected: Promise<GpuInfo | null> | undefined;

/** The graphics card: CUDA on Linux x64 (downloaded once), DirectML on Windows x64 (ships with ONNX Runtime). */
export const gpu = {
  /** The GPU path of this machine ('cuda', 'dml'), or null when the voice only uses the processor here. */
  device: (): GpuDevice | null => gpuDeviceOf(),
  detect: (): Promise<GpuInfo | null> => (detected ??= detectGpu()),
  /** DirectML needs nothing; CUDA downloads its provider and the NVIDIA libraries. */
  install: async (modelsDir: string, log: Log, onProgress?: Progress): Promise<void> => {
    if (gpuDeviceOf() === 'cuda') await installGpu(modelsDir, log, onProgress);
  },
  info: async () => ({ device: gpuDeviceOf(), gpu: await gpu.detect(), providerCuda: ortHasCuda(), cuda: ortHasCuda() ? requiredCudaMajor() : null }),
  /** Whether the voice can run on the GPU now: DirectML always; CUDA once its provider and libraries are installed. */
  ready: (modelsDir: string): boolean => gpuReadyOf(gpuDeviceOf(), () => ortHasCuda() && cudaLibrariesReady(modelsDir)),
};

/** Downloads the configured voice model (once); returns its folder. */
export function downloadVoiceModel(config: GizzyConfig, log: Log): Promise<string> {
  return ensureModel(repositoryOf(config.model), config.modelsDir, log);
}

/** Whether a voice model was downloaded to the end into `modelsDir`. */
export const voiceModelReady = (model: GizzyConfig['model'], modelsDir: string): boolean => modelReady(repositoryOf(model), modelsDir);

/** The folder of a voice model in `modelsDir` (the Studio counts the bytes already there). */
export const voiceModelFolder = (model: GizzyConfig['model'], modelsDir: string): string => modelFolder(repositoryOf(model), modelsDir);

/** The same download with the bytes of the whole model (the Studio's progress bar). */
export function downloadVoiceModelWithProgress(config: Pick<GizzyConfig, 'model' | 'modelsDir'>, onProgress: (receivedBytes: number, totalBytes: number) => void): Promise<string> {
  return downloadModel(repositoryOf(config.model), config.modelsDir, { log: () => undefined, onProgress });
}

export async function openLocalVoice(config: GizzyConfig): Promise<LocalVoice> {
  const { loadQwen } = await import('../../../infrastructure/voice/QwenVoice.ts');
  return loadQwen(config);
}

export const wavOf = (samples: Float32Array): Buffer => toWav(Audio.of(samples, QWEN_RATE));
export const secondsOf = (samples: Float32Array): number => samples.length / QWEN_RATE;
export const modelGigabytes = (model: GizzyConfig['model']): number => QWEN_MODELS[model].gigabytes;

/**
 * Downloads Whisper (~250 MB, the pronunciation check) into the transformers cache; `onProgress`: each file's bytes.
 * A stopped download leaves nothing half-written in the cache (see whisperDownload.ts).
 */
export function downloadWhisper(onProgress?: Progress): Promise<void> {
  return downloadWhisperModel({ onProgress });
}

/** Whether Whisper is already downloaded (checked without loading transformers). */
export const whisperReady = (): boolean => whisperDownloaded();

export const synthesizeSounds = (folder: string = SOUNDS_FOLDER): Promise<string[]> => writeSounds(folder);
