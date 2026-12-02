import type { InterfaceLanguage } from '../../../shared/i18n/translate.ts';
import type { GpuStatus } from '../../../shared/setup.ts';
import { formatBytes } from '../../format.ts';
import { useTranslate } from '../../i18n.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { gpuState } from '../../state/gpuAuto.ts';
import { jobOf } from '../../state/setupJobs.ts';
import { TaskBar } from './TaskBar.tsx';

const valuesOf = (status: GpuStatus | null, language: InterfaceLanguage) => ({ name: status?.gpu?.name ?? '', size: formatBytes(status?.bytes ?? 0, language) });

/**
 * The graphics card, with no step of its own: found and in use, being prepared in the background (with its bar), or
 * not found and the processor used. A paused or failed preparation offers to go on.
 */
export function GpuStatusLine() {
  const translate = useTranslate();
  const { jobs, settings } = useSetup();
  const job = jobOf(jobs.jobs, 'gpu');
  const state = gpuState(jobs.gpu, job, settings.device);
  const values = valuesOf(jobs.gpu, settings.language);
  const again = state === 'paused' || state === 'failed';
  return (
    <div className="gpu-status" data-testid="gpu-status" data-state={state}>
      <p className="muted small" aria-live="polite">{translate(`gpu.status.${state}`, values)}</p>
      {again && <button type="button" className="chalk-button small" data-testid="gpu-retry" onClick={() => jobs.run('gpu')}>{translate('gpu.retry')}</button>}
      <TaskBar task="gpu" stopLabel="task.pause" />
    </div>
  );
}
