import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectGpu, WINDOWS_GPU_QUERY } from '../../../src/infrastructure/gpu/gpuDetection.ts';
import { deviceAvailable, gpuDeviceOf, gpuReadyOf } from '../../../src/infrastructure/gpu/gpuDevice.ts';
import { parseVideoControllers } from '../../../src/infrastructure/gpu/windowsGpu.ts';
import { usableDevice, withCpuFallback } from '../../../src/infrastructure/gpu/deviceChoice.ts';
import { sessionOptions } from '../../../src/infrastructure/voice/qwen/QwenSessions.ts';

const WINDOWS = { platform: 'win32', arch: 'x64' };
const LINUX = { platform: 'linux', arch: 'x64' };
const RTX = { Name: 'NVIDIA GeForce RTX 4060', AdapterCompatibility: 'NVIDIA', AdapterRAM: 4293918720, DriverVersion: '32.0.15.6094', CurrentHorizontalResolution: 2560 };
const UHD = { Name: 'Intel(R) UHD Graphics 770', AdapterCompatibility: 'Intel Corporation', AdapterRAM: 1073741824, DriverVersion: '31.0.101.4502', CurrentHorizontalResolution: null };
const BASIC = { Name: 'Microsoft Basic Display Adapter', AdapterCompatibility: '(Standard display types)', AdapterRAM: 0, DriverVersion: '10.0.22621.1', CurrentHorizontalResolution: 1024 };
const PARSEC = { Name: 'Parsec Virtual Display Adapter', AdapterCompatibility: 'Parsec Cloud, Inc.', AdapterRAM: null, DriverVersion: '0.45.0.0', CurrentHorizontalResolution: 1920 };

test('the GPU path of each machine: CUDA (downloaded) on Linux x64, DirectML (bundled) on Windows x64, none elsewhere', () => {
  assert.equal(gpuDeviceOf(LINUX), 'cuda');
  assert.equal(gpuDeviceOf(WINDOWS), 'dml');
  assert.equal(gpuDeviceOf({ platform: 'win32', arch: 'arm64' }), null);
  assert.equal(gpuDeviceOf({ platform: 'darwin', arch: 'arm64' }), null);
  assert.equal(gpuDeviceOf({ platform: 'linux', arch: 'arm64' }), null);
});

test('DirectML is ready with nothing to download; CUDA only once its download is done; no GPU path, never', () => {
  assert.equal(gpuReadyOf('dml', () => assert.fail('nothing to check')), true);
  assert.equal(gpuReadyOf('cuda', () => true), true);
  assert.equal(gpuReadyOf('cuda', () => false), false);
  assert.equal(gpuReadyOf(null, () => true), false);
});

test('a device runs here: the CPU always, DirectML on Windows x64, CUDA with its provider', () => {
  const noCuda = () => false;
  assert.equal(deviceAvailable('cpu', { machine: LINUX, cudaProvider: noCuda }), true);
  assert.equal(deviceAvailable('dml', { machine: WINDOWS, cudaProvider: noCuda }), true);
  assert.equal(deviceAvailable('dml', { machine: LINUX, cudaProvider: noCuda }), false);
  assert.equal(deviceAvailable('cuda', { machine: LINUX, cudaProvider: noCuda }), false);
  assert.equal(deviceAvailable('cuda', { machine: LINUX, cudaProvider: () => true }), true);
});

test('Windows video controllers: the real card driving the screen comes first; basic and virtual adapters never count', () => {
  assert.deepEqual(parseVideoControllers(JSON.stringify([BASIC, UHD, PARSEC, RTX])), { name: 'NVIDIA GeForce RTX 4060', memoryMiB: 4095, driver: '32.0.15.6094' });
  assert.deepEqual(parseVideoControllers(JSON.stringify(UHD)), { name: 'Intel(R) UHD Graphics 770', memoryMiB: 1024, driver: '31.0.101.4502' });
  assert.equal(parseVideoControllers(JSON.stringify([BASIC, PARSEC])), null);
  assert.equal(parseVideoControllers(''), null);
  assert.equal(parseVideoControllers('not json'), null);
  assert.equal(parseVideoControllers('[{"Name": 3}]'), null);
});

test('detection asks nvidia-smi on Linux and the video controllers on Windows; any failure means no card', async () => {
  const calls: string[] = [];
  const answer = (output: string) => async (file: string, args: readonly string[]) => (calls.push(`${file} ${args.at(-1)}`), output);
  assert.deepEqual(await detectGpu(LINUX, answer('NVIDIA GeForce RTX 5060 Ti, 16311, 581.57\n')), { name: 'NVIDIA GeForce RTX 5060 Ti', memoryMiB: 16311, driver: '581.57' });
  assert.equal((await detectGpu(WINDOWS, answer(JSON.stringify(RTX))))?.name, 'NVIDIA GeForce RTX 4060');
  assert.deepEqual(calls, ['nvidia-smi --format=csv,noheader,nounits', `powershell.exe ${WINDOWS_GPU_QUERY}`]);
  assert.equal(await detectGpu(WINDOWS, async () => { throw new Error('powershell missing'); }), null);
  assert.equal(await detectGpu(LINUX, async () => { throw new Error('no driver'); }), null);
  assert.equal(await detectGpu({ platform: 'darwin', arch: 'arm64' }, async () => assert.fail('not asked')), null);
});

test('dml on a machine without DirectML runs on the CPU with a readable warning', () => {
  const warnings: string[] = [];
  assert.equal(usableDevice('dml', () => false, (message) => warnings.push(message)), 'cpu');
  assert.deepEqual(warnings, ['DirectML só existe no Windows x64: rodando na CPU']);
  assert.equal(usableDevice('dml', () => true, (message) => warnings.push(message)), 'dml');
});

test('a GPU that fails to open falls back to the CPU silently (a warning); the CPU failing is a real error', async () => {
  const warnings: string[] = [];
  const opened: string[] = [];
  const open = async ({ device }: { device: string; threads: number }) => {
    opened.push(device);
    if (device !== 'cpu') throw new Error('DirectML: no DX12 device\nmore');
    return device;
  };
  assert.equal(await withCpuFallback({ device: 'dml', threads: 2 }, open, (message) => warnings.push(message)), 'cpu');
  assert.deepEqual(opened, ['dml', 'cpu']);
  assert.deepEqual(warnings, ['a placa de vídeo falhou (DirectML: no DX12 device): rodando na CPU']);
  await assert.rejects(withCpuFallback({ device: 'cpu', threads: 2 }, async () => { throw new Error('broken model'); }, () => assert.fail('no warning')), /broken model/);
});

test('session options: DirectML first (memory pattern off, sequential, as it requires), then the CPU', () => {
  const dml = sessionOptions({ device: 'dml', threads: 4 });
  assert.deepEqual(dml.executionProviders, [{ name: 'dml', deviceId: 0 }, 'cpu']);
  assert.equal(dml.enableMemPattern, false);
  assert.equal(dml.executionMode, 'sequential');
  assert.deepEqual(sessionOptions({ device: 'cuda', threads: 0 }).executionProviders, [{ name: 'cuda', deviceId: 0 }, 'cpu']);
  assert.deepEqual(sessionOptions({ device: 'cpu', threads: 0 }).executionProviders, ['cpu']);
  assert.equal(sessionOptions({ device: 'cpu', threads: 0 }).enableMemPattern, true);
});
