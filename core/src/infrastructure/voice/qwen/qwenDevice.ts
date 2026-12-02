import { deviceAvailable } from '../../gpu/gpuDevice.ts';
import { usableDevice, withCpuFallback } from '../../gpu/deviceChoice.ts';
import { ortHasCuda } from '../../gpu/onnxRuntimeCuda.ts';
import { preloadCuda } from '../../gpu/preloadCuda.ts';
import { QwenSessions, type DeviceSettings } from './QwenSessions.ts';

/** Where and how the model runs; with `cuda`, the NVIDIA libraries of `modelsDir` are preloaded first. */
export type LoadSettings = DeviceSettings & Readonly<{ modelsDir: string }>;

const warn = (message: string) => console.warn(`AVISO: ${message}`);

async function opened(folder: string, settings: LoadSettings): Promise<QwenSessions> {
  if (settings.device === 'cuda') preloadCuda(settings.modelsDir);
  return QwenSessions.load(folder, settings);
}

/**
 * The model's sessions on the device asked for when it can run here (CUDA with its provider, DirectML on Windows x64),
 * on the CPU otherwise; a GPU that fails to open falls back to the CPU too (see withCpuFallback).
 */
export function openSessions(folder: string, requested: LoadSettings): Promise<QwenSessions> {
  const device = usableDevice(requested.device, () => deviceAvailable(requested.device, { cudaProvider: ortHasCuda }), warn);
  return withCpuFallback({ ...requested, device }, (settings) => opened(folder, settings), warn);
}
