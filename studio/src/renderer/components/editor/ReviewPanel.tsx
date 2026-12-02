import { useTranslate } from '../../i18n.ts';
import { reviewOf } from '../../editor/reviewReport.ts';
import { Spans } from '../guide/GuideBlocks.tsx';
import { GuideButton } from '../guide/ScriptGuide.tsx';
import { useEditorTools } from './EditorContext.ts';

function Items({ items, testId }: Readonly<{ items: readonly string[]; testId: string }>) {
  return <ul data-testid={testId}>{items.map((item, at) => <li key={at}><Spans text={item} /></li>)}</ul>;
}

function Folded({ title, items, testId }: Readonly<{ title: string; items: readonly string[]; testId: string }>) {
  if (items.length === 0) return null;
  return <details className="fold"><summary>{title}</summary><Items items={items} testId={testId} /></details>;
}

/**
 * "Revisão automática": after "Gerar com IA", what the AI's self-review left open (highlighted, with the app's failed
 * measures), and folded what it fixed and what was fine; beside the guide to writing a script.
 */
export function ReviewPanel() {
  const translate = useTranslate();
  const { document } = useEditorTools();
  if (document.review === undefined) return null;
  const report = reviewOf(document.review);
  const open = [...report.open, ...report.failed.map((item) => `${translate('ux.review.measure')} ${item}`)];
  return (
    <section className="card review-panel" data-testid="review-panel">
      <h2>{translate('ux.review.title')}</h2>
      <p className="muted small">{translate('ux.review.hint')}{report.applied === false && ` ${translate('ux.review.notApplied')}`}</p>
      {open.length > 0 ? <div className="review-open"><b>{translate('ux.review.open', { count: open.length })}</b><Items items={open} testId="review-open" /></div> : <p className="ok small">{translate('ux.review.nothingOpen')}</p>}
      <Folded title={translate('ux.review.fixed', { count: report.fixed.length })} items={report.fixed} testId="review-fixed" />
      <Folded title={translate('ux.review.ok', { count: report.ok.length })} items={report.ok} testId="review-ok" />
      <Folded title={translate('ux.review.problems')} items={report.problems} testId="review-problems" />
      <GuideButton testId="review-guide" />
    </section>
  );
}
