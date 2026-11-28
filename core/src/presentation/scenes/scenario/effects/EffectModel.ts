import type { FC } from 'react';
import type { Effect } from '../../../../domain/script/SceneElements.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import type { Frame } from '../../../../domain/values/Time.ts';

/** `unit` is 1/1000 of the shorter side of the frame, as in the backgrounds. */
export type EffectProps = Readonly<{ effect: Effect; aspect: AspectRatio; frame: Frame; unit: number }>;

/** How an effect draws; the layer it is drawn in comes from the domain (`EFFECT_LAYERS`). */
export type EffectModel = Readonly<{ Component: FC<EffectProps> }>;
