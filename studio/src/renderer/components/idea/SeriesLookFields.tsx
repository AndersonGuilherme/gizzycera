import { EmblemDrawing } from 'gizzycera-core/src/presentation/studio/index.ts';
import { EMBLEMS, type SeriesJson, type SeriesLook } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import { lookOf, withLook } from '../../idea/seriesForm.ts';
import { Segmented } from '../common/Segmented.tsx';

type Props = Readonly<{ series: SeriesJson; onChange: (series: SeriesJson) => void }>;
type Slot = 'background' | 'accent' | 'text';

const SLOTS: readonly Slot[] = ['background', 'accent', 'text'];
const EMBLEM_SIZE = 40;

function ColorField({ slot, look, onChange }: Readonly<{ slot: Slot; look: SeriesLook; onChange: (patch: Partial<SeriesLook>) => void }>) {
  const translate = useTranslate();
  return (
    <label className="field series-color">
      <span className="field-label">{translate(`series.${slot}`)}</span>
      <input type="color" value={look[slot]} data-testid={`series-color-${slot}`} onChange={(event) => onChange({ [slot]: event.target.value })} />
    </label>
  );
}

/** The title card as the colours and the emblem make it (our own simple shapes and colours). */
function Swatch({ series }: Readonly<{ series: SeriesJson }>) {
  const translate = useTranslate();
  const look = lookOf(series);
  return (
    <div className="series-swatch" data-testid="series-swatch" role="img" aria-label={translate('series.swatch')} style={{ background: look.background, color: look.text }}>
      <EmblemDrawing emblem={look.emblem} color={look.accent} size={EMBLEM_SIZE} />
      <strong>{series.name.trim() || translate('series.nameExample')}</strong>
      <span className="series-swatch-bar" style={{ background: look.accent }} />
    </div>
  );
}

/** The series' look: background, accent and text colours, the title card they make, and the emblem. */
export function SeriesLookFields({ series, onChange }: Props) {
  const translate = useTranslate();
  const look = lookOf(series);
  const change = (patch: Partial<SeriesLook>) => onChange(withLook(series, patch));
  return (
    <div className="field">
      <span className="field-label">{translate('series.colors')}</span>
      <div className="series-colors">{SLOTS.map((slot) => <ColorField key={slot} slot={slot} look={look} onChange={change} />)}</div>
      <Swatch series={series} />
      <Segmented label={translate('series.emblem')} value={look.emblem} options={EMBLEMS} name={(emblem) => translate(`series.emblem.${emblem}`)} onChange={(emblem) => change({ emblem })} testId="series-emblem" />
    </div>
  );
}
