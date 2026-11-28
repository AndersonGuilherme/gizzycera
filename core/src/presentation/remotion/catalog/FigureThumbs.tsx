import type { FC, ReactNode } from 'react';
import type { Expression } from '../../../domain/cast/PoseAndExpression.ts';
import { propAsset } from '../../props/propLibrary.ts';
import { PropView } from '../../props/PropView.tsx';
import { SCENE_LIBRARY } from '../../props/SceneLibraryFromCatalog.ts';
import type { ValidatedParameters } from '../../rigs/RigModel.ts';
import { rigModels } from '../../rigs/rigModels.ts';
import { stillState } from '../sheetParts.tsx';
import { useFitted } from './fitDrawing.ts';
import { MissingThumb, THUMB_HEIGHT } from './thumbSizes.tsx';

const FRAME = { width: THUMB_HEIGHT, height: THUMB_HEIGHT };
// Room around the drawing: its chalk outline and wobble reach a little past the shapes' own boxes.
const MARGIN = 18;
// The size a figure is drawn at before it is measured and fitted (big enough that the chalk lines keep their shape).
const NATURAL = 600;

/** A drawing measured and fitted into the square thumbnail, standing on its bottom margin (the rest stays transparent). */
const Fitted: FC<Readonly<{ children: ReactNode }>> = ({ children }) => {
  const { stage, transform } = useFitted(FRAME, MARGIN);
  return (
    <div style={{ ...FRAME, position: 'relative', overflow: 'hidden' }}>
      <div ref={stage} style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform, visibility: transform ? 'visible' : 'hidden' }}>
        {children}
      </div>
    </div>
  );
};

export type CharacterLook = Readonly<{ rig: string; parameters: ValidatedParameters; expression: Expression }>;

/** A ready character (or creature) whole, with its default expression. */
export const CharacterThumb: FC<Readonly<{ look: CharacterLook }>> = ({ look }) => {
  const model = rigModels.get(look.rig);
  return (
    <Fitted>
      <model.Component state={stillState({ expression: look.expression })} parameters={look.parameters} height={NATURAL} side={1} id={`catalog-${look.rig}`} />
    </Fitted>
  );
};

/** A library animal at rest, in its default colours. */
export const AnimalThumb: FC<Readonly<{ look: Readonly<{ animal: string }> }>> = ({ look }) => {
  const facts = SCENE_LIBRARY.animal(look.animal);
  const model = facts && rigModels.get(facts.rig);
  if (!facts || !model) return <MissingThumb id={look.animal} />;
  return (
    <Fitted>
      <model.Component state={stillState({ expression: 'happy' })} parameters={facts.parameters} height={NATURAL} side={1} id={`catalog-${facts.id}`} />
    </Fitted>
  );
};

/** A library prop in its default colours. */
export const PropThumb: FC<Readonly<{ look: Readonly<{ prop: string }> }>> = ({ look }) => {
  const asset = propAsset(look.prop);
  if (!asset) return <MissingThumb id={look.prop} />;
  return (
    <Fitted>
      <PropView asset={asset} height={NATURAL} seed={`${asset.id}/catalog`} chalk={NATURAL / 90} />
    </Fitted>
  );
};
