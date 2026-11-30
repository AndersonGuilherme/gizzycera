import { VERSION as REMOTION_VERSION } from 'remotion/version';

/**
 * Bump by hand when the video draws differently from the same props (a scene, a card, a font, the captions): every
 * episode output is then rendered again instead of skipped.
 */
export const RENDER_VERSION = 1;

/** What the episode render skip depends on besides the props and the media: the pinned Remotion and our drawing. */
export const renderVersion = (): string => `remotion ${REMOTION_VERSION}; gizzy render ${RENDER_VERSION}`;
