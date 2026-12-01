import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import { AUDIENCES, type Audience, type Portraits, type Presets } from '../../../shared/projects.ts';
import type { SeriesJson } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import { toggled } from '../../idea/ideaDraft.ts';
import { withField } from '../../idea/seriesForm.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { Picker } from '../common/Picker.tsx';
import { MusicPicker } from '../music/MusicPicker.tsx';
import { Portrait } from './Portrait.tsx';

type Props = Readonly<{ series: SeriesJson; onChange: (series: SeriesJson) => void }>;
type CastProps = Props & Readonly<{ cast: Readonly<{ presets: Presets | null; portraits: Portraits | null }> }>;

function CastGrid({ series, onChange, cast }: CastProps) {
  const chosen = series.cast ?? [];
  const ready = cast.presets?.cast.filter(({ rig }) => rig !== null) ?? [];
  return (
    <ul className="cast-grid" data-testid="series-cast">
      {ready.map(({ id, name, personality }) => (
        <li key={id}>
          <button type="button" className={`cast-choice${chosen.includes(id) ? ' on' : ''}`} aria-pressed={chosen.includes(id)} data-testid={`series-cast-${id}`} title={personality} onClick={() => onChange({ ...series, cast: toggled(chosen, id) })}>
            <Portrait id={id} name={name} portraits={cast.portraits} />
            <span className="cast-name">{name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Who the series is for and its default cast (the ready characters, as the idea's cast picker shows them). */
export function SeriesCastFields(props: CastProps) {
  const translate = useTranslate();
  const { series, onChange } = props;
  const names = Object.fromEntries(AUDIENCES.map((audience) => [audience, translate(`idea.viewers.${audience}`)]));
  return (
    <>
      <Picker label={translate('series.audience')} value={series.audience} options={AUDIENCES} names={names} empty={translate('series.audienceUnset')} onChange={(audience) => onChange(withField(series, 'audience', audience as Audience | undefined))} testId="series-audience" />
      <div className="field">
        <span className="field-label">{translate('series.cast')}</span>
        <span className="field-hint">{translate('series.castHint')}</span>
        <CastGrid {...props} />
      </div>
    </>
  );
}

/** The music the episodes start from: a pack track, no music, or the audience's default (an own file is a project's). */
export function SeriesMusic({ api, series, onChange }: Props & Readonly<{ api: GizzyApi }>) {
  const translate = useTranslate();
  const { settings } = useSetup();
  if (!settings.projectsFolder) return null;
  return (
    <div className="field">
      <span className="field-label">{translate('series.music')}</span>
      <MusicPicker api={api} folder={settings.projectsFolder} value={series.music} onChange={(music) => onChange(withField(series, 'music', music))} unset="default" own={false} audience={series.audience} testId="series-music" />
    </div>
  );
}
