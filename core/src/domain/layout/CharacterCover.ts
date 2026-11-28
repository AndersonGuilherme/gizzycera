import type { Box } from './Box.ts';
import type { Boxes } from './Boxes.ts';

/** A character on screen, in video pixels: its head (with what it wears above it) and its whole drawing. */
export type Figure = Readonly<{ id: string; head: Box; body: Box }>;

const CAPTION = 'legenda';

function figureMessages(texts: Boxes, figure: Figure): string[] {
  const overHead = texts.overlapping(figure.head);
  const heads = overHead.map((text) => `${text.label} cobre a cabeça de ${figure.id}`);
  // The caption over the rest of the body hides the legs (a HUD or a big text over a body is fine: the face still reads).
  const legs = texts.overlapping(figure.body).filter((text) => text.label === CAPTION && !overHead.includes(text));
  return [...heads, ...legs.map(() => `${CAPTION} cobre o corpo de ${figure.id} (as pernas)`)];
}

/**
 * No text may cover a face, and the caption should not cover a body: what each text on screen covers of each character.
 * The `check` turns these into warnings (the video still renders).
 */
export function coveredFigures(texts: Boxes, figures: readonly Figure[]): string[] {
  return figures.flatMap((figure) => figureMessages(texts, figure));
}
