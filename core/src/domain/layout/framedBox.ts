import type { Framing } from '../camera/Framing.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { Box } from './Box.ts';

/**
 * Where a box of the camera plane lands on screen under a framing: grown by the zoom around the center of the frame,
 * then moved by the offset (a share of the frame), as the plane's CSS transform does. The rotation (a shake) is left out.
 */
export function framedBox(box: Box, framing: Framing, aspect: AspectRatio): Box {
  const [centerX, centerY] = [aspect.width() / 2, aspect.height() / 2];
  const x = centerX + framing.x * aspect.width() + (box.x - centerX) * framing.zoom;
  const y = centerY + framing.y * aspect.height() + (box.y - centerY) * framing.zoom;
  return Box.of(box.label, { x, y, width: box.width * framing.zoom, height: box.height * framing.zoom });
}
