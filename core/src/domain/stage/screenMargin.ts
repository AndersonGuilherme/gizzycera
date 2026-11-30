/** How near a frame edge (frame widths) a character the stage places on its own may stand: about half a figure's width. */
export const SCREEN_MARGIN = 0.06;

/** An x (frame widths) kept on screen, `SCREEN_MARGIN` in from either edge. */
export const onScreen = (x: number): number => Math.min(1 - SCREEN_MARGIN, Math.max(SCREEN_MARGIN, x));
