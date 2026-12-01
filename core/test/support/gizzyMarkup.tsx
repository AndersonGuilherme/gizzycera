import { renderToStaticMarkup } from 'react-dom/server';
import type { Pose } from '../../src/domain/cast/PoseAndExpression.ts';
import type { ValidatedParameters } from '../../src/presentation/rigs/RigModel.ts';
import { Gizzy } from '../../src/presentation/rigs/gizzy/Gizzy.tsx';
import { stillState } from '../../src/presentation/remotion/sheetParts.tsx';

/** One Gizzy drawn still in a pose, facing right, as static markup. */
export const gizzyMarkup = (parameters: ValidatedParameters, pose: Pose = 'neutral'): string =>
  renderToStaticMarkup(<Gizzy state={stillState({ pose })} parameters={parameters} height={630} side={1} id="markup" />);
