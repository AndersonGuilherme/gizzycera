import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Rectangle } from '../../../domain/layout/Box.ts';

type Size = Readonly<{ width: number; height: number }>;

// The shapes a drawing paints; anything inside defs, a clip path or a mask is not seen where it is defined.
const SHAPES = 'path, circle, ellipse, rect, polygon, polyline, line';
const UNSEEN = 'defs, clipPath, mask, pattern, symbol';

/** The union of the painted shapes' boxes under `stage`, in pixels from its top-left corner (undefined: nothing painted). */
export function paintedBox(stage: Element): Rectangle | undefined {
  const origin = stage.getBoundingClientRect();
  const boxes = [...stage.querySelectorAll(SHAPES)].filter((shape) => !shape.closest(UNSEEN)).map((shape) => shape.getBoundingClientRect()).filter((box) => box.width + box.height > 0);
  if (boxes.length === 0) return undefined;
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return { x: left - origin.left, y: top - origin.top, width: right - left, height: bottom - top };
}

/** The CSS transform that puts `box` inside `frame` with `margin` around it, centred across and resting on the bottom margin. */
export function fitTransform(box: Rectangle, frame: Size, margin: number): string {
  const scale = Math.min((frame.width - 2 * margin) / box.width, (frame.height - 2 * margin) / box.height);
  const x = (frame.width - box.width * scale) / 2 - box.x * scale;
  const y = frame.height - margin - (box.y + box.height) * scale;
  return `translate(${x}px, ${y}px) scale(${scale})`;
}

/**
 * Draws once at its natural size, measures what was painted and returns the transform that fits it in the frame: every
 * figure fills its thumbnail the same way, whatever its rig, hat or tail. The measure runs before the still is taken.
 */
export function useFitted(frame: Size, margin: number): Readonly<{ stage: RefObject<HTMLDivElement>; transform: string | undefined }> {
  const stage = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState<string>();
  useLayoutEffect(() => {
    const box = stage.current && paintedBox(stage.current);
    if (box) setTransform(fitTransform(box, { width: frame.width, height: frame.height }, margin));
    // Measured once, at the natural size: the size's numbers (not the object) are the dependencies.
  }, [frame.width, frame.height, margin]);
  return { stage, transform };
}
