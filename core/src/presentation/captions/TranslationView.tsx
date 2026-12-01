import type { FC } from 'react';
import { TRANSLATION_CAPTION } from '../../domain/caption/translationCaption.ts';
import type { Format } from '../../domain/project/Project.ts';
import type { AspectRatio } from '../../domain/values/AspectRatio.ts';
import { TEXT_FONT } from '../scenes/fonts.ts';

// A warm cream in italics on a dark pill: it reads as a translation, apart from the white spoken caption above it.
const COLORS = { text: '#ffe9b0', pill: 'rgba(18, 11, 7, 0.74)' } as const;

type TranslationProps = Readonly<{ text: string; aspect: AspectRatio; format: Format }>;

/** What a line in another language means, on one line under its caption (`TRANSLATION_CAPTION` places and fits it). */
export const TranslationView: FC<TranslationProps> = ({ text, aspect, format }) => {
  const place = TRANSLATION_CAPTION.rectangle(aspect, format);
  const fit = TRANSLATION_CAPTION.fit(text, aspect, format);
  return (
    <div style={{ position: 'absolute', left: place.x, top: place.y, width: place.width, height: place.height, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          height: place.height, borderRadius: place.height / 2, background: COLORS.pill, color: COLORS.text, padding: `0 ${TRANSLATION_CAPTION.padding}px`,
          display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', fontFamily: TEXT_FONT, fontWeight: 700, fontStyle: 'italic', fontSize: fit.size,
        }}
      >
        {fit.lines.join(' ')}
      </div>
    </div>
  );
};
