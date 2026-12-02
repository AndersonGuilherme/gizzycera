import { useTranslate } from '../../i18n.ts';
import { useTrackPreview } from '../../media/useTrackPreview.ts';
import { Picker } from '../common/Picker.tsx';
import { useEditorTools } from './EditorContext.ts';

type Props = Readonly<{ label: string; value: string | undefined; onChange: (sfx: string | undefined) => void; testId?: string }>;

/** A sound effect (a line's or a beat's `sfx`) from core's list, with ▶ to hear the one chosen before keeping it. */
export function SfxField({ label, value, onChange, testId }: Props) {
  const translate = useTranslate();
  const { vocabulary, music } = useEditorTools();
  const preview = useTrackPreview();
  const effect = music.catalog?.effects.find(({ id }) => id === value);
  return (
    <div className="sfx-field">
      <Picker label={label} value={value} options={vocabulary.sounds} group="sfx" empty={translate('editor.unset')} onChange={onChange} testId={testId} />
      <button type="button" className="chalk-button small quiet" disabled={!effect} aria-label={translate('ux.sfx.listen')} title={translate('ux.sfx.listen')} data-testid={testId && `${testId}-listen`} onClick={() => effect && preview.toggle(effect.id, effect.url)}>{preview.playing === value && value ? '■' : '▶'}</button>
    </div>
  );
}
