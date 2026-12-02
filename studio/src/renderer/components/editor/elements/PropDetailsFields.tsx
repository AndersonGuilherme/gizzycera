import { useTranslate } from '../../../i18n.ts';
import { holderPatch, labelPatch, scalePatch, SCALES } from '../../../editor/propDetails.ts';
import { Picker } from '../../common/Picker.tsx';
import { useEditorTools } from '../EditorContext.ts';
import type { ElementRowProps } from './ElementRow.tsx';

const sizeName = (scale: number) => `${Math.round(scale * 100)}%`;

/** A prop's size, the text written on it (a name, a number, a year) and who holds it in hand (nobody: it stands on stage). */
export function PropDetailsFields({ item, change }: ElementRowProps) {
  const translate = useTranslate();
  const { document } = useEditorTools();
  if (item.kind !== 'prop') return null;
  const hands = document.cast.filter((member) => member.hands);
  const sizes = [...new Set([...SCALES, item.scale])].sort((left, right) => left - right).map(String);
  return (
    <>
      <Picker label={translate('ux.prop.size')} value={String(item.scale)} options={sizes} names={Object.fromEntries(sizes.map((size) => [size, sizeName(Number(size))]))} onChange={(size) => change(scalePatch(Number(size ?? 1)), 'scale')} testId={`element-scale-${item.id}`} />
      <label className="field"><span className="field-label">{translate('ux.prop.label')}</span>
        <input className="chalk-input" maxLength={40} value={item.label} placeholder={translate('ux.prop.labelExample')} data-testid={`element-label-${item.id}`} onChange={(event) => change(labelPatch(item.labelFields, event.target.value), 'label')} />
      </label>
      <Picker label={translate('ux.prop.holder')} value={item.holder} options={hands.map(({ id }) => id)} names={Object.fromEntries(hands.map(({ id, name }) => [id, name]))} empty={translate('ux.prop.nobody')} onChange={(holder) => change(holderPatch(holder, item.place), 'holder')} testId={`element-holder-${item.id}`} />
    </>
  );
}
