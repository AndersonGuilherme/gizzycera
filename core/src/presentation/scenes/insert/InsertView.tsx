import type { CSSProperties, FC } from 'react';
import type { MotionMode } from '../../../domain/camera/MotionMode.ts';
import { InsertLayout, type LabelDrawing } from '../../../domain/insert/insertLayout.ts';
import type { InsertOnScreen } from '../../../domain/insert/insertTrack.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import { DEFAULT_LOOK, type SeriesLook } from '../../../domain/series/Series.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { Fps } from '../../../domain/values/Time.ts';
import { propAsset } from '../../props/propLibrary.ts';
import { TEXT_FONT } from '../fonts.ts';
import { InsertDrawings } from './InsertDrawings.tsx';
import { InsertPaper } from './InsertPaper.tsx';
import { DocumentView } from './DocumentView.tsx';
import { writeOnOf } from '../../../domain/insert/documentWriteOn.ts';

/**
 * `frame`: the timeline frame on screen; `keepOut`: what the label and the drawings stay clear of (the gauge tags);
 * `look`: the series look its label plate takes (the gauges' own); `mode`: the project's motion mode.
 */
export type InsertViewProps = Readonly<{ onScreen: InsertOnScreen; aspect: AspectRatio; frame: number; keepOut?: readonly Rectangle[]; look?: SeriesLook; mode?: MotionMode }>;

const PLATE_RADIUS = 16;

const at = (rectangle: Rectangle): CSSProperties =>
  ({ position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height, boxSizing: 'border-box' });

const sizes = (id: string) => propAsset(id)?.viewBox;

// The label on a plate in the series look, its words on one line at the size `TextFit` chose (the one the check measured).
const Label: FC<Readonly<{ label: LabelDrawing; look: SeriesLook }>> = ({ label, look }) => (
  <>
    <div style={{ ...at(label.rectangle), background: look.background, border: `3px solid ${look.accent}`, borderRadius: PLATE_RADIUS }} />
    <div style={{ ...at(label.textArea), fontFamily: TEXT_FONT, fontWeight: 900, fontSize: label.fit.size, lineHeight: label.font.lineHeight(), color: look.text, whiteSpace: 'nowrap' }}>
      {label.fit.lines.join(' ')}
    </div>
  </>
);

/**
 * A full-frame insert over the stage: it comes on as a cut (no fade), its paper hides the stage, its drawings and its
 * label stay inside the safe area above the caption. The stage goes on under it.
 */
export const InsertView: FC<InsertViewProps> = ({ onScreen, aspect, frame, keepOut, look, mode = 'standard' }) => {
  const { insert } = onScreen;
  const plan = InsertLayout.for(insert, aspect, { sizes, keepOut });
  const seconds = (frame - onScreen.since) / Fps.DEFAULT.value();
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <InsertPaper paper={insert.paper} size={{ width: aspect.width(), height: aspect.height() }} area={plan.area} />
      {plan.document && insert.document && (
        <DocumentView drawing={plan.document} paper={insert.paper} writeOn={writeOnOf(onScreen.before?.document, insert.document)} sinceChange={frame - onScreen.since} />
      )}
      <InsertDrawings drawings={plan.drawings} clock={{ seconds, mode }} />
      {plan.label && <Label label={plan.label} look={{ ...DEFAULT_LOOK, ...look }} />}
    </div>
  );
};
