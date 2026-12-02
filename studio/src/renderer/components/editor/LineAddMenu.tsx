import { useTranslate } from '../../i18n.ts';
import { ADD_ITEMS, addMenuOf, type AddItem } from '../../editor/addMenu.ts';
import { sceneAt } from '../../editor/sceneElements.ts';
import { useEditorTools } from './EditorContext.ts';

const ICONS: Readonly<Record<AddItem, string>> = { object: '🧸', effect: '🔔', interaction: '🤝', music: '🎵' };

// Where each item is edited in the open line: its fold (opened), then the field or button to go to.
const TARGETS: Readonly<Record<AddItem, (index: number) => Readonly<{ fold: string; target: string; click?: boolean }>>> = {
  object: (index) => ({ fold: `elements-${index}`, target: `add-element-${index}`, click: true }),
  effect: (index) => ({ fold: `extras-${index}`, target: `sfx-${index}` }),
  interaction: (index) => ({ fold: `moment-${index}`, target: `interactions-${index}` }),
  music: (index) => ({ fold: `line-music-${index}-fold`, target: `line-music-${index}-fold` }),
};

const byTestId = <Element extends HTMLElement>(id: string) => window.document.querySelector<Element>(`[data-testid="${id}"]`);

// Opens the fold, then (once it is drawn) brings the field into view, focused, or presses the button (the gallery).
function reveal(item: AddItem, index: number): void {
  const { fold, target, click } = TARGETS[item](index);
  const details = byTestId<HTMLDetailsElement>(fold);
  if (details) details.open = true;
  requestAnimationFrame(() => {
    const element = byTestId(target);
    element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (click) return element?.click();
    element?.focus({ preventScroll: true });
  });
}

/** "Adicionar na cena": an object, a sound effect, an interaction or a music change for this line, and what each is. */
export function LineAddMenu({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { script } = useEditorTools();
  const offered = addMenuOf(sceneAt(script.lines, index)?.scene.type);
  return (
    <div className="add-menu" data-testid={`add-menu-${index}`}>
      <span className="field-label">{translate('ux.add.title')}</span>
      <div className="row">
        {ADD_ITEMS.map((item) => <button key={item} type="button" className="chalk-button small" disabled={!offered[item]} title={translate(offered[item] ? `ux.add.${item}Hint` : 'ux.add.needsStage')} data-testid={`add-${item}-${index}`} onClick={() => reveal(item, index)}><span aria-hidden="true">{ICONS[item]}</span> {translate(`ux.add.${item}`)}</button>)}
      </div>
      <details className="fold explain"><summary>{translate('ux.learnMore')}</summary>
        <ul>{ADD_ITEMS.map((item) => <li key={item}><b>{translate(`ux.add.${item}`)}:</b> {translate(`ux.add.${item}Hint`)}</li>)}</ul>
        {!offered.object && <p className="muted small">{translate('ux.add.needsStage')}</p>}
      </details>
    </div>
  );
}
