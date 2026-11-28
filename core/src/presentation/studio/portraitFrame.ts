import type { Rectangle } from '../../domain/layout/Box.ts';
import type { StanceData } from '../../domain/scenario/Stance.ts';

// How far down from the view box top a portrait shows (head and shoulders), and the room left above the highest point.
const SHOULDERS = 290;
const ROOM = 8;

// An animal's portrait: its head box with this much room around it (a share of the box's longer side, each way).
const HEAD_ROOM = 0.2;

// The square around a head that stands low in the frame (an animal: a cat's head is at its shoulder height, not on top).
function aroundHead(head: Rectangle): Rectangle {
  const side = Math.max(head.width, head.height) * (1 + 2 * HEAD_ROOM);
  return { x: head.x + head.width / 2 - side / 2, y: head.y + head.height / 2 - side / 2, width: side, height: side };
}

/**
 * The square a head-and-shoulders thumbnail shows, in rig units: from above the character's top reach (a tall hat, a
 * plume, antennae; the view box top when it stays inside) down to the shoulders, centered on the body. A head whose
 * middle is below those shoulders (an animal) gets a square around it instead.
 */
export function portraitFrame({ viewBox, top, head }: StanceData): Rectangle {
  const bottom = viewBox.y + SHOULDERS;
  if (head && head.y + head.height / 2 > bottom) return aroundHead(head);
  const y = top === undefined ? viewBox.y : Math.min(viewBox.y, top - ROOM);
  const side = bottom - y;
  return { x: viewBox.x + viewBox.width / 2 - side / 2, y, width: side, height: side };
}
