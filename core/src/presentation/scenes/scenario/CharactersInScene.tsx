import { Fragment, type FC, type ReactNode } from 'react';
import { Stance } from '../../../domain/scenario/Stance.ts';
import { ElementPlacement } from '../../../domain/stage/ElementPlacement.ts';
import { rigModels } from '../../rigs/rigModels.ts';
import type { RigSplit } from '../../rigs/RigModel.ts';
import type { CastMember } from '../SceneRegistry.ts';
import type { Badge } from '../../../domain/stage/ObjectLabel.ts';
import { BadgeOnChest } from './BadgeOnChest.tsx';
import { useCrayon } from '../../drawing/crayon/DrawingStyle.tsx';
import { CrayonOnSpot } from './stage/CrayonOnSpot.tsx';
import { ExtraFigure } from './stage/ExtrasInScene.tsx';
import { HeldProps, type PropsLayerProps } from './stage/PropsLayer.tsx';
import type { DrawnFigure } from './stage/stageFigures.ts';
import { layered, type Layering, type Standing } from './stage/standingOrder.ts';

// A faint warm halo ties the flat rig colors to the lit scene around them.
const AMBIENT_LIGHT = 'drop-shadow(0 0 14px rgba(255, 150, 70, 0.28))';

/**
 * `figures`: the characters as the stage draws them this frame (`drawnFigures`); `stage`: its animals, props and clock;
 * `ground`: the ground line (px), above which a figure is up in the sky; `badges`: the name badges by character id.
 */
type CharactersProps = Readonly<{ figures: readonly DrawnFigure[]; stage: Omit<PropsLayerProps, 'layer'>; ground: number; badges?: ReadonlyMap<string, Badge> }>;
type Air = Readonly<{ ground: number; gentle: boolean }>;

const OnSpot: FC<Readonly<{ figure: DrawnFigure; member: CastMember; air: Air; split?: RigSplit }>> = ({ figure: { spot, state, moving }, member, air, split }) => {
  const model = rigModels.get(member.rig ?? '');
  const rectangle = Stance.of(model.stance).rectangleFor(spot);
  const aloft = ElementPlacement.aloft(spot, air.ground);
  const drawing = (
    <model.Component state={state} parameters={member.parameters} height={spot.height} side={spot.side} id={member.id} moving={moving}
      aloft={aloft} gentle={air.gentle} split={split} />
  );
  if (useCrayon()) return <CrayonOnSpot drawing={drawing} rectangle={rectangle} stance={model.stance} name={member.id} split={split} grounded={!aloft} />;
  return <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y, filter: AMBIENT_LIGHT }}>{drawing}</div>;
};

const airOf = ({ stage, ground }: CharactersProps): Air => ({ ground, gentle: stage.clock.mode === 'gentle' });

const AHEAD: RigSplit = { part: 'ahead' };
const BEHIND: RigSplit = { part: 'behind' };
/**
 * Whether the figure draws what is behind its head apart: the front one of a hug, solid (a see-through body would show
 * its own back hair through it, drawn as a layer of its own), touching no one (its arm is split off instead).
 */
const solid = ({ member, rig }: DrawnFigure): boolean => member !== undefined && rig?.bodyFor?.(member.parameters)?.seeThrough !== true;
const splitsBehind = (props: CharactersProps, figure: DrawnFigure): boolean =>
  solid(figure) && figure.overArm === undefined && props.stage.view.front.some(({ front }) => front === figure.member?.id);

// Its name badge on the chest, when the scene gives it one.
function badgeOf(props: CharactersProps, figure: DrawnFigure, member: CastMember): ReactNode {
  const badge = props.badges?.get(member.id);
  return badge && <BadgeOnChest badge={badge} spot={figure.spot} stance={rigModels.get(member.rig ?? '').stance} />;
}

