import type { FC } from 'react';
import type { DocumentDrawing } from '../../../domain/insert/documentLayout.ts';
import { writtenShare, type WriteOn } from '../../../domain/insert/documentWriteOn.ts';
import { PAPER_LOOKS } from '../../../domain/insert/insertPapers.ts';
import type { InsertPaper } from '../../../domain/script/Insert.ts';
import { DocumentCells, type Shown } from './DocumentCells.tsx';

/** `writeOn`: what the beat's new document writes on, `sinceChange` frames ago (nothing when it just cut in). */
export type DocumentViewProps = Readonly<{ drawing: DocumentDrawing; paper: InsertPaper; writeOn: WriteOn; sinceChange: number }>;

const SHEET_RADIUS = 6;

// The new words show as far as they are written; a new strike is drawn across as it goes; anything else shows whole.
function shownOf(writeOn: WriteOn, sinceChange: number): Shown {
  const share = writtenShare(sinceChange);
  return {
    text: (key) => (writeOn.texts.has(key) ? share : 1),
    strike: (key) => (writeOn.texts.has(key) || writeOn.strikes.has(key) ? share : 1),
  };
}

/** A document insert: its pages as sheets on the insert's paper, their words in print or in the hands, written on by a beat. */
export const DocumentView: FC<DocumentViewProps> = ({ drawing, paper, writeOn, sinceChange }) => {
  const look = PAPER_LOOKS[paper];
  const shown = shownOf(writeOn, sinceChange);
  return (
    <>
      {drawing.pages.map((page, index) => (
        <div key={index}>
          <div style={{ position: 'absolute', left: page.sheet.x, top: page.sheet.y, width: page.sheet.width, height: page.sheet.height, background: look.sheet, border: `3px solid ${look.edge}`, borderRadius: SHEET_RADIUS, boxSizing: 'border-box' }} />
          <DocumentCells page={page} name={`p${index}`} shown={shown} />
        </div>
      ))}
    </>
  );
};
