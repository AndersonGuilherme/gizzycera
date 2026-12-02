import { positionPointOf, type LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import type { ElementItem } from '../../../editor/sceneElements.ts';
import { Picker } from '../../common/Picker.tsx';
import { useEditorTools } from '../EditorContext.ts';
import { ElementStill } from './ElementStill.tsx';
import { PromoteButton } from './PromoteDialog.tsx';
import { PropDetailsFields } from './PropDetailsFields.tsx';

type Patch = Readonly<Record<string, unknown>>;
/** `change`: a patch of the element (`key`: what is dragged or typed, for one undo step). */
export type ElementRowProps = Readonly<{ index: number; item: ElementItem; entry?: LibraryEntry; name: string; selected: boolean; select: () => void; change: (patch: Patch, key?: string) => void; remove: () => void }>;

type NamedPlace = Parameters<typeof positionPointOf>[0];

const POINT = 'point';
// What the position picker shows: a named place as it is, a point as "ponto"; nothing else.
const PICKED: Readonly<Record<string, (place: unknown) => string | undefined>> = { string: (place) => place as string, object: (place) => (place === null ? undefined : POINT) };
const COLOR_FALLBACK = '#cccccc';
const HEX = /^#[0-9a-f]{6}$/i;

// "ponto": a named place becomes its point on the frame, to drag from there; a point stays.
function PlaceField({ item, change }: ElementRowProps) {
  const translate = useTranslate();
  const { vocabulary, document } = useEditorTools();
  const place = item.place;
  const value = PICKED[typeof place]?.(place);
  const aspect = document.aspect === '16:9' ? '16:9' : '9:16';
  const choose = (option: string | undefined) => {
    if (option !== POINT) return change({ position: option });
    if (typeof place === 'string' && vocabulary.elementPositions.includes(place)) change({ position: positionPointOf(place as NamedPlace, aspect) });
  };
  return <Picker label={translate('editor.elementPosition')} value={value} options={[...vocabulary.elementPositions, POINT]} group="position" names={{ [POINT]: translate('editor.elementPoint') }} onChange={choose} testId={`element-position-${item.id}`} />;
}

function MotionAndLayer({ item, entry, change }: ElementRowProps) {
  const translate = useTranslate();
  const { vocabulary } = useEditorTools();
  return (
    <>
      <Picker label={translate('editor.elementMotion')} value={item.motion} options={entry?.motions ?? []} group="motion" empty={translate('editor.unset')} onChange={(motion) => change({ motion })} testId={`element-motion-${item.id}`} />
      {item.kind === 'prop' && <Picker label={translate('editor.elementLayer')} value={item.layer} options={vocabulary.propLayers} group="layer" empty={translate('editor.elementLayerDefault')} onChange={(layer) => change({ layer })} testId={`element-layer-${item.id}`} />}
    </>
  );
}

// One colour input per slot of the item; a slot left alone keeps the drawing's own colour (dashed swatch).
function ColorFields({ item, entry, change }: ElementRowProps) {
  const translate = useTranslate();
  const colors = item.colors ?? {};
  const shown = (slot: string) => [colors[slot], entry?.defaultColors?.[slot]].find((color) => color !== undefined && HEX.test(color)) ?? COLOR_FALLBACK;
  const paint = (slot: string, color: string) => change({ colors: { ...colors, [slot]: color } }, `colors.${slot}`);
  return (
    <div className="element-colors">
      {(entry?.colors ?? []).map((slot) => (
        <label key={slot} className={`element-color${colors[slot] ? '' : ' unset'}`} title={translate('editor.elementColor', { slot: labelOf(translate, 'slot', slot) })}>
          <input type="color" value={shown(slot)} data-testid={`element-color-${item.id}-${slot}`} onChange={(event) => paint(slot, event.target.value)} />
          <span className="small muted">{labelOf(translate, 'slot', slot)}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * One element of the line: its drawing and name, where it stands, how it moves, its layer, a prop's size, text and
 * holder, its colours, "Fazer falar"
 * (an animal), and its removal.
 */
export function ElementRow(props: ElementRowProps) {
  const translate = useTranslate();
  const { index, item, entry, name, selected, select, remove } = props;
  return (
    <li className={`element-row${selected ? ' selected' : ''}`} data-testid={`element-${item.id}`}>
      <button type="button" className="element-pick" aria-pressed={selected} title={translate('editor.elementSelect', { name })} onClick={select}>
        {entry && <ElementStill entry={entry} height={48} colors={item.colors} />}
        <span className="element-name">{name}</span>
      </button>
      <div className="element-fields">
        <PlaceField {...props} />
        <MotionAndLayer {...props} />
        <PropDetailsFields {...props} />
        <ColorFields {...props} />
        {entry && <PromoteButton index={index} item={item} entry={entry} />}
      </div>
      <button type="button" className="chalk-button small quiet" data-testid={`element-remove-${item.id}`} aria-label={translate('editor.removeElement', { name })} title={translate('editor.removeElement', { name })} onClick={remove}>×</button>
    </li>
  );
}
