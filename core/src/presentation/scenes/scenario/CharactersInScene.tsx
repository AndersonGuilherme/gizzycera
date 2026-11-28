import { Fragment, type FC, type ReactNode } from 'react';
import { Stance } from '../../../domain/scenario/Stance.ts';
import { rigModels } from '../../rigs/rigModels.ts';
import type { CastMember } from '../SceneRegistry.ts';
import { ExtraFigure } from './stage/ExtrasInScene.tsx';
import { HeldProps, type PropsLayerProps } from './stage/PropsLayer.tsx';
import type { DrawnFigure } from './stage/stageFigures.ts';

// A faint warm halo ties the flat rig colors to the lit scene around them.
const AMBIENT_LIGHT = 'drop-shadow(0 0 14px rgba(255, 150, 70, 0.28))';

/** `figures`: the characters as the stage draws them this frame (`drawnFigures`); `stage`: its animals, props and clock. */
type CharactersProps = Readonly<{ figures: readonly DrawnFigure[]; cast: readonly CastMember[]; stage: Omit<PropsLayerProps, 'layer'> }>;

const OnSpot: FC<Readonly<{ figure: DrawnFigure; member: CastMember }>> = ({ figure: { spot, state, moving }, member }) => {
  const model = rigModels.get(member.rig ?? '');
  const rectangle = Stance.of(model.stance).rectangleFor(spot);
  return (
    <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y, filter: AMBIENT_LIGHT }}>
      <model.Component state={state} parameters={member.parameters} height={spot.height} side={spot.side} id={member.id} moving={moving} />
    </div>
  );
};

type Standing = Readonly<{ key: string; feet: number; node: ReactNode }>;

function charactersOf({ figures, cast, stage }: CharactersProps): Standing[] {
  return figures.flatMap((figure) => {
    const member = cast.find(({ id }) => id === figure.spot.character);
    if (!member?.rig) return [];
    const node = <><OnSpot figure={figure} member={member} /><HeldProps holder={member.id} stage={stage} /></>;
    return [{ key: `character/${member.id}`, feet: figure.spot.y, node }];
  });
}

function animalsOf({ stage }: CharactersProps): Standing[] {
  return stage.view.extras.map((extra) => {
    const node = <><ExtraFigure extra={extra} frame={stage.clock.frame} /><HeldProps holder={extra.id} stage={stage} /></>;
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
