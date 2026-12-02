import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gpuNext, gpuState } from '../../src/renderer/state/gpuAuto.ts';
import type { GpuStatus } from '../../src/shared/setup.ts';

const CARD = { name: 'NVIDIA GeForce RTX 4060', memoryMiB: 8188, driver: '560.94' };
const status = (fields: Partial<GpuStatus>): GpuStatus => ({ gpu: CARD, supported: true, ready: false, bytes: 2.1e9, device: 'cuda', ...fields });

test('a card found and not prepared is prepared by itself, once (a failed or paused run is not retried alone)', () => {
  assert.equal(gpuNext(status({}), { status: 'idle' }, 'cpu'), 'install');
  assert.equal(gpuNext(status({}), { status: 'running', progress: null }, 'cpu'), null);
  assert.equal(gpuNext(status({}), { status: 'failed', failure: { code: 'failed', message: 'x', details: [] } }, 'cpu'), null);
  assert.equal(gpuNext(status({}), { status: 'stopped', progress: null }, 'cpu'), null);
});

test('a prepared card is used; no card, or a system without the GPU setup, keeps the processor silently', () => {
  assert.equal(gpuNext(status({ ready: true }), { status: 'idle' }, 'cpu'), 'use');
  assert.equal(gpuNext(status({ ready: true }), { status: 'idle' }, 'cuda'), null);
  assert.equal(gpuNext(status({ gpu: null }), { status: 'idle' }, 'cpu'), null);
  assert.equal(gpuNext(status({ supported: false }), { status: 'idle' }, 'cpu'), null);
  assert.equal(gpuNext(null, { status: 'idle' }, 'cpu'), null);
});

test('what Settings says: checking, not found (processor), preparing, in use, or not prepared (processor)', () => {
  assert.equal(gpuState(null, { status: 'idle' }, 'cpu'), 'checking');
  assert.equal(gpuState(status({ gpu: null }), { status: 'idle' }, 'cpu'), 'none');
  assert.equal(gpuState(status({ supported: false }), { status: 'idle' }, 'cpu'), 'none');
  assert.equal(gpuState(status({}), { status: 'running', progress: null }, 'cpu'), 'preparing');
  assert.equal(gpuState(status({}), { status: 'stopped', progress: null }, 'cpu'), 'paused');
  assert.equal(gpuState(status({ ready: true }), { status: 'done' }, 'cuda'), 'in-use');
  assert.equal(gpuState(status({}), { status: 'failed', failure: { code: 'failed', message: 'x', details: [] } }, 'cpu'), 'failed');
  assert.equal(gpuState(status({}), { status: 'idle' }, 'cpu'), 'preparing', 'about to start by itself');
});

test('Windows: DirectML is ready with nothing to download, so a card found is used at once (and an old cuda is switched)', () => {
  const windows = status({ device: 'dml', ready: true, bytes: 0 });
  assert.equal(gpuNext(windows, { status: 'idle' }, 'cpu'), 'use');
  assert.equal(gpuNext(windows, { status: 'idle' }, 'cuda'), 'use', 'cuda does not exist on Windows');
  assert.equal(gpuNext(windows, { status: 'idle' }, 'dml'), null);
  assert.equal(gpuState(windows, { status: 'idle' }, 'dml'), 'in-use');
  assert.equal(gpuState(windows, { status: 'idle' }, 'cuda'), 'preparing', 'until the switch, a moment later');
  assert.equal(gpuNext(status({ device: 'dml', gpu: null, ready: false }), { status: 'idle' }, 'cpu'), null);
  assert.equal(gpuState(status({ device: 'dml', gpu: null, ready: false }), { status: 'idle' }, 'cpu'), 'none');
});

test('Linux: a CUDA card in use is not switched to DirectML', () => {
  assert.equal(gpuNext(status({ ready: true }), { status: 'idle' }, 'dml'), 'use');
  assert.equal(gpuState(status({ ready: true }), { status: 'idle' }, 'dml'), 'preparing');
});

test('the status of the card from core: DirectML has no download; CUDA its ~2.1 GB; no GPU path is unsupported', async () => {
  const { gpuStatusOf } = await import('../../src/main/adapters/gpuStatus.ts');
  assert.deepEqual(gpuStatusOf('dml', CARD, () => true), { gpu: CARD, supported: true, ready: true, bytes: 0, device: 'dml' });
  assert.deepEqual(gpuStatusOf('cuda', CARD, () => false), { gpu: CARD, supported: true, ready: false, bytes: 2.1e9, device: 'cuda' });
  assert.equal(gpuStatusOf('dml', null, () => assert.fail('no card, nothing ready')).ready, false);
  assert.deepEqual(gpuStatusOf(null, null, () => assert.fail('not asked')), { gpu: null, supported: false, ready: false, bytes: 0, device: null });
});
