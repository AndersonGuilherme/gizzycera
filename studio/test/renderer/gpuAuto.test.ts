import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gpuNext, gpuState } from '../../src/renderer/state/gpuAuto.ts';
import type { GpuStatus } from '../../src/shared/setup.ts';

const CARD = { name: 'NVIDIA GeForce RTX 4060', memoryMiB: 8188, driver: '560.94' };
const status = (fields: Partial<GpuStatus>): GpuStatus => ({ gpu: CARD, supported: true, ready: false, bytes: 2.1e9, ...fields });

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