// A whole character with what it holds (a solid hug's front one without what is behind its head, drawn apart behind the
// one it hugs); one that touches someone in the run: its body, and what its reaching hand does not hold (its arm and that
// hand's props are drawn over its target).
function figureNode(props: CharactersProps, figure: DrawnFigure, member: CastMember): ReactNode {
  const { overArm, touches } = figure;
  const whole = splitsBehind(props, figure) ? AHEAD : undefined;
  const badge = badgeOf(props, figure, member);
  if (overArm === undefined) return <><OnSpot figure={figure} member={member} air={airOf(props)} split={whole} />{badge}<HeldProps holder={member.id} stage={props.stage} /></>;
  const body = <OnSpot figure={figure} member={member} air={airOf(props)} split={{ arm: overArm, part: 'body' }} />;
  return <>{body}{badge}<HeldProps holder={member.id} stage={props.stage} only={(id) => !touches?.hand.includes(id)} /></>;
}

function charactersOf(props: CharactersProps): Standing[] {
  return props.figures.flatMap((figure) => {
    const { member } = figure;
    if (!member?.rig) return [];
    return [{ key: `character/${member.id}`, id: member.id, feet: figure.spot.y, node: figureNode(props, figure, member) }];
  });
}

/** The reaching arm of each character that touches someone in the run, with the props in that hand. */
function armsOf(props: CharactersProps): Layering[] {
  return props.figures.flatMap((figure) => {
    const { member, overArm, touches } = figure;
    if (!member?.rig || overArm === undefined || touches === undefined) return [];
    const arm = <OnSpot figure={figure} member={member} air={airOf(props)} split={{ arm: overArm, part: 'arm' }} />;
    const node = <>{arm}<HeldProps holder={member.id} stage={props.stage} only={(id) => touches.hand.includes(id)} /></>;
    return [{ actor: member.id, target: touches.target, arm: { key: `arm/${member.id}`, id: member.id, feet: figure.spot.y, node } }];
  });
}

/**
 * Each hug of the run: the back one drawn right behind the front one (whose arms go over it), and what the front one
 * draws behind its head (its ponytail) as its own entry, right behind the back one: it never lies on that face.
 */
function hugsOf(props: CharactersProps): Readonly<{ standing: Standing[]; layers: Layering[] }> {
  const behind = props.stage.view.front.flatMap(({ front, back }) => {
    const figure = props.figures.find(({ spot }) => spot.character === front);
    if (!figure?.member?.rig || !splitsBehind(props, figure)) return [];
    const node = <OnSpot figure={figure} member={figure.member} air={airOf(props)} split={BEHIND} />;
    return [{ entry: { key: `behind/${front}`, id: `behind/${front}`, feet: figure.spot.y, node }, back }];
  });
  const backs = props.stage.view.front.map(({ front, back }) => ({ actor: back, target: front }));
  return { standing: behind.map(({ entry }) => entry), layers: [...backs, ...behind.map(({ entry, back }) => ({ actor: entry.id, target: back }))] };
}

function animalsOf(props: CharactersProps): Standing[] {
  const { stage } = props;
  return stage.view.extras.map((extra) => {
    const response = stage.view.responses.find(({ id }) => id === extra.id);
    const node = <><ExtraFigure extra={extra} frame={stage.clock.frame} {...airOf(props)} response={response} /><HeldProps holder={extra.id} stage={stage} /></>;
    return { key: `extra/${extra.id}`, id: extra.id, feet: extra.spot.y, node };
  });
}

/**
 * The characters and the stage's animals together, each with what it holds, from back to front by where their feet are
 * (higher on the frame is farther); at equal feet, the characters keep their order from the back and the animals come
 * after them. A character that touches someone in the run is drawn right behind its target, its reaching arm (and what
 * that hand holds) right over it; the back one of a hug right behind the front one, behind what the front one draws
 * behind its head (`layered`).
 */
export const CharactersInScene: FC<CharactersProps> = (props) => {
  const hugs = hugsOf(props);
  const standing = layered([...charactersOf(props), ...animalsOf(props), ...hugs.standing], [...armsOf(props), ...hugs.layers]);
  return <>{standing.map(({ key, node }) => <Fragment key={key}>{node}</Fragment>)}</>;
};
