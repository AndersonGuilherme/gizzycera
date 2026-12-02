import { useTranslate } from '../../i18n.ts';
import { labelOf } from '../../labels.ts';
import { BackgroundThumb } from '../common/BackgroundThumb.tsx';
import { Carousel } from '../common/Carousel.tsx';
import { Picker } from '../common/Picker.tsx';
import { useEditorTools } from './EditorContext.ts';

type Props = Readonly<{ index: number; value: string | undefined; onChange: (vector: string | undefined) => void }>;

// Every background as a picture to click (the one chosen is marked).
function Browse({ index, value, onChange }: Props) {
  const translate = useTranslate();
  const { vocabulary, document } = useEditorTools();
  return (
    <Carousel label={translate('scene.background')} testId={`background-carousel-${index}`}>
      {vocabulary.backgrounds.map((id) => (
        <button key={id} type="button" className={`thumb-card${id === value ? ' on' : ''}`} aria-pressed={id === value} data-testid={`background-${index}-${id}`} onClick={() => onChange(id)}>
          <BackgroundThumb vector={id} aspect={document.aspect} /><span className="thumb-name">{labelOf(translate, 'background', id)}</span>
        </button>
      ))}
    </Carousel>
  );
}

/** A scene's vector background: the list, a preview of the one chosen, and (folded) every background as a picture to click. */
export function BackgroundField({ index, value, onChange }: Props) {
  const translate = useTranslate();
  const { vocabulary, document } = useEditorTools();
  return (
    <div className="background-field">
      <div className="row">
        <Picker label={translate('scene.background')} value={value} options={vocabulary.backgrounds} group="background" empty={translate('editor.unset')} onChange={onChange} testId={`scene-background-${index}`} />
        <span data-testid={`background-preview-${index}`}><BackgroundThumb vector={value} aspect={document.aspect} scale={0.6} /></span>
      </div>
      <details className="fold">
        <summary>{translate('ux.background.browse')}</summary>
        <Browse index={index} value={value} onChange={onChange} />
      </details>
    </div>
  );
}
