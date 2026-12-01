import { shade } from '../../svg.ts';
import { basePaints, type HeadwearStyle } from './HeadwearStyle.ts';

/** A white veil: the drape behind the head a touch darker, the band round the neck in the accent linen. */
export const veil: HeadwearStyle = (palette) => ({ ...basePaints(palette), band: { fill: shade(palette.main, -0.1) }, accent: { fill: palette.accent } });
