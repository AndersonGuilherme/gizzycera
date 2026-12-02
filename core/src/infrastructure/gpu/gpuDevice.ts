// Which graphics card path the voice takes on each machine (see docs/superpowers/specs/2026-12-02-windows-gpu-design.md):
//   - Linux x64 (WSL included): CUDA, on an NVIDIA card; its provider and the NVIDIA libraries are downloaded once
//     (cudaLibraries.ts).
//   - Windows x64: DirectML, on any DirectX 12 card (NVIDIA, AMD, Intel). onnxruntime-node ships it (DirectML.dll beside
//     onnxruntime.dll) and its Windows binding knows only cpu, dml and webgpu: there is no CUDA there, and nothing to download.
//   - anywhere else: the processor.
export type GpuDevice = 'cuda' | 'dml';
/** Where the voice runs: the processor or one of the GPU paths. */
export const VOICE_DEVICES = ['cpu', 'cuda', 'dml'] as const;
export type VoiceDevice = (typeof VOICE_DEVICES)[number];
export type Machine = Readonly<{ platform: string; arch: string }>;

const BY_PLATFORM: Readonly<Record<string, GpuDevice>> = { linux: 'cuda', win32: 'dml' };

/** The GPU path of this machine, or null when the voice can only use the processor here. */
export function gpuDeviceOf(machine: Machine = process): GpuDevice | null {
  if (machine.arch !== 'x64') return null;
  return BY_PLATFORM[machine.platform] ?? null;
}

/** Whether the GPU path is ready now: DirectML always (it ships with ONNX Runtime); CUDA once its download is done. */
export function gpuReadyOf(device: GpuDevice | null, cudaReady: () => boolean): boolean {
  if (device === 'dml') return true;
  return device === 'cuda' && cudaReady();
}

/** `cudaProvider`: whether the ONNX Runtime CUDA provider is installed. */
export type Here = Readonly<{ machine?: Machine; cudaProvider: () => boolean }>;

/** Whether a device can run on this machine: the processor always, DirectML on Windows x64, CUDA with its provider. */
export function deviceAvailable(device: VoiceDevice, { machine = process, cudaProvider }: Here): boolean {
  if (device === 'cpu') return true;
  if (device === 'dml') return gpuDeviceOf(machine) === 'dml';
  return cudaProvider();
}
