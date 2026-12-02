import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import { GUIDE_PAGES } from '../../guide/guideTexts.ts';
import { Icon } from '../common/Icon.tsx';
import { GuideBlocks } from './GuideBlocks.tsx';
import { GuideChecklist } from './GuideChecklist.tsx';

type PageId = (typeof GUIDE_PAGES)[number]['id'] | 'checklist';
const PAGE_IDS: readonly PageId[] = [...GUIDE_PAGES.map(({ id }) => id), 'checklist'];

function Page({ id }: Readonly<{ id: PageId }>) {
  const page = GUIDE_PAGES.find((each) => each.id === id);
  return page ? <GuideBlocks text={page.text} /> : <GuideChecklist />;
}

/** "Como escrever um bom roteiro": the knowledge base's guides as tabs, readable without any AI. */
function GuideDialog({ onClose }: Readonly<{ onClose: () => void }>) {
  const translate = useTranslate();
  const [page, setPage] = useState<PageId>('steps');
  return (
    <div className="overlay" role="presentation" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog card guide-dialog" role="dialog" aria-modal="true" aria-label={translate('ux.guide.title')} data-testid="script-guide">
        <div className="screen-top"><h2>{translate('ux.guide.title')}</h2><button type="button" className="chalk-button small quiet" data-testid="guide-close" onClick={onClose}>{translate('ux.close')}</button></div>
        <nav className="guide-tabs">{PAGE_IDS.map((id) => <button key={id} type="button" className={`chip-button${id === page ? ' on' : ''}`} data-testid={`guide-tab-${id}`} onClick={() => setPage(id)}>{translate(`ux.guide.page.${id}`)}</button>)}</nav>
        <div className="guide-body"><Page id={page} /></div>
        <p className="muted small">{translate('ux.guide.source')}</p>
      </div>
    </div>
  );
}

/** The button that opens the guide to writing a script (the script editor and the new project show it). */
export function GuideButton({ testId }: Readonly<{ testId: string }>) {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="chalk-button small" data-testid={testId} onClick={() => setOpen(true)}><Icon name="help" /> {translate('ux.guide.open')}</button>
      {open && <GuideDialog onClose={() => setOpen(false)} />}
    </>
  );
}
