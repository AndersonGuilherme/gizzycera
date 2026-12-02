import { execFile } from 'node:child_process';
import { gpuDeviceOf, type GpuDevice, type Machine } from './gpuDevice.ts';
import { parseNvidiaSmi, type GpuInfo } from './nvidiaGpu.ts';
import { parseVideoControllers } from './windowsGpu.ts';

/** Runs a program and gives what it printed (tests pass a fake). */
export type Run = (file: string, args: readonly string[]) => Promise<string>;

const NVIDIA_QUERY = ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits'];
/** The video controllers of a Windows PC, as JSON (PowerShell's CIM; wmic is gone from recent Windows). */
export const WINDOWS_GPU_QUERY =
  'Get-CimInstance Win32_VideoController | Select-Object Name,AdapterCompatibility,AdapterRAM,DriverVersion,CurrentHorizontalResolution | ConvertTo-Json -Compress';
const POWERSHELL = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_GPU_QUERY];

// Asynchronous, so the Studio's window never waits for PowerShell to start; no window flashes on Windows.
const runQuietly: Run = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(file, args, { encoding: 'utf8', timeout: 15_000, windowsHide: true }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
  });

const ASK: Readonly<Record<GpuDevice, (run: Run) => Promise<GpuInfo | null>>> = {
  cuda: async (run) => parseNvidiaSmi(await run('nvidia-smi', NVIDIA_QUERY)),
  dml: async (run) => parseVideoControllers(await run('powershell.exe', POWERSHELL)),
};

/**
 * The graphics card the voice can use on this machine: the NVIDIA card (nvidia-smi) on Linux x64, the card driving the
 * screen on Windows x64; null without one, without its driver, on any other machine or on any failure.
 */
export async function detectGpu(machine: Machine = process, run: Run = runQuietly): Promise<GpuInfo | null> {
  const device = gpuDeviceOf(machine);
  if (device === null) return null;
  return ASK[device](run).catch(() => null);
}
