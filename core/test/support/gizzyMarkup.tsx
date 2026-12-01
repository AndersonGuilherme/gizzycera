import { renderToStaticMarkup } from 'react-dom/server';
import type { Pose } from '../../src/domain/cast/PoseAndExpression.ts';
import type { OutfitName } from '../../src/domain/character/wardrobe/Wardrobe.ts';
import type { ValidatedParameters } from '../../src/presentation/rigs/RigModel.ts';
import { Gizzy } from '../../src/presentation/rigs/gizzy/Gizzy.tsx';
import { OUTFIT_DRAWINGS } from '../../src/presentation/rigs/gizzy/outfits/outfitDrawings.ts';
import { stillState } from '../../src/presentation/remotion/sheetParts.tsx';

/** One Gizzy drawn still in a pose, facing right, as static markup. */
export const gizzyMarkup = (parameters: ValidatedParameters, pose: Pose = 'neutral'): string =>
  renderToStaticMarkup(<Gizzy state={stillState({ pose })} parameters={parameters} height={630} side={1} id="markup" />);

/** Where an outfit's drawing ends (the legs start under it); none for an outfit without a drawing. */
export const outfitHem = (outfit: OutfitName): number | undefined => OUTFIT_DRAWINGS[outfit]?.hem;
