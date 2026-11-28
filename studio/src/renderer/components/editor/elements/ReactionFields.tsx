import { LIBRARY_ENTRIES } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import { namesLanguageOf, withKey, type Json } from '../../../editor/sceneElements.ts';
import { litOf, withPropLit } from '../../../editor/stageChanges.ts';
import { Picker } from '../../common/Picker.tsx';
import { Segmented } from '../../common/Segmented.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;

const UNSET = 'unset';
// A wind turned on starts gentle, from the right; the slider goes from calm to the strongest the engine allows.
const FRESH_WIND = { strength: 0.5, from: 'right' };
const STRENGTH = { min: 0, max: 1, step: 0.1 } as const;
// A prop's own light, as the segmented choice shows it (unset: the line leaves it as it was).
const LIT_CHOICES = { on: true, off: false, unset: undefined } as const;
type LitChoice = keyof typeof LIT_CHOICES;
const LIT_OF: Readonly<Record<string, LitChoice>> = { true: 'on', false: 'off', undefined: 'unset' };

const objectOf = (value: unknown): Json | undefined => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined);

// The wind of the line: its strength (0 is calm: the wind stops) and the side it blows from.
function WindTuning({ moment, index, wind }: Moment & Readonly<{ wind: Json }>) {
  const translate = useTranslate();
  const { vocabulary, set } = moment;
  const strength = typeof wind.strength === 'number' ? wind.strength : FRESH_WIND.strength;
  const side = typeof wind.from === 'string' ? wind.from : FRESH_WIND.from;
  return (
    <>
      <label className="field">
        <span className="field-label">{translate('editor.windStrength', { strength: strength.toFixed(1) })}</span>
        <input type="range" {...STRENGTH} value={strength} data-testid={`wind-strength-${index}`} onChange={(event) => set('wind', { ...wind, strength: Number(event.target.value) })} />
      </label>
      <Segmented label={translate('editor.windFrom')} value={side} options={vocabulary.windSides} name={(option) => labelOf(translate, 'position', option)} onChange={(from) => set('wind', withKey(wind, 'from', from))} testId={`wind-from-${index}`} />
    </>
  );
}

// "vento": turned on for this line (a fresh wind starts gentle), then tuned.
function WindField({ moment, index }: Moment) {
  const translate = useTranslate();
  const wind = objectOf(moment.line.wind);
  return (
    <div className="moment-row" data-testid={`wind-${index}`}>
      <label className="check"><input type="checkbox" checked={wind !== undefined} data-testid={`wind-on-${index}`} onChange={(event) => moment.set('wind', event.target.checked ? FRESH_WIND : undefined)} />{translate('editor.windOn')}</label>
      {wind && <WindTuning moment={moment} index={index} wind={wind} />}
      <p className="muted small">{translate('editor.windHint')}</p>
    </div>
  );
}

// "luzes": on, dim or off from this line on; unset leaves the room as it was.
function LightsField({ moment, index }: Moment) {
  const translate = useTranslate();
  const { line, vocabulary, set } = moment;
  const value = typeof line.lights === 'string' ? line.lights : UNSET;
  return (
    <div className="moment-row" data-testid={`lights-${index}`}>
      <Segmented label={translate('editor.lights')} value={value} options={[...vocabulary.lights, UNSET]} name={(option) => labelOf(translate, 'light', option)} onChange={(lights) => set('lights', lights === UNSET ? undefined : lights)} testId={`lights-choice-${index}`} />
    </div>
  );
}

// "abre/fecha": which prop opens (or closes, checked).
function OpenField({ moment, index }: Moment) {
  const translate = useTranslate();
  const { line, stage, set } = moment;
  const open = objectOf(line.open);
  const prop = typeof open?.prop === 'string' ? open.prop : undefined;
  return (
    <div className="moment-row" data-testid={`open-${index}`}>
      <Picker label={translate('editor.open')} value={prop} options={stage.openable} empty={translate('editor.unset')} onChange={(next) => set('open', next && { ...open, prop: next })} testId={`open-prop-${index}`} />
      {open && <label className="check"><input type="checkbox" checked={open.closed === true} data-testid={`open-closed-${index}`} onChange={(event) => set('open', withKey(open, 'closed', event.target.checked || undefined))} />{translate('editor.openClosed')}</label>}
    </div>
  );
}

// A prop's own light (a lamp, a screen): lit, put out or left as it was, one choice per prop on stage.
function PropLights({ moment, index }: Moment) {
  const translate = useTranslate();
  const { line, stage, update, document } = moment;
  // A fresh id is its library item's, or that with a number (`lamp-2`).
  const nameOf = (id: string) => LIBRARY_ENTRIES.find((entry) => entry.id === id.replace(/-\d+$/, ''))?.names[namesLanguageOf(document.language)] ?? id;
  return stage.lightable.map((id) => (
    <div key={id} className="moment-row" data-testid={`lit-${index}-${id}`}>
      <Segmented label={translate('editor.propLight', { name: nameOf(id) })} value={LIT_OF[String(litOf(line, id))]!} options={Object.keys(LIT_CHOICES) as LitChoice[]} name={(option) => labelOf(translate, 'lit', option)} onChange={(choice) => update((current) => withPropLit(current, id, LIT_CHOICES[choice]), `${index}.lit.${id}`)} testId={`lit-choice-${index}-${id}`} />
    </div>
  ));
}

/** "Reações": the wind, the lights, a prop opening or closing and a prop's own light. */
export function ReactionFields({ moment, index }: Moment) {
  const translate = useTranslate();
  return (
    <fieldset className="moment-group" data-testid={`reactions-${index}`}>
      <legend>{translate('editor.reactions')}</legend>
      <WindField moment={moment} index={index} />
      <LightsField moment={moment} index={index} />
      <PropLights moment={moment} index={index} />
      {moment.stage.openable.length > 0 && <OpenField moment={moment} index={index} />}
      <p className="muted small">{translate('editor.lightsHint')}</p>
    </fieldset>
  );
}
