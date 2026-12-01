import { GAUGE_KINDS, SERIES_LIMITS, type GaugeDefinition, type SeriesJson } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import { DEFAULT_METER_MAX, editedGauge, withGauge, withoutGauge } from '../../idea/seriesForm.ts';
import { Segmented } from '../common/Segmented.tsx';
import { TextField } from '../common/TextField.tsx';

type Props = Readonly<{ series: SeriesJson; onChange: (series: SeriesJson) => void }>;
type RowProps = Props & Readonly<{ gauge: GaugeDefinition; index: number }>;

function MaxField({ series, onChange, gauge, index }: RowProps) {
  const translate = useTranslate();
  return (
    <label className="field series-gauge-max">
      <span className="field-label">{translate('series.gaugeMax')}</span>
      <input type="number" min={1} className="chalk-input" data-testid={`series-gauge-max-${index}`} value={gauge.max ?? DEFAULT_METER_MAX} onChange={(event) => onChange(editedGauge(series, index, { max: Number(event.target.value) || undefined }))} />
    </label>
  );
}

function GaugeRow(props: RowProps) {
  const translate = useTranslate();
  const { series, onChange, gauge, index } = props;
  const edit = (patch: Partial<GaugeDefinition>) => onChange(editedGauge(series, index, patch));
  return (
    <li className="series-gauge" data-testid={`series-gauge-${index}`}>
      <Segmented label={translate('series.gaugeKind')} value={gauge.kind} options={GAUGE_KINDS} name={(kind) => translate(`series.gaugeKind.${kind}`)} onChange={(kind) => edit({ kind })} testId={`series-gauge-kind-${index}`} />
      <TextField label={translate('series.gaugeLabel')} value={gauge.label} onChange={(label) => edit({ label })} testId={`series-gauge-label-${index}`} />
      {gauge.kind === 'meter' && <MaxField {...props} />}
      <button type="button" className="chalk-button small quiet" data-testid={`series-gauge-remove-${index}`} onClick={() => onChange(withoutGauge(series, index))}>{translate('series.gaugeRemove')}</button>
    </li>
  );
}

/** Up to three gauges the story keeps on screen: a counter, a meter (with its maximum), the day or a tag (a fixed label). */
export function SeriesGaugeFields({ series, onChange }: Props) {
  const translate = useTranslate();
  const gauges = series.gauges ?? [];
  return (
    <div className="field">
      <span className="field-label">{translate('series.gauges', { most: SERIES_LIMITS.gauges })}</span>
      <span className="field-hint">{translate('series.gaugesHint')}</span>
      <ul className="series-gauges">{gauges.map((gauge, index) => <GaugeRow key={index} series={series} onChange={onChange} gauge={gauge} index={index} />)}</ul>
      {gauges.length < SERIES_LIMITS.gauges && <button type="button" className="chalk-button small quiet" data-testid="series-gauge-add" onClick={() => onChange(withGauge(series))}>{translate('series.gaugeAdd')}</button>}
    </div>
  );
}
