import type { FC } from 'react';
import { BigTextLayout, Entrance } from '../../../domain/scenario/BigTextLayout.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import type { BigText } from '../../../domain/script/SceneElements.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import type { Frame } from '../../../domain/values/Time.ts';
import { TEXT_FONT } from '../fonts.ts';

// Thumbnail lettering: heavy, white by default, with a dark outline and a drop shadow so it reads over any scene.
const OUTLINE = '0 0 2px #120b07, 0 6px 0 rgba(18, 11, 7, 0.55), 0 0 28px rgba(0, 0, 0, 0.55)';

// A centred text grows from its middle; the usual one from its left edge (the style of old scenes is unchanged).
const ALIGNED = {
  start: { transformOrigin: '0% 50%' },
  center: { transformOrigin: '50% 50%', textAlign: 'center' },
  'center-low': { transformOrigin: '50% 50%', textAlign: 'center' },
} as const;

type BigTextProps = Readonly<{ scene: ScenarioScene & Readonly<{ highlight: BigText }>; aspect: AspectRatio; frame: Frame }>;

/** The big text of the scene, placed clear of the heads and fitted by `TextFit` in its box, with its entrance (`pop` or `rise`). */
export const BigTextView: FC<BigTextProps> = ({ scene, aspect, frame }) => {
  const bigText = scene.highlight;
  const { rectangle, fit, font } = BigTextLayout.inScene(scene, aspect);
  const step = Entrance.of(bigText.entrance).at(frame);
  return (
    <div
      style={{
        position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height,
        fontFamily: TEXT_FONT, fontWeight: 900, fontSize: fit.size, lineHeight: font.lineHeight(), color: bigText.color ?? '#ffffff',
        textShadow: OUTLINE, WebkitTextStroke: `${Math.round(fit.size / 40)}px #120b07`, paintOrder: 'stroke fill',
        opacity: step.opacity, transform: `translateY(${step.y}px) scale(${step.scale})`, ...ALIGNED[bigText.align ?? 'start'],
      }}
    >
      {fit.lines.map((line, index) => <div key={index} style={{ whiteSpace: 'nowrap' }}>{line}</div>)}
    </div>
  );
};
