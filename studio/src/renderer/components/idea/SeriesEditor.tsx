import { useState } from 'react';
import type { Failure } from '../../../shared/contract.ts';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { Portraits, Presets } from '../../../shared/projects.ts';
import type { SeriesEntry, SeriesJson } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import { blankSeries, seriesToSave } from '../../idea/seriesForm.ts';
import { FailurePanel } from '../FailurePanel.tsx';
import { Modal } from '../common/Modal.tsx';
import { TextField } from '../common/TextField.tsx';
import { SeriesCastFields, SeriesMusic } from './SeriesCastFields.tsx';
import { SeriesGaugeFields } from './SeriesGaugeFields.tsx';
import { SeriesLookFields } from './SeriesLookFields.tsx';

type Props = Readonly<{ api: GizzyApi; entry?: SeriesEntry; presets: Presets | null; portraits: Portraits | null; onSaved: (entry: SeriesEntry) => void; onClose: () => void }>;

/** The save of the series (core checks it in the main process): saving, and the refusal with core's messages. */
function useSeriesSave(api: GizzyApi, entry: SeriesEntry | undefined, onSaved: (entry: SeriesEntry) => void) {
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const save = async (series: SeriesJson) => {
    setSaving(true);
    const answer = await api.series.save(seriesToSave(series), entry?.id);
    setSaving(false);
    return answer.ok ? onSaved(answer.value) : setFailure(answer.failure);
  };
  return { saving, failure, save: (series: SeriesJson) => void save(series) };
}

type ActionsProps = Readonly<{ ready: boolean; saving: boolean; onSave: () => void; onClose: () => void }>;

function Actions({ ready, saving, onSave, onClose }: ActionsProps) {
  const translate = useTranslate();
  return (
    <div className="dialog-actions">
      <button type="button" className="chalk-button quiet" data-testid="series-cancel" onClick={onClose}>{translate('common.cancel')}</button>
      <button type="button" className="chalk-button" data-testid="series-save" disabled={!ready || saving} onClick={onSave}>{translate(saving ? 'series.saving' : 'series.save')}</button>
    </div>
  );
}

/** The series editor: name, colours with a live title card, emblem, audience, default cast, music and up to 3 gauges. */
export function SeriesEditor({ api, entry, presets, portraits, onSaved, onClose }: Props) {
  const translate = useTranslate();
  const [series, setSeries] = useState<SeriesJson>(() => entry?.series ?? blankSeries());
  const job = useSeriesSave(api, entry, onSaved);
  return (
    <Modal title={translate(entry ? 'series.editorEdit' : 'series.editorNew')} testId="series-editor">
      <div className="series-editor">
        <TextField label={translate('series.name')} value={series.name} onChange={(name) => setSeries({ ...series, name })} placeholder={translate('series.nameExample')} testId="series-name" />
        <SeriesLookFields series={series} onChange={setSeries} />
        <SeriesCastFields series={series} onChange={setSeries} cast={{ presets, portraits }} />
        <SeriesMusic api={api} series={series} onChange={setSeries} />
        <SeriesGaugeFields series={series} onChange={setSeries} />
      </div>
      {job.failure && <FailurePanel failure={job.failure} />}
      <Actions ready={series.name.trim() !== ''} saving={job.saving} onSave={() => job.save(series)} onClose={onClose} />
    </Modal>
  );
}
