import type { FC } from 'react';
import { SCREEN_COLORS as COLORS, itemsOf, placedAt, type ScreenProps } from './ScreenParts.tsx';

// At or under this charge the battery fills in the danger colour (static: no blink, W5).
const LOW_BATTERY = 0.2;
const BARS = [0.35, 0.55, 0.75, 1] as const;
const BAR = { step: 2.5, width: 1.8 } as const;

// Four rising bars; without service they are hollow and crossed out (no words: the script says "sem serviço" if it must).
const Signal: FC<Readonly<{ off: boolean }>> = ({ off }) => (
  <svg width="100%" height="100%" viewBox="0 0 14.6 10" preserveAspectRatio="xMinYMid meet">
    {BARS.map((share, index) => (
      <rect key={index} x={0.3 + index * BAR.step} y={9.7 - share * 9.4} width={BAR.width} height={share * 9.4} rx={0.4}
        fill={off ? 'none' : COLORS.ink} stroke={off ? COLORS.muted : 'none'} strokeWidth={0.6} />
    ))}
    {off && <path d="M 10.6 0.8 L 14 4.2 M 14 0.8 L 10.6 4.2" stroke={COLORS.danger} strokeWidth={1.2} strokeLinecap="round" />}
  </svg>
);

const Bars: FC<ScreenProps> = ({ drawing }) => {
  const [on] = itemsOf(drawing, 'status-signal');
  const [off] = itemsOf(drawing, 'status-no-signal');
  const bars = on ?? off;
  if (!bars) return null;
  return <div style={placedAt(bars.rectangle)}><Signal off={bars === off} /></div>;
};

// The outline (its border as thick as the gap to the fill), the nub on the right and the fill, green or, low, red.
const Battery: FC<ScreenProps> = ({ drawing }) => {
  const [battery] = itemsOf(drawing, 'status-battery');
  const [fill] = itemsOf(drawing, 'status-battery-fill');
  if (!battery || !fill) return null;
  const body = battery.rectangle;
  const border = fill.rectangle.y - body.y;
  const low = fill.rectangle.width <= LOW_BATTERY * (body.width - 2 * border);
  const nub = { x: body.x + body.width, y: body.y + body.height * 0.3, width: border, height: body.height * 0.4 };
  return (
    <>
      <div style={{ ...placedAt(body), border: `${border * 0.6}px solid ${COLORS.ink}`, borderRadius: border * 1.5 }} />
      <div style={{ ...placedAt(nub), background: COLORS.ink, borderRadius: border / 2 }} />
      <div style={{ ...placedAt(fill.rectangle), background: low ? COLORS.danger : COLORS.ok, borderRadius: border / 2 }} />
    </>
  );
};

/** The status row's icons: the signal bars and the battery (its outline, its nub and its fill); the % is a text part. */
export const PhoneStatus: FC<ScreenProps> = ({ drawing }) => (
  <>
    <Bars drawing={drawing} />
    <Battery drawing={drawing} />
  </>
);
