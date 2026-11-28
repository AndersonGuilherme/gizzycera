import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import type { Stance } from '../../../domain/scenario/Stance.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import type { CharacterAnchor } from '../../../domain/script/StageElements.ts';
import type { AnimalStances } from '../../../domain/stage/ElementBoxes.ts';
import { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext } from '../../../domain/stage/StageView.ts';
import { CharacterId } from '../../../domain/values/CharacterId.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import { spotsOr, stanceOf } from './characterRules.ts';
import type { EstimatedRun } from './stageTracks.ts';

type Figure = Readonly<{ spot: Spot; stance: Stance; hand: Point | undefined }>;

// As the renderer's `stageAnchors`: the palm of the facing hand, the top of the head and the point between the soles.
const ANCHORS: Readonly<Record<CharacterAnchor, (figure: Figure) => Point | undefined>> = {
  hand: ({ spot, stance, hand }) => (hand === undefined ? undefined : stance.pointFor(spot, hand)),
  head: ({ spot, stance }) => {
    const head = stance.headBoxFor(spot);
    return { x: head.x + head.width / 2, y: head.y };
  },
  feet: ({ spot }) => ({ x: spot.x, y: spot.y }),
};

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
  return { spot, stance, hand: rigs.hand(rig, 'neutral') };
}

/**
 * Where each character's anchors are on its spot in the scene, with its hands at the 'neutral' pose (the check does not
 * follow poses) and turned to the side a pointing character faces; nothing for a character without a body.
 */
export function checkAnchors(project: Project, scene: ScenarioScene, rigs: RigCatalog): AnchorResolver {
  const spots = spotsOr(() => Placement.for(scene.characters, project.aspect()));
  const figures = new Map(spots.flatMap((spot) => {
    const figure = figureOf(project, spot, rigs);
    return figure === undefined ? [] : [[spot.character, figure] as const];
  }));
  return (character, anchor, posture) => {
    const figure = figures.get(character);
    if (figure === undefined) return undefined;
    return ANCHORS[anchor]({ ...figure, spot: { ...figure.spot, side: posture.side ?? figure.spot.side } });
  };
}

export type StageFacts = Readonly<{ library: SceneLibrary; rigs: RigCatalog }>;

/** Where each animal's rig draws it, for `ElementBoxes`. */
export const animalStances = (rigs: RigCatalog): AnimalStances => (animal) => rigs.stance(animal.rig, animal.parameters);

function contextOf(project: Project, run: EstimatedRun, facts: StageFacts): StageContext {
  return { aspect: project.aspect(), motion: project.motion(), facts: facts.library, anchorOf: checkAnchors(project, run.base, facts.rigs) };
}

const planned = new WeakMap<SceneLibrary, WeakMap<EstimatedRun, StageFrames>>();

/** The run planned as the renderer plans it (`StageFrames`), with the check's anchors; once per run and library. */
export function plannedRun(project: Project, run: EstimatedRun, facts: StageFacts): StageFrames {
  const runs = planned.get(facts.library) ?? new WeakMap<EstimatedRun, StageFrames>();
  planned.set(facts.library, runs);
  const known = runs.get(run) ?? StageFrames.of({ base: run.base, events: run.events }, contextOf(project, run, facts));
  runs.set(run, known);
  return known;
}
