// Part of the composition point (see composition.ts): what a script editor offers and checks (the Studio's editor).
import type { Problem } from '../../../application/ports/ProjectError.ts';
import { safeMoveMinimums, type MoveMinimum } from '../../../application/use-cases/check/elementMotionRules.ts';
import { EXPRESSIONS, POSES } from '../../../domain/cast/PoseAndExpression.ts';
import { CROWD_MOODS, CROWD_PRESETS } from '../../../domain/crowd/CrowdPresets.ts';
import { VECTOR_BACKGROUNDS } from '../../../domain/scenario/BackgroundSource.ts';
import { CARD_VARIANTS, TERMINAL_TONES } from '../../../domain/script/LessonScenes.ts';
import { GAZES, SOUND_EFFECTS } from '../../../domain/script/Line.ts';
import { DIRECTIONS, NAMED_POSITIONS } from '../../../domain/script/Scene.ts';
import { EFFECT_TYPES, MOVE_TYPES } from '../../../domain/script/SceneElements.ts';
import { BODY_ANCHORS } from '../../../domain/character/BodyAnchors.ts';
import { PACINGS } from '../../../domain/shot/Pacing.ts';
import { SHOT_TYPES } from '../../../domain/shot/ShotType.ts';
import { ELEMENT_POSITIONS, LIGHTS, PATH_KINDS, PROP_LAYERS, TOUCH_KINDS, WIND_SIDES } from '../../../domain/script/StageElements.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { SCENE_TYPES, sceneProblems } from '../../../infrastructure/schema/sceneCheck.ts';
import { SCENE_LIBRARY } from '../../props/SceneLibraryFromCatalog.ts';
import { RigCatalogFromRegistry } from '../../rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../rigs/rigRegistry.ts';

/** The lists the editor's pickers offer, straight from the domain (never copied by hand). */
export function scriptVocabulary() {
  return {
    poses: POSES, expressions: EXPRESSIONS, looks: GAZES, sounds: SOUND_EFFECTS, sceneTypes: SCENE_TYPES, backgrounds: VECTOR_BACKGROUNDS,
    positions: NAMED_POSITIONS, directions: DIRECTIONS, cameraMoves: MOVE_TYPES, effects: EFFECT_TYPES, cardVariants: CARD_VARIANTS, terminalTones: TERMINAL_TONES,
    elementPositions: ELEMENT_POSITIONS, paths: PATH_KINDS, lights: LIGHTS, propLayers: PROP_LAYERS, windSides: WIND_SIDES,
    touchKinds: TOUCH_KINDS, bodyAnchors: BODY_ANCHORS, shotTypes: SHOT_TYPES, pacings: PACINGS, crowdPresets: CROWD_PRESETS, crowdMoods: CROWD_MOODS,
  } as const;
}

export type ScriptVocabulary = ReturnType<typeof scriptVocabulary>;

/** The schema problems of one scene, with readable pt-BR messages; none when it is valid. */
export function checkScene(scene: unknown): readonly Problem[] {
  return sceneProblems(scene);
}

export type { MoveMinimum };

const RIGS = new RigCatalogFromRegistry(rigRegistry);

/** The safe minimum of each move a line asks (the editor shows it next to the move's duration). */
export function moveMinimums(project: Project): readonly MoveMinimum[] {
  return safeMoveMinimums(project, { library: SCENE_LIBRARY, rigs: RIGS });
}

/** The rigs whose characters have hands (only they hold, give and throw). */
export const rigsWithHands = (): readonly string[] => RIGS.ids().filter((rig) => RIGS.hand(rig, 'neutral') !== undefined);
