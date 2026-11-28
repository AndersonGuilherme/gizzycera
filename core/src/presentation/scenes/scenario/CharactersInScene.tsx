import { Fragment, type FC, type ReactNode } from 'react';
import { Stance } from '../../../domain/scenario/Stance.ts';
import { ElementPlacement } from '../../../domain/stage/ElementPlacement.ts';
import { rigModels } from '../../rigs/rigModels.ts';
import type { CastMember } from '../SceneRegistry.ts';
import { ExtraFigure } from './stage/ExtrasInScene.tsx';
import { HeldProps, type PropsLayerProps } from './stage/PropsLayer.tsx';
import type { DrawnFigure } from './stage/stageFigures.ts';

// A faint warm halo ties the flat rig colors to the lit scene around them.
const AMBIENT_LIGHT = 'drop-shadow(0 0 14px rgba(255, 150, 70, 0.28))';

/**
 * `figures`: the characters as the stage draws them this frame (`drawnFigures`); `stage`: its animals, props and clock;
 * `ground`: the ground line (px), above which a figure is up in the sky.
 */
type CharactersProps = Readonly<{ figures: readonly DrawnFigure[]; stage: Omit<PropsLayerProps, 'layer'>; ground: number }>;
type Air = Readonly<{ ground: number; gentle: boolean }>;

const OnSpot: FC<Readonly<{ figure: DrawnFigure; member: CastMember; air: Air }>> = ({ figure: { spot, state, moving }, member, air }) => {
  const model = rigModels.get(member.rig ?? '');
  const rectangle = Stance.of(model.stance).rectangleFor(spot);
  return (
    <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y, filter: AMBIENT_LIGHT }}>
      <model.Component state={state} parameters={member.parameters} height={spot.height} side={spot.side} id={member.id} moving={moving}
        aloft={ElementPlacement.aloft(spot, air.ground)} gentle={air.gentle} />
    </div>
  );
};

type Standing = Readonly<{ key: string; feet: number; node: ReactNode }>;

const airOf = ({ stage, ground }: CharactersProps): Air => ({ ground, gentle: stage.clock.mode === 'gentle' });

function charactersOf(props: CharactersProps): Standing[] {
  const { figures, stage } = props;
  return figures.flatMap((figure) => {
    const { member } = figure;
    if (!member?.rig) return [];
    const node = <><OnSpot figure={figure} member={member} air={airOf(props)} /><HeldProps holder={member.id} stage={stage} /></>;
    return [{ key: `character/${member.id}`, feet: figure.spot.y, node }];
  });
}

function animalsOf(props: CharactersProps): Standing[] {
  const { stage } = props;
  return stage.view.extras.map((extra) => {
    const node = <><ExtraFigure extra={extra} frame={stage.clock.frame} {...airOf(props)} /><HeldProps holder={extra.id} stage={stage} /></>;
    return { key: `extra/${extra.id}`, feet: extra.spot.y, node };
  });
}

/**
 * The characters and the stage's animals together, each with what it holds, from back to front by where their feet are
 * (higher on the frame is farther); at equal feet, the characters keep their order from the back and the animals come
 * after them.
 */
export const CharactersInScene: FC<CharactersProps> = (props) => {
  const standing = [...charactersOf(props), ...animalsOf(props)].sort((first, second) => first.feet - second.feet);
  return <>{standing.map(({ key, node }) => <Fragment key={key}>{node}</Fragment>)}</>;
};
