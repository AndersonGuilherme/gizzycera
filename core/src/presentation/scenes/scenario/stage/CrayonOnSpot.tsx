import type { FC, ReactNode } from 'react';
import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { StanceData } from '../../../../domain/scenario/Stance.ts';
import { CrayonFigure, CrayonShadow } from '../../../drawing/crayon/CrayonFigure.tsx';
import { drawsShadow, splitArm, type RigSplit } from '../../../rigs/RigModel.ts';

// The shadow's width in rig units: about the width of a child's stance, as on the approved art.
const SHADOW_WIDTH = 240;

const splitKey = (split: RigSplit | undefined): string => (split === undefined ? 'whole' : `${split.part}${splitArm(split) ?? ''}`);

/**
 * `drawing`: the rig's figure; `rectangle`: where the stage puts its box; `name`: the character (its crayon texture, the
 * same in each of its parts); `grounded`: its feet are on the floor (a figure up in the sky casts no shadow).
 */
type OnSpotProps = Readonly<{ drawing: ReactNode; rectangle: Rectangle; stance: StanceData; name: string; split?: RigSplit; grounded: boolean }>;

/** A character in crayon where the stage puts it: its crayon shadow under its feet, then the figure in its crayon filter. */
export const CrayonOnSpot: FC<OnSpotProps> = ({ drawing, rectangle, stance, name, split, grounded }) => {
  const scale = rectangle.height / stance.viewBox.height;
  const feet = { x: (stance.feet.x - stance.viewBox.x) * scale, y: (stance.feet.y - stance.viewBox.y) * scale };
  const id = `character-${name}-${splitKey(split)}`;
  return (
    <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y }}>
      {grounded && drawsShadow(split) && <CrayonShadow id={id} feet={feet} width={SHADOW_WIDTH * scale} />}
      <CrayonFigure id={id} name={name} size={rectangle}>{drawing}</CrayonFigure>
    </div>
  );
};
