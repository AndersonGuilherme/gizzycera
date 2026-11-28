import type { FC } from 'react';
import type { Effect } from '../../../domain/script/SceneElements.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import type { Frame } from '../../../domain/values/Time.ts';
import { EFFECT_LAYERS, type EffectLayer } from '../../../domain/scenario/EffectLayers.ts';
import { effectRegistry } from './effects/effectRegistry.ts';

type EffectsProps = Readonly<{ effects: readonly Effect[]; layer: EffectLayer; aspect: AspectRatio; frame: Frame }>;

/** The scene's effects that live in one layer, in the order the script lists them. */
export const EffectsView: FC<EffectsProps> = ({ effects, layer, aspect, frame }) => {
  const unit = Math.min(aspect.width(), aspect.height()) / 1000;
  return (
    <>
      {effects.map((effect, index) => {
        if (EFFECT_LAYERS[effect.type] !== layer) return null;
        const model = effectRegistry[effect.type];
        return <model.Component key={index} effect={effect} aspect={aspect} frame={frame} unit={unit} />;
      })}
    </>
  );
};
