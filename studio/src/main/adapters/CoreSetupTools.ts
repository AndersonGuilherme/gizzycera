import type { GpuStatus, ModelsStatus, SetupTask } from '../../shared/setup.ts';
import type { SetupJob, SetupTools } from '../ports/SetupTools.ts';
import { coreTools } from './coreModules.ts';
import { bytesIn, freeBytesOf } from './diskSpace.ts';
import { gpuStatusOf } from './gpuStatus.ts';
import { runInWorker } from './WorkerSetupRunner.ts';

const GIGABYTE = 1e9;
// Whisper q8 (~0.24 GB).
const WHISPER_BYTES = 0.24 * GIGABYTE;

/** core's setup tools: the status is read here; the long tasks run in a utility process (see WorkerSetupRunner). */
export class CoreSetupTools implements SetupTools {
  async gpu(modelsDir: string): Promise<GpuStatus> {
    // core's GPU path: CUDA on Linux x64 (WSL included), DirectML on Windows x64; elsewhere the voice runs on the CPU.
    const { gpu } = await coreTools();
    return gpuStatusOf(gpu.device(), await gpu.detect(), () => gpu.ready(modelsDir));
  }

  async models(modelsDir: string): Promise<ModelsStatus> {
    const { VOICE_MODEL_SIZES, voiceModelReady, voiceModelFolder, whisperReady } = await coreTools();
    const voiceOf = async (model: '0.6b' | '1.7b') => ({
      ready: voiceModelReady(model, modelsDir), bytes: VOICE_MODEL_SIZES[model].gigabytes * GIGABYTE, onDiskBytes: await bytesIn(voiceModelFolder(model, modelsDir)),
    });
    return {
      modelsDir,
      freeBytes: await freeBytesOf(modelsDir),
      voice: { '0.6b': await voiceOf('0.6b'), '1.7b': await voiceOf('1.7b') },
      // A stopped Whisper download starts over (see core's whisperDownload.ts): nothing of it counts.
      whisper: { ready: whisperReady(), bytes: WHISPER_BYTES, onDiskBytes: 0 },
    };
  }

  run(task: SetupTask, job: SetupJob): Promise<void> {
    return runInWorker(task, job);
  }
}
