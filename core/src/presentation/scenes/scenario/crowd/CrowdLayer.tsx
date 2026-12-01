import { useMemo, type FC } from 'react';
import type { MotionMode } from '../../../../domain/camera/MotionMode.ts';
import { crowdLayout, type CrowdFigure } from '../../../../domain/crowd/CrowdLayout.ts';
import type { CrowdJson } from '../../../../domain/crowd/CrowdPresets.ts';
import { crowdPoseNow, type CrowdShift } from '../../../../domain/crowd/CrowdShift.ts';
import type { Rectangle } from '../../../../domain/layout/Box.ts';
import { BackdropLayout } from '../../../../domain/scenario/BackdropLayout.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import { CrowdPerson } from './CrowdPerson.tsx';

/**
 * The scene's crowd, the frame, the seconds on its clock, how much things may move, the boxes no head may meet (the HUD,
 * the big text) and the crowd's last change by a beat (its mood eases from the crowd before).
 */
export type CrowdLayerProps = Readonly<{
  crowd: CrowdJson; aspect: AspectRatio; seconds: number; mode: MotionMode; keepClear: readonly Rectangle[]; shift?: CrowdShift;
}>;

// The figures change only with the crowd's place in the frame (never with its mood): planned once per crowd and frame size.
function useFigures({ crowd, aspect, keepClear }: CrowdLayerProps): readonly CrowdFigure[] {
  const key = JSON.stringify([crowd.preset, crowd.density, crowd.seed, aspect.text(), keepClear]);
  return useMemo(() => crowdLayout(crowd, { backdrop: BackdropLayout.for(aspect), aspect, keepClear }), [key]);
}

const seedOf = (crowd: CrowdJson, figure: CrowdFigure) => `${crowd.seed ?? crowd.preset}/${figure.row}/${Math.round(figure.x)}`;

/** The background extras over the whole frame, back row first; they are drawn behind the cast, so no face is ever covered. */
export const CrowdLayer: FC<CrowdLayerProps> = (props) => {
  const { crowd, aspect, seconds, mode, shift } = props;
  const figures = useFigures(props);
  return (
    <svg data-crowd="" width={aspect.width()} height={aspect.height()} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
      {figures.map((figure) => (
        <CrowdPerson key={seedOf(crowd, figure)} figure={figure} pose={crowdPoseNow(crowd, figure, { seconds, mode, shift })} seed={seedOf(crowd, figure)} clothes={crowd.look} />
      ))}
    </svg>
  );
};
