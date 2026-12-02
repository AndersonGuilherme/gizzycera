import { useEffect } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { Device, GpuDevice, Settings, SettingsPatch } from '../../shared/settings.ts';
import type { GpuStatus } from '../../shared/setup.ts';
import { jobOf, type JobState } from './setupJobs.ts';
import type { SettingsActions } from './useSettings.ts';
import { useSetupJobs, type SetupJobs } from './useSetupJobs.ts';

/** What the app does by itself with the graphics card: prepare it (the GPU support download), start using it, or nothing. */
export type GpuNext = 'install' | 'use' | null;
/** What Settings shows about the card. */
export type GpuState = 'checking' | 'none' | 'preparing' | 'paused' | 'failed' | 'in-use';

type Usable = GpuStatus & Readonly<{ device: GpuDevice }>;
const usable = (status: GpuStatus | null): status is Usable => status !== null && status.gpu !== null && status.supported && status.device !== null;

/**
 * No setup step: a card found is prepared once by itself, in the background, and used when ready (on Windows, DirectML
 * ships with the app: it is ready at once); without one (or on a system without a GPU path) the voice runs on the
 * processor, silently. A failed or paused preparation waits for
 * the person ("Tentar de novo" in Settings), so a broken download is never retried in a loop.
 */
export function gpuNext(status: GpuStatus | null, job: JobState, device: Device): GpuNext {
  if (!usable(status)) return null;
  if (status.ready) return device === status.device ? null : 'use';
  return job.status === 'idle' ? 'install' : null;
}

const BY_JOB: Readonly<Partial<Record<JobState['status'], GpuState>>> = { stopped: 'paused', failed: 'failed' };

export function gpuState(status: GpuStatus | null, job: JobState, device: Device): GpuState {
  if (status === null) return 'checking';
  if (!usable(status)) return 'none';
  if (status.ready && device === status.device) return 'in-use';
  return BY_JOB[job.status] ?? 'preparing';
}

/** Runs what `gpuNext` says whenever the card's status, its task or the device changes. */
export function useGpuAuto(jobs: SetupJobs, device: Device | undefined, update: (patch: SettingsPatch) => void): void {
  const job = jobOf(jobs.jobs, 'gpu');
  const next = device === undefined ? null : gpuNext(jobs.gpu, job, device);
  const { run } = jobs;
  const card = jobs.gpu?.device ?? null;
  useEffect(() => {
    if (next === 'install') run('gpu');
    if (next === 'use' && card !== null) update({ device: card });
  }, [next, card, run, update]);
}

/** The machine setup tasks (useSetupJobs) with the graphics card handled by itself (useGpuAuto). */
export function useMachineSetup(api: GizzyApi, settings: Settings | null, actions: SettingsActions): SetupJobs {
  const jobs = useSetupJobs(api, settings?.modelsDir, actions.reload);
  useGpuAuto(jobs, settings?.device, actions.update);
  return jobs;
}
