import type { GpuDevice } from '../../shared/settings.ts';
import type { GpuInfo, GpuStatus } from '../../shared/setup.ts';

const GIGABYTE = 1e9;
// What preparing the card downloads: CUDA, the ONNX Runtime CUDA provider (~0.3 GB) and the NVIDIA libraries (~1.8 GB);
// DirectML ships with ONNX Runtime (DirectML.dll beside onnxruntime.dll): nothing.
const GPU_BYTES: Readonly<Record<GpuDevice, number>> = { cuda: 2.1 * GIGABYTE, dml: 0 };

/** The card's status from core: its GPU path on this machine (`device`, null for none), the card found and whether it is ready. */
export function gpuStatusOf(device: GpuDevice | null, found: GpuInfo | null, ready: () => boolean): GpuStatus {
  if (device === null) return { gpu: null, supported: false, ready: false, bytes: 0, device: null };
  return { gpu: found, supported: true, ready: found !== null && ready(), bytes: GPU_BYTES[device], device };
}
