import { useTranslate } from '../../i18n.ts';
import { crowdPatch, type CrowdEdit } from '../../editor/crowdPatch.ts';
import { Picker } from '../common/Picker.tsx';
import { useEditorTools } from './EditorContext.ts';
import type { SceneFormProps } from './sceneForms.tsx';

type Json = Readonly<Record<string, unknown>>;
const DEFAULT_DENSITY = 0.6;

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null ? (value as Json) : {});
const textOf = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

// How many extras come: a slider from none to the preset's every place (the default fills 60 %).
function DensitySlider({ crowd, edit }: Readonly<{ crowd: Json; edit: (change: CrowdEdit) => void }>) {
  const translate = useTranslate();
  const density = typeof crowd.density === 'number' ? crowd.density : DEFAULT_DENSITY;
  return (
    <label className="field">
      <span className="field-label">{translate('editor.crowdDensity')}</span>
      <input type="range" min={0} max={1} step={0.1} value={density} data-testid="crowd-density" onChange={(event) => edit({ density: event.target.valueAsNumber })} />
    </label>
  );
}

/** A scenario's background crowd: the preset ("none" removes it), its mood and how many extras come. */
export function CrowdFields({ index, scene, change }: SceneFormProps) {
  const translate = useTranslate();
  const { vocabulary } = useEditorTools();
  const crowd = objectOf(scene.crowd);
  const edit = (crowdEdit: CrowdEdit) => change(crowdPatch(scene.crowd, crowdEdit));
  const preset = textOf(crowd.preset);
  return (
    <>
      <Picker label={translate('editor.crowd')} value={preset} options={vocabulary.crowdPresets} group="crowd" empty={translate('editor.crowdNone')} onChange={(chosen) => edit({ preset: chosen })} testId={`scene-crowd-${index}`} />
      {preset && <Picker label={translate('editor.crowdMood')} value={textOf(crowd.mood)} options={vocabulary.crowdMoods} group="crowdMood" empty={translate('editor.unset')} onChange={(mood) => edit({ mood })} />}
      {preset && <DensitySlider crowd={crowd} edit={edit} />}
    </>
  );
}
