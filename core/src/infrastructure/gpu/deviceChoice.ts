import type { GpuDevice, VoiceDevice } from './gpuDevice.ts';

type Warn = (message: string) => void;
type Settings = Readonly<{ device: VoiceDevice; threads: number }>;

const UNAVAILABLE: Readonly<Record<GpuDevice, string>> = {
  cuda: 'GPU não configurada: rodando na CPU (rode `gizzy gpu install`)',
  dml: 'DirectML só existe no Windows x64: rodando na CPU',
};

/**
 * The device the voice really runs on: `cuda` needs the ONNX Runtime CUDA provider (installed by `gizzy gpu install`),
 * `dml` a Windows x64 PC; without them the voice runs on the CPU and says so, instead of failing on the missing provider.
 */
export function usableDevice(device: VoiceDevice, available: () => boolean, warn: Warn): VoiceDevice {
  if (device === 'cpu' || available()) return device;
  warn(UNAVAILABLE[device]);
  return 'cpu';
}

/**
 * Opens the voice on its device; when a GPU fails to open (an old driver, no DirectX 12, missing libraries...), opens
 * it again on the CPU with a warning, so the voice always works. A failure on the CPU itself is a real error.
 */
export async function withCpuFallback<T, S extends Settings>(settings: S, open: (settings: S) => Promise<T>, warn: Warn): Promise<T> {
  if (settings.device === 'cpu') return open(settings);
  try {
    return await open(settings);
  } catch (error) {
    warn(`a placa de vídeo falhou (${String((error as Error).message ?? error).split('\n')[0]}): rodando na CPU`);
    return open({ ...settings, device: 'cpu' });
  }
}
