import { useTranslate } from '../../i18n.ts';

// A small picture of the idea: chapters in order, each one holding its lines.
function Diagram() {
  const translate = useTranslate();
  const chapters = [['1', '2', '3'], ['4', '5'], ['6', '7', '8']];
  return (
    <div className="chapters-diagram" aria-hidden="true">
      {chapters.map((lines, at) => (
        <div key={at} className="chapter-box">
          <b>{translate('ux.chapters.diagramName', { number: at + 1 })}</b>
          <span className="chapter-lines">{lines.map((line) => <span key={line}>{translate('ux.chapters.diagramLine', { number: line })}</span>)}</span>
        </div>
      ))}
    </div>
  );
}

/** What chapters are and what they do (and do not do) in the video. */
export function ChaptersHelp() {
  const translate = useTranslate();
  return (
    <details className="fold explain" open data-testid="chapters-help">
      <summary>{translate('ux.chapters.title')}</summary>
      <p>{translate('ux.chapters.what')}</p>
      <Diagram />
      <ul>
        <li>{translate('ux.chapters.organize')}</li>
        <li>{translate('ux.chapters.lesson')}</li>
        <li>{translate('ux.chapters.preview')}</li>
      </ul>
      <p className="muted small">{translate('ux.chapters.not')}</p>
    </details>
  );
}
