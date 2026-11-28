import type { CSSProperties, FC } from 'react';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import { HudColors, type HudPalette } from '../../../domain/scenario/HudColors.ts';
import { HudLayout, type HudBar, type HudText } from '../../../domain/scenario/HudLayout.ts';
import type { Hud } from '../../../domain/script/SceneElements.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { TEXT_FONT } from '../fonts.ts';

// A dark parchment panel; the letters and the bar take the HUD colors (`HudColors`).
const COLORS = { panel: 'rgba(24, 16, 11, 0.72)', border: 'rgba(240, 214, 160, 0.35)', track: 'rgba(255, 240, 210, 0.16)' };

const placed = (rectangle: Rectangle): CSSProperties => ({ position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height });

const Text: FC<Readonly<{ text: HudText; color: string; align?: 'left' | 'right' }>> = ({ text, color, align = 'left' }) => (
  <div style={{ ...placed(text.rectangle), fontFamily: TEXT_FONT, fontWeight: 800, fontSize: text.fit.size, lineHeight: text.font.lineHeight(), color, textAlign: align, whiteSpace: 'nowrap', letterSpacing: 0.5 }}>
    {text.fit.lines[0]}
  </div>
);

const Bar: FC<Readonly<{ bar: HudBar; palette: HudPalette }>> = ({ bar, palette }) => (
  <>
    <Text text={bar.label} color={palette.label} />
    <div style={{ ...placed(bar.track), background: COLORS.track, borderRadius: bar.track.height / 2 }} />
    <div style={{ ...placed(bar.fill), background: `linear-gradient(90deg, ${palette.fillStart}, ${palette.fill})`, borderRadius: bar.track.height / 2 }} />
    <div style={{ ...placed(bar.percentArea), display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', fontFamily: TEXT_FONT, fontWeight: 900, fontSize: bar.label.fit.size * 1.15, color: palette.text }}>
      {bar.percent}
    </div>
  </>
);

/** The HUD in the top left corner of the safe area: fields on one line and the optional progress bar. */
export const HudView: FC<Readonly<{ hud: Hud; aspect: AspectRatio }>> = ({ hud, aspect }) => {
  const layout = HudLayout.for(hud, aspect);
  const palette = HudColors.of(hud);
  return (
    <>
      <div style={{ ...placed(layout.panel), background: COLORS.panel, border: `2px solid ${COLORS.border}`, borderRadius: 10, boxShadow: '0 8px 30px rgba(0,0,0,0.35)' }} />
      <Text text={layout.fields} color={palette.text} />
      {layout.bar && <Bar bar={layout.bar} palette={palette} />}
    </>
  );
};
