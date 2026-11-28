import type { Box } from './Box.ts';
import type { Boxes } from './Boxes.ts';

/**
 * A character on screen, in video pixels: its head (with what it wears above it) and its whole drawing; `hovering` when
 * it has no legs (it hovers above its ground point: a butterfly, a fish).
 */
export type Figure = Readonly<{ id: string; head: Box; body: Box; hovering?: boolean }>;

const CAPTION = 'legenda';

function figureMessages(texts: Boxes, figure: Figure): string[] {
  const overHead = texts.overlapping(figure.head);
  const heads = overHead.map((text) => `${text.label} cobre a cabeça de ${figure.id}`);
  // The caption over the rest of the body hides it, the legs of one that stands (a HUD or a big text over a body is
  // fine: the face still reads).
  const body = texts.overlapping(figure.body).filter((text) => text.label === CAPTION && !overHead.includes(text));
  const part = figure.hovering ? '' : ' (as pernas)';
  return [...heads, ...body.map(() => `${CAPTION} cobre o corpo de ${figure.id}${part}`)];
}

/**
 * No text may cover a face, and the caption should not cover a body: what each text on screen covers of each character.
 * The `check` turns these into warnings (the video still renders).
 */
export function coveredFigures(texts: Boxes, figures: readonly Figure[]): string[] {
  return figures.flatMap((figure) => figureMessages(texts, figure));
}
