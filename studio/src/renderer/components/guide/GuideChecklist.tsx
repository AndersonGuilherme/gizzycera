import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import { checklistAreas } from '../../guide/checklist.ts';
import { CHECKLIST_TEXT } from '../../guide/guideTexts.ts';

const AREAS = checklistAreas(CHECKLIST_TEXT);

/** The review checklist of the knowledge base, by area, to tick while reading the script (the ticks are not kept). */
export function GuideChecklist() {
  const translate = useTranslate();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const tick = (id: string) => setTicked((current) => new Set(current.has(id) ? [...current].filter((each) => each !== id) : [...current, id]));
  return (
    <div className="guide-page" data-testid="guide-checklist">
      <p className="muted small">{translate('ux.guide.checklistHint')}</p>
      {AREAS.map(({ area, items }) => (
        <section key={area}>
          <h4>{area}</h4>
          {items.map(({ id, question, mode }) => (
            <label key={id} className="check guide-check"><input type="checkbox" checked={ticked.has(id)} onChange={() => tick(id)} /> {question}{mode === 'auto' && <span className="badge quiet">{translate('ux.guide.measured')}</span>}</label>
          ))}
        </section>
      ))}
    </div>
  );
}
