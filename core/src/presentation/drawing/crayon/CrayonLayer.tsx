import type { FC, ReactNode } from 'react';
import type { Point } from '../../../domain/script/SceneElements.ts';

type LayerProps = Readonly<{ filter: string; angle: number; center: Point; children: ReactNode }>;

/**
 * Drawing inside the crayon filter `filter`, with the hatching at `angle` degrees: the filter works in a group turned by
 * the angle around `center` and the drawing is turned back, so only the texture runs diagonally.
 */
export const CrayonLayer: FC<LayerProps> = ({ filter, angle, center, children }) => (
  <g transform={`rotate(${angle} ${center.x} ${center.y})`}>
    <g filter={`url(#${filter})`}>
      <g transform={`rotate(${-angle} ${center.x} ${center.y})`}>{children}</g>
    </g>
  </g>
);
