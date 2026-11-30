import type { BodyAnchor, RigBody } from '../../../domain/character/BodyAnchors.ts';
import { bodyPoint, reachedHand } from '../../../domain/character/ReachedHand.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import { Stance } from '../../../domain/scenario/Stance.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import { CHARACTER_ANCHORS, type CharacterAnchor } from '../../../domain/script/StageElements.ts';
import type { Posture } from '../../../domain/stage/Postures.ts';
import type { AnimalStances } from '../../../domain/stage/ElementBoxes.ts';
import { StageFrames } from '../../../domain/stage/StageFrames.ts';
import { figureBodyOf } from '../../../domain/stage/contactReach.ts';
import type { BodyAnchorResolver, StageContext } from '../../../domain/stage/StageView.ts';
import { CharacterId } from '../../../domain/values/CharacterId.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import { spotsOr, stanceOf } from './characterRules.ts';
import type { EstimatedRun } from './stageTracks.ts';

type Figure = Readonly<{ rig: string; spot: Spot; stance: Stance; hand: Point | undefined; body?: RigBody }>;
type Placed = Figure & Readonly<{ posture: Posture }>;

// The check holds every character in the 'neutral' pose; the posture's overrides still reach.
const neutral = (posture: Posture): Posture => ({ ...posture, pose: 'neutral' });

// The facing hand: the neutral pose's, or the one the posture's overrides reach.
function facingHand({ spot, stance, hand, body, posture }: Placed): Point | undefined {
  if (body === undefined || (posture.arms ?? []).length === 0) return hand;
  return reachedHand(body, neutral(posture), { arm: 'right', frame: stance.frameFor(spot) });
}

// As the renderer's `stageAnchors`: the palm of the facing hand, the top of the head and the point between the soles.
const ANCHORS: Readonly<Record<CharacterAnchor, (figure: Placed) => Point | undefined>> = {
  hand: (figure) => {
    const hand = facingHand(figure);
    return hand === undefined ? undefined : figure.stance.pointFor(figure.spot, hand);
  },
  head: ({ spot, stance }) => {
    const head = stance.headBoxFor(spot);
    return { x: head.x + head.width / 2, y: head.y };
  },
  feet: ({ spot }) => ({ x: spot.x, y: spot.y }),
};

// A point of the rig's body (neutral, in the posture's overrides), in video px; none for a rig without a body.
function bodyAnchor({ spot, stance, body, posture }: Placed, anchor: BodyAnchor): Point | undefined {
  const point = body && bodyPoint(body, neutral(posture), { anchor, frame: stance.frameFor(spot) });
  return point && stance.pointFor(spot, point);
}

const isCharacterAnchor = (anchor: string): anchor is CharacterAnchor => (CHARACTER_ANCHORS as readonly string[]).includes(anchor);

/** The rig of a cast member (`undefined`: not in the cast, or without a body). */
export function rigOf(project: Project, character: string): string | undefined {
  const cast = project.cast();
  const id = CharacterId.of(character);
  return cast.contains(id) ? cast.character(id).rig() : undefined;
}

function figureOf(project: Project, spot: Spot, rigs: RigCatalog): Figure | undefined {
  const stance = stanceOf(project, spot, rigs);
  const rig = rigOf(project, spot.character);
  if (stance === undefined || rig === undefined) return undefined;
  const parameters = project.cast().character(CharacterId.of(spot.character)).parameters();
  return { rig, spot, stance, hand: rigs.hand(rig, 'neutral'), body: rigs.body(rig, parameters) };
}

/**
 * Where each character's anchors are on its spot in the scene, with its hands at the 'neutral' pose (the check does not
 * follow poses), turned to the side a pointing character faces and with the arms the stage overrides; the body anchors
 * are its rig body's. Nothing for a character without a body.
 */
function figuresOf(project: Project, scene: ScenarioScene, rigs: RigCatalog): ReadonlyMap<string, Figure> {
  const spots = spotsOr(() => Placement.for(scene.characters, project.aspect(), scene.together));
  return new Map(spots.flatMap((spot) => {
    const figure = figureOf(project, spot, rigs);
    return figure === undefined ? [] : [[spot.character, figure] as const];
  }));
}

export function checkAnchors(project: Project, scene: ScenarioScene, rigs: RigCatalog): BodyAnchorResolver {
  const figures = figuresOf(project, scene, rigs);
  return (character, anchor, posture) => {
    const figure = figures.get(character);
    if (figure === undefined) return undefined;
    const placed = { ...figure, spot: { ...figure.spot, side: posture.side ?? figure.spot.side }, posture };
    return isCharacterAnchor(anchor) ? ANCHORS[anchor](placed) : bodyAnchor(placed, anchor);
  };
}

export type StageFacts = Readonly<{ library: SceneLibrary; rigs: RigCatalog }>;

/** Where each animal's rig draws it, for `ElementBoxes`. */
export const animalStances = (rigs: RigCatalog): AnimalStances => (animal) => rigs.stance(animal.rig, animal.parameters);

/** Each character's body on its spot in the scene, held 'neutral' like its hands (what another character's hand reaches). */
export function checkBodies(project: Project, scene: ScenarioScene, rigs: RigCatalog): NonNullable<StageContext['bodyOf']> {
  const figures = figuresOf(project, scene, rigs);
  return (character, posture) => {
    const figure = figures.get(character);
    return figure?.body && figureBodyOf({ rig: figure.rig, body: figure.body, stance: figure.stance }, figure.spot, neutral(posture));
  };
}

/** An animal's body on the spot it is drawn on, from its rig. */
const animalBodies = (rigs: RigCatalog): NonNullable<StageContext['animalBodyOf']> => (animal, spot) => {
  const [body, stance] = [rigs.body(animal.rig, animal.parameters), rigs.stance(animal.rig, animal.parameters)];
  return body && stance && figureBodyOf({ rig: animal.rig, body, stance: Stance.of(stance) }, spot, { pose: 'neutral' });
};

/** The stage context of a run on `base` (its first scene), with the check's anchors and bodies, held 'neutral'. */
export function stageContextOf(project: Project, base: ScenarioScene, facts: StageFacts): StageContext {
  const bodies = { bodyOf: checkBodies(project, base, facts.rigs), animalBodyOf: animalBodies(facts.rigs) };
  return { aspect: project.aspect(), motion: project.motion(), facts: facts.library, anchorOf: checkAnchors(project, base, facts.rigs), ...bodies };
}

const planned = new WeakMap<SceneLibrary, WeakMap<EstimatedRun, StageFrames>>();

/** The run planned as the renderer plans it (`StageFrames`), with the check's anchors; once per run and library. */
export function plannedRun(project: Project, run: EstimatedRun, facts: StageFacts): StageFrames {
  const runs = planned.get(facts.library) ?? new WeakMap<EstimatedRun, StageFrames>();
  planned.set(facts.library, runs);
  const known = runs.get(run) ?? StageFrames.of({ base: run.base, events: run.events, ends: run.ends }, stageContextOf(project, run.base, facts));
  runs.set(run, known);
  return known;
}
