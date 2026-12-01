import { useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { SeriesEntry } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import type { IdeaWizard } from '../../state/useIdeaWizard.ts';
import { useSeriesShelf } from '../../state/useSeriesShelf.ts';
import { Picker } from '../common/Picker.tsx';
import { SeriesEditor } from './SeriesEditor.tsx';

// The picker's option that opens the editor on a new series (never a series id: an id has no "+").
const NEW = '+new';

/** What the editor is open on: a series of the folder, or a new one (no entry). */
type Editing = Readonly<{ entry?: SeriesEntry }> | null;
type ChoiceProps = Readonly<{ entries: readonly SeriesEntry[]; wizard: IdeaWizard; onEdit: (editing: Editing) => void }>;

function SeriesChoice({ entries, wizard, onEdit }: ChoiceProps) {
  const translate = useTranslate();
  const picked = entries.find(({ id }) => id === wizard.draft.series);
  const names = Object.fromEntries([...entries.map(({ id, series }) => [id, series.name]), [NEW, translate('series.new')]]);
  const choose = (value: string | undefined) => (value === NEW ? onEdit({}) : wizard.pickSeries(entries.find(({ id }) => id === value)));
  return (
    <div className="form-row series-choice">
      <Picker label={translate('series.picker')} value={wizard.draft.series} options={[...entries.map(({ id }) => id), NEW]} names={names} empty={translate('series.none')} onChange={choose} testId="series-choice" />
      {picked && <button type="button" className="chalk-button small quiet" data-testid="series-edit" onClick={() => onEdit({ entry: picked })}>{translate('series.edit')}</button>}
    </div>
  );
}

/** "Série": none, a series of the projects folder (its audience and cast fill the idea) or a new one, made in the editor. */
export function SeriesPicker({ api, wizard }: Readonly<{ api: GizzyApi; wizard: IdeaWizard }>) {
  const translate = useTranslate();
  const shelf = useSeriesShelf(api);
  const [editing, setEditing] = useState<Editing>(null);
  const saved = (entry: SeriesEntry) => [shelf.saved(entry), wizard.pickSeries(entry), setEditing(null)];
  return (
    <section className="card form-card" data-testid="series-picker">
      <h3>{translate('series.picker')} <span className="muted small">{translate('common.optional')}</span></h3>
      <p className="muted small">{translate('series.pickerHint')}</p>
      <SeriesChoice entries={shelf.entries} wizard={wizard} onEdit={setEditing} />
      {editing && <SeriesEditor api={api} entry={editing.entry} presets={wizard.presets} portraits={wizard.portraits} onSaved={saved} onClose={() => setEditing(null)} />}
    </section>
  );
}
